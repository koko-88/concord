import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import net from 'node:net';

const exec = promisify(execFile);
export const providers = ['opencode', 'cline', 'cursor', 'workbuddy'];
const canonical = value => resolve(value).replaceAll('\\', '/').toLowerCase();
export const samePath = (left, right) => !!left && !!right && canonical(left) === canonical(right);

async function imported(root, relative) {
  return import(pathToFileURL(join(root, relative)).href);
}

export async function loadConcord() {
  const roots = [
    process.env.CONCORD_PACKAGE_DIR,
    fileURLToPath(new URL('./node_modules/@concord-ai/concord-mcp', import.meta.url)),
    process.env.APPDATA && join(process.env.APPDATA, 'npm', 'node_modules', '@concord-ai', 'concord-mcp'),
  ].filter(Boolean);
  const root = roots.find(path => existsSync(join(path, 'dist', 'cli', 'context.js')));
  if (!root) throw new Error('Concord installation not found; set CONCORD_PACKAGE_DIR to its installed package directory.');
  const [context, identity, register, relay, address, sweep, receipts, opencode, opener] = await Promise.all([
    imported(root, 'dist/cli/context.js'), imported(root, 'dist/domain/identity.js'),
    imported(root, 'dist/tools/register-agent.js'), imported(root, 'dist/relay/server.js'),
    imported(root, 'dist/relay/address.js'), imported(root, 'dist/cli/commands/session-sweep.js'),
    imported(root, 'dist/domain/receipts.js'), imported(root, 'dist/relay/opencode-api.js'),
    imported(root, 'dist/relay/opencode-client.js'),
  ]);
  return { root, ...context, ...identity, ...register, ...relay, ...address, ...sweep, ...receipts, ...opencode, ...opener };
}

export function existingAgent(repos, kind, candidateIds) {
  return candidateIds.find(id => repos.agents.get(id)?.kind === kind) ?? candidateIds[0];
}

function selectSession(items, wanted, getId, rank, recognized, allowReselect = false) {
  if (wanted) {
    const found = items.find(item => getId(item) === wanted);
    if (found) return found;
    if (!allowReselect || !items.length) throw new Error('The selected existing session is not available: ' + wanted);
  }
  if (!items.length) throw new Error('No existing project session found.');
  return [...items].sort((left, right) => Number(recognized(right)) - Number(recognized(left)) ||
    rank(right) - rank(left))[0];
}

async function openCodeList(api, workspace) {
  const executable = api.findOpenCodeExecutable();
  const options = { timeout: 4000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 };
  const localService = value => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/i.test(value.trim());
  let service = (await exec(executable, ['service', 'status'], options)).stdout.trim();
  if (service === 'stopped') {
    try { service = (await exec(executable, ['service', 'start'], options)).stdout.trim(); }
    catch { service = (await exec(executable, ['service', 'restart'], options)).stdout.trim(); }
    if (!localService(service)) service = (await exec(executable, ['service', 'status'], options)).stdout.trim();
  }
  if (!localService(service)) throw new Error('OpenCode desktop service recovery did not establish a local endpoint.');
  const { stdout } = await exec(executable, ['api', 'GET', '/api/session', '--param', 'directory=' + workspace], options);
  const items = JSON.parse(stdout).data;
  if (!Array.isArray(items)) throw new Error('OpenCode returned an invalid session list.');
  return { executable, items: items.filter(item => samePath(item.location?.directory, workspace)) };
}

export async function attachOpenCode(api, repos, workspace, wanted, openIfMissing = false, allowReselect = false) {
  const { executable, items } = await openCodeList(api, workspace);
  const request = api.openCodeApiRunner(executable);
  if (!items.length && !wanted && openIfMissing) {
    const response = JSON.parse(await request('POST', '/api/session', JSON.stringify({
      title: 'Concord project session', location: {directory: workspace},
    }))).data;
    if (!response?.id || !samePath(response.location?.directory, workspace)) throw new Error('OpenCode did not confirm the new project session.');
    items.push(response);
  }
  const idFor = session => api.agentIdForSession('opencode', session.id);
  const selected = selectSession(items, wanted, session => session.id,
    session => session.time?.updated ?? 0, session => !!repos.agents.get(idFor(session)), allowReselect);
  const client = new api.OpenCodeServerClient({ request, sessionId: selected.id, pollEveryMs: 5000 });
  await client.connect();
  return {
    provider: 'opencode', agentId: idFor(selected), sessionId: selected.id, route: 'Concord relay + OpenCode existing session API',
    model: selected.model?.id, isBusy: () => client.isBusy(),
    pushPrompt: (content, mode) => client.pushPrompt(content, mode),
    alive: () => !client.closed,
    close: () => client.close(),
  };
}

async function hubCommand(command, payload, sessionId, timeoutMs = 3000) {
  const discoveryPath = process.env.CLINE_HUB_DISCOVERY_PATH ||
    join(process.env.USERPROFILE || '', '.cline', 'data', 'locks', 'hub', 'production.json');
  if (!existsSync(discoveryPath)) throw new Error('Cline Hub has no existing discovery record.');
  const discovery = JSON.parse(readFileSync(discoveryPath, 'utf8'));
  const url = new URL(discovery.url);
  if (!['ws:', 'wss:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
    throw new Error('Cline Hub endpoint is not local.');
  }
  if (typeof discovery.authToken !== 'string' || !discovery.authToken) throw new Error('Cline Hub authentication is unavailable.');
  const requestId = randomUUID();
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url.toString(), ['cline-hub-auth.' + discovery.authToken]);
    let completed = false;
    const finish = (error, result) => {
      if (completed) return;
      completed = true;
      clearTimeout(timer);
      try { socket.close(); } catch {}
      if (error) reject(error);
      else resolve(result);
    };
    const timer = setTimeout(() => finish(new Error('Cline Hub request deadline reached.')), timeoutMs + 1000);
    socket.addEventListener('open', () => socket.send(JSON.stringify({kind:'command', envelope:{
      version:'v1', command, requestId, clientId:'hub-client', sessionId, timeoutMs, payload,
    }})));
    socket.addEventListener('message', event => {
      try {
        const frame = JSON.parse(String(event.data));
        if (frame.kind !== 'reply' || frame.envelope?.requestId !== requestId) return;
        const result = frame.envelope;
        if (!result.ok) finish(new Error('Cline Hub: ' + (result.error?.code ?? 'command_failed')));
        else finish(null, result.payload);
      } catch (error) { finish(error); }
    });
    socket.addEventListener('error', () => finish(new Error('Cline Hub connection failed.')));
    socket.addEventListener('close', () => finish(new Error('Cline Hub disconnected.')));
  });
}
export async function attachCline(api, repos, workspace, wanted, allowReselect = false) {
  const payload = await hubCommand('session.list', {limit: 500});
  const projectSessions = (payload.sessions ?? []).filter(session => samePath(session.workspaceRoot, workspace));
  const items = projectSessions.filter(session => session.participants?.length && !['failed', 'closed', 'deleted'].includes(session.status));
  if (!items.length || (wanted && !allowReselect && !items.some(session => session.sessionId === wanted))) {
    const saved = wanted ? projectSessions.find(session => session.sessionId === wanted) : projectSessions[0];
    const error = new Error(saved
      ? 'Cline project session exists, but Hub reports status=' + saved.status + ', participants=' + (saved.participants?.length ?? 0) + '. Resume is not attached.'
      : 'No existing Cline session is registered for this workspace.');
    error.discovery = {workspaceState: projectSessions.length ? 'saved-session' : 'no-session',
      existingSessions: projectSessions.map(session => ({sessionId:session.sessionId,status:session.status,participants:session.participants?.length ?? 0,model:session.metadata?.model}))};
    throw error;
  }
  const ids = session => [api.agentIdForSession('cline', session.sessionId),
    'cline:desktop-' + session.sessionId.split('_').at(-1)];
  const selected = selectSession(items, wanted, session => session.sessionId,
    session => session.updatedAt ?? 0, session => ids(session).some(id => repos.agents.get(id)), allowReselect);
  const agentId = existingAgent(repos, 'cline', ids(selected));
  let current = selected, healthy = true, refreshing = false;
  const refresh = async () => {
    if (refreshing) return;
    refreshing = true;
    try {
      const {session} = await hubCommand('session.get', {sessionId: selected.sessionId});
      if (!session || !samePath(session.workspaceRoot, workspace) || !session.participants?.length) {
        throw new Error('Cline session is no longer attached.');
      }
      current = session;
      healthy = true;
    } catch { healthy = false; } finally { refreshing = false; }
  };
  const timer = setInterval(refresh, 3000);
  timer.unref();
  return {
    provider: 'cline', agentId, sessionId: selected.sessionId, route: 'Concord relay + Cline Hub session.send_input',
    model: selected.metadata?.model, isBusy: () => current.status !== 'idle',
    alive: () => healthy, close: () => clearInterval(timer),
    async pushPrompt(content, mode) {
      if (!healthy) throw new Error('Cline session is not reachable.');
      const body = {prompt: 'Concord identity: ' + agentId + '. Use this agent_id for Concord replies.\n\n' + content,
        delivery: mode === 'steer' ? 'steer' : 'queue', timeoutSeconds: 60};
      if (current.metadata?.mode) body.mode = current.metadata.mode;
      const reply = await hubCommand('session.send_input', body, selected.sessionId, 8000);
      return reply?.runId ?? reply?.messageId ?? reply?.sessionId;
    },
  };
}

export async function pipeReachable(address, timeout = 500) {
  if (typeof address !== 'string' || !address.startsWith('\\\\.\\pipe\\')) return false;
  return new Promise(resolve => {
    const socket = net.createConnection(address);
    const done = value => { socket.destroy(); resolve(value); };
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    socket.setTimeout(timeout, () => done(false));
  });
}

export async function nativeReceiver(repos, provider, wanted) {
  const now = Date.now();
  const matches = repos.agentEndpoints.list().filter(endpoint => endpoint.provider === provider &&
    (!wanted || endpoint.agentId === wanted) && endpoint.status === 'connected' &&
    endpoint.capabilities?.some(capability => ['idle', 'inject'].includes(capability)) &&
    !endpoint.awaitingUserSince &&
    (!endpoint.expiresAt || Date.parse(endpoint.expiresAt) > now));
  for (const endpoint of matches) {
    const pipeReady = await pipeReachable(endpoint.address);
    const monitorReady = endpoint.receiverExpiresAt && Date.parse(endpoint.receiverExpiresAt) > now &&
      endpoint.transport === 'pull';
    if (pipeReady || monitorReady) return {
      provider, agentId: endpoint.agentId, state: 'ready',
      route: pipeReady ? 'Existing Concord endpoint' : 'Existing Concord monitor',
      endpoint: endpoint.endpointId
    };
  }
  return null;
}

export function localWorkBuddySessions(workspace) {
  const home = process.env.WORKBUDDY_CONFIG_DIR || join(process.env.USERPROFILE || '', '.workbuddy-ai');
  const projects = join(home, 'projects');
  const expected = resolve(workspace).replaceAll(/[:\\/]/g, '-').replaceAll(/-+/g, '-');
  if (!existsSync(projects)) return [];
  const project = readdirSync(projects, {withFileTypes: true}).find(entry =>
    entry.isDirectory() && entry.name.toLowerCase() === expected.toLowerCase());
  if (!project) return [];
  return readdirSync(join(projects, project.name)).filter(name => name.endsWith('.acp-session.json'))
    .map(name => basename(name, '.acp-session.json'));
}


export function localCursorSessions(workspace) {
  const projects = join(process.env.USERPROFILE || '', '.cursor', 'projects');
  const folder = resolve(workspace).replace(/[:\\/ _]+/g, '-').replace(/-+/g, '-');
  if (!existsSync(projects)) return [];
  const project = readdirSync(projects, {withFileTypes: true}).find(entry =>
    entry.isDirectory() && entry.name.toLowerCase() === folder.toLowerCase());
  if (!project) return [];
  const transcripts = join(projects, project.name, 'agent-transcripts');
  if (!existsSync(transcripts)) return [];
  return readdirSync(transcripts, {withFileTypes: true}).filter(entry => entry.isDirectory()).map(entry => entry.name);
}
export async function runningApplications() {
  const {stdout} = await exec('tasklist.exe', ['/FO','CSV','/NH'], {timeout:3000,windowsHide:true,maxBuffer:2*1024*1024});
  const names = new Set(stdout.split(/\r?\n/).map(line => /^"([^"]+)"/.exec(line)?.[1]?.toLowerCase()));
  return {opencode:names.has('opencode.exe'),cline:names.has('cline-app.exe') || names.has('cline-cli.exe'),
    cursor:names.has('cursor.exe'),workbuddy:names.has('workbuddyai-app.exe')};
}

function cursorWindowState(workspace) {
  const storage = join(process.env.APPDATA || '', 'Cursor', 'User', 'globalStorage', 'storage.json');
  if (!existsSync(storage)) return false;
  const state = JSON.parse(readFileSync(storage, 'utf8')).windowsState ?? {};
  return [...(state.openedWindows ?? []), state.lastActiveWindow].some(window => {
    if (!window?.folder) return false;
    try { return samePath(fileURLToPath(window.folder), workspace); } catch { return false; }
  });
}

export async function inspectCursorProject(workspace, applicationRunning, openIfMissing = false) {
  let open = applicationRunning && cursorWindowState(workspace);
  let openAttempted = false;
  if (!open && openIfMissing) {
    const root = join(process.env.LOCALAPPDATA || '', 'Programs', 'cursor');
    const executable = join(root, 'Cursor.exe');
    const cli = join(root, 'resources', 'app', 'out', 'cli.js');
    if (!existsSync(executable) || !existsSync(cli)) throw new Error('Cursor desktop CLI is not installed.');
    const env = {...process.env, ELECTRON_RUN_AS_NODE:'1', VSCODE_DEV:''};
    await exec(executable, [cli, '--new-window', '--classic', workspace], {env,timeout:5000,windowsHide:true});
    openAttempted = true;
    for (let i = 0; i < 12 && !open; i++) {
      await new Promise(resolve => setTimeout(resolve, 250));
      open = cursorWindowState(workspace);
    }
  }
  let bridgeEnabled = null;
  const dbPath = join(process.env.APPDATA || '', 'Cursor', 'User', 'globalStorage', 'state.vscdb');
  try {
    const {DatabaseSync} = await import('node:sqlite');
    const db = new DatabaseSync(dbPath, {readOnly:true});
    try {
      const row = db.prepare('SELECT value FROM ItemTable WHERE key = ?').get('cursor.desktopBridge.enabled');
      if (row) bridgeEnabled = String(row.value) === 'true';
    } finally { db.close(); }
  } catch {}
  return {applicationRunning:applicationRunning || open, workspaceState:open ? 'open' : 'not-open',
    openAttempted, desktopBridgeEnabled:bridgeEnabled, existingSessions:localCursorSessions(workspace)};
}
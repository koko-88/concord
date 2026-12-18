import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { providers, samePath, loadConcord, attachOpenCode, attachCline, nativeReceiver, pipeReachable, localWorkBuddySessions, localCursorSessions, runningApplications, inspectCursorProject } from './adapters.mjs';

const base = dirname(fileURLToPath(import.meta.url));
const script = fileURLToPath(import.meta.url);
const argv = process.argv.slice(2);
const action = argv.shift() ?? 'help';
const option = name => {
  const index = argv.indexOf(name);
  return index < 0 ? undefined : argv[index + 1];
};
const flag = name => argv.includes(name);
const workspace = resolve(option('--workspace') ?? process.cwd());
const workspaceKey = createHash('sha256').update(workspace.replaceAll('\\', '/').toLowerCase()).digest('hex').slice(0, 20);
const address = '\\\\.\\pipe\\concord-connect-' + workspaceKey;
const stateDir = join(base, '.runtime', workspaceKey);
const profilePath = join(stateDir, 'selection.json');
const connectionBudget = 10000;
const lead = option('--lead') ?? process.env.CONCORD_AGENT_ID ??
  (process.env.CODEX_THREAD_ID ? 'codex:' + process.env.CODEX_THREAD_ID : null);
const requested = (option('--agents') ?? providers.join(',')).split(',').filter(Boolean);
const selected = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i] !== '--select') continue;
  const value = argv[++i] ?? '';
  const split = value.indexOf('=');
  if (split < 1) throw new Error('--select requires provider=existing-session-id');
  selected[value.slice(0, split)] = value.slice(split + 1);
}
function validateAgents(list) {
  if (!list.length || list.some(name => !providers.includes(name)) || new Set(list).size !== list.length)
    throw new Error('Select one or more unique supported providers: ' + providers.join(', '));
}
function safeError(error) {
  return String(error?.message ?? error).replace(/(?:Bearer\s+|(?:token|key|secret)\s*[:=]\s*)[^\s,]+/ig, '[redacted]').slice(0, 250);
}
function emit(value) { console.log(JSON.stringify(value, null, 2)); }
function errorResult(provider, error, extra = {}) {
  return {provider, state: 'unavailable', reason: safeError(error), ...extra};
}
function loadSelection() {
  try { return JSON.parse(readFileSync(profilePath, 'utf8')); } catch { return {}; }
}
function saveSelection(chosen) {
  mkdirSync(stateDir, {recursive: true});
  const serialized = JSON.stringify(chosen, null, 2) + '\n';
  try { if (readFileSync(profilePath, 'utf8') === serialized) return; } catch {}
  const temporary = profilePath + '.tmp';
  writeFileSync(temporary, serialized, 'utf8');
  renameSync(temporary, profilePath);
}
function request(payload, ms = 3000) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(address);
    let body = '';
    let done = false;
    const finish = (error, data) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket.destroy();
      if (error) reject(error);
      else resolve(data);
    };
    const timer = setTimeout(() => finish(new Error('Controller response deadline reached.')), ms);
    socket.once('connect', () => socket.write(JSON.stringify(payload) + '\n'));
    socket.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 2 * 1024 * 1024) return finish(new Error('Controller response exceeded limit.'));
      if (body.includes('\n')) {
        try { finish(null, JSON.parse(body.split('\n')[0])); } catch (error) { finish(error); }
      }
    });
    socket.once('error', error => finish(error));
    socket.once('end', () => finish(new Error('Controller closed before its response.')));
  });
}
function startController() {
  const child = spawn(process.execPath, [script, 'serve', '--workspace', workspace],
    {detached: true, stdio: 'ignore', windowsHide: true, cwd: base});
  child.on('error', () => {});
  child.unref();
}

async function runController() {
  // A repository's own existing Concord store is the message/task source of truth.
  if (!existsSync(join(workspace, '.concord', 'concord.db'))) throw new Error('Initialize Concord for this project first.');
  const api = await loadConcord();
  const context = api.openContext(workspace);
  if (!samePath(context.repoRoot, workspace)) throw new Error('Use the Concord workspace root exactly.');
  const repos = context.repos;
  const sockets = new Set();
  const live = new Map();
  const reports = new Map();
  const retry = new Map();
  let chosen = loadSelection();
  chosen._connectedSince ??= new Date().toISOString();
  let config = null;
  let refreshing = false;
  let stopped = false;
  let cursorOpenAttemptAt = 0;
  let server;

  async function release(provider) {
    const connection = live.get(provider);
    if (!connection) return;
    live.delete(provider);
    connection.stopSweep?.();
    try { await connection.relay.close(); } finally { connection.client.close(); }
  }
  async function bind(provider, wanted, enableBacklog, openIfMissing, allowReselect) {
    const connection = live.get(provider);
    if (connection && connection.client.alive() && (!wanted || connection.client.sessionId === wanted) &&
      await pipeReachable(connection.relay.address)) return connection.report;
    await release(provider);
    const client = await (provider === 'opencode'
      ? attachOpenCode(api, repos, workspace, wanted, openIfMissing, allowReselect)
      : attachCline(api, repos, workspace, wanted, allowReselect));
    // Reuse a healthy endpoint owned by a native Concord host when present.
    const existing = await nativeReceiver(repos, provider, client.agentId);
    if (existing) {
      client.close();
      chosen[provider] = client.sessionId;
      return {...existing, sessionId: client.sessionId, model: client.model};
    }
    try {
      api.ensureAgentRegistered(repos, {agentId: client.agentId, kind: provider}, workspace);
      const adapter = new api.TrackedSessionAdapter(provider, client);
      const relay = await api.startAgentRelay({
        repos, agentId: client.agentId, address: api.relayAddress(context.concordPath, client.agentId),
        adapter, pullFallback: true, session: api.sessionKey(client.sessionId),
      });
      const report = {provider, state: 'ready', agentId: client.agentId, sessionId: client.sessionId, model: client.model, route: client.route};
      const sweepRepos = enableBacklog ? repos : {...repos, agentMessages: {...repos.agentMessages,
        listPendingForRecipient: id => repos.agentMessages.listPendingForRecipient(id)
          .filter(message => message.createdAt >= chosen._connectedSince)}};
      const stopSweep = api.startSweeper(sweepRepos, client.agentId, adapter);
      live.set(provider, {client, relay, stopSweep, report});
      chosen[provider] = client.sessionId;
      return report;
    } catch (error) { client.close(); throw error; }
  }
  async function refreshProvider(provider, apps, force) {
    const applicationRunning = apps[provider] ?? null;
    const explicit = config.sessions[provider];
    const wanted = explicit ?? chosen[provider];
    try {
      if (provider === 'opencode' || provider === 'cline') {
        const report = await bind(provider, wanted, config.backlog, force, !explicit);
        reports.set(provider, {...report, applicationRunning, workspaceState:'session-bound', receiverReady:true});
        return;
      }
      let current = await nativeReceiver(repos, provider, wanted);
      if (!current && !explicit && wanted) current = await nativeReceiver(repos, provider);
      if (provider === 'cursor') {
        const inspection = await inspectCursorProject(workspace, applicationRunning,
          force && !current && Date.now()-cursorOpenAttemptAt > 30000);
        if (inspection.openAttempted) cursorOpenAttemptAt = Date.now();
        if (current) {
          chosen[provider] = current.agentId;
          reports.set(provider, {...inspection, ...current, receiverReady:true});
        } else {
          reports.set(provider, errorResult(provider, inspection.desktopBridgeEnabled === false
            ? 'Cursor project detected; its native Desktop Bridge is disabled and there is no live Concord monitor.'
            : 'No wakeable Concord receiver for the Cursor project session.',
            {...inspection, receiverReady:false}));
        }
        return;
      }
      const candidates = localWorkBuddySessions(workspace);
      if (current) {
        chosen[provider] = current.agentId;
        reports.set(provider, {...current, applicationRunning, workspaceState:'session-bound', receiverReady:true});
      } else reports.set(provider, errorResult(provider,
        'WorkBuddy has no wakeable Concord receiver and its native ACP startup did not respond. Active project/session cannot yet be verified or opened programmatically.',
        {applicationRunning, workspaceState:candidates.length ? 'saved-session' : 'unknown', existingSessions:candidates, receiverReady:false}));
    } catch (error) {
      reports.set(provider, errorResult(provider, error, {applicationRunning, receiverReady:false, ...error.discovery}));
    }
  }
  function snapshot() {
    const list = (config?.agents ?? []).map(provider => reports.get(provider) ??
      {provider, state: 'connecting', reason: 'Discovery in progress.'});
    return {workspace, primary: config?.lead ?? null, connected: !!config?.lead && list.length > 0 && list.every(x => x.state === 'ready'),
      agents: list, modelCallsDuringConnect: 0, controllerPid: process.pid};
  }
  async function refresh(force = false) {
    if (!config || refreshing || stopped) return;
    refreshing = true;
    try {
      const now = Date.now();
      const due = config.agents.filter(provider => force || (retry.get(provider)?.after ?? 0) <= now);
      const apps = due.length ? await runningApplications().catch(() => ({})) : {};
      await Promise.all(due.map(async provider => {
        await refreshProvider(provider, apps, force);
        if (reports.get(provider)?.state === 'ready') retry.delete(provider);
        else {
          const failures = (retry.get(provider)?.failures ?? 0) + 1;
          retry.set(provider, {failures, after: Date.now() + Math.min(30000, 3000 * 2 ** Math.min(failures - 1, 4))});
        }
      }));
      saveSelection(chosen);
    } finally { refreshing = false; }
  }
  async function configure(payload) {
    validateAgents(payload.agents);
    if (!payload.lead) throw new Error('Provide --lead or register your Codex thread identity.');
    if (config && config.lead !== payload.lead) {
      // The new primary may reuse existing agent bindings; the previous agent's inbox stays its own.
      api.ensureAgentRegistered(repos, {agentId: payload.lead, kind: 'codex'}, workspace);
    }
    while (refreshing && !stopped) await delay(50);
    const previous = config;
    config = {agents: payload.agents, sessions: payload.sessions ?? {}, lead: payload.lead, backlog: payload.backlog};
    api.ensureAgentRegistered(repos, {agentId: config.lead, kind: 'codex'}, workspace);
    for (const provider of live.keys()) {
      if (!config.agents.includes(provider) || previous?.backlog !== config.backlog ||
        (config.sessions[provider] && config.sessions[provider] !== chosen[provider])) await release(provider);
    }
    reports.clear();
    await refresh(true);
    return snapshot();
  }
  async function waitForReplies(ids, limit) {
    const end = Date.now() + Math.min(Math.max(limit, 1000), 60000);
    while (true) {
      const results = ids.map(id => {
        const original = repos.agentMessages.get(id);
        if (!original || original.senderAgentId !== config?.lead) return {messageId: id, status: 'unknown'};
        const replies = repos.agentMessages.listThread(id).filter(msg => msg.replyToMessageId === id)
          .map(msg => ({messageId: msg.messageId, from: msg.senderAgentId, content: msg.content, status: msg.status}));
        return {messageId: id, to: original.recipientAgentId, status: original.status, replies,
          ...(original.errorCode ? {errorCode: original.errorCode} : {})};
      });
      if (results.every(result => result.status === 'failed' || result.status === 'unknown' || result.replies?.length) || Date.now() >= end)
        return {results};
      await delay(250);
    }
  }
  async function respond(payload) {
    switch (payload.action) {
      case 'status': return snapshot();
      case 'connect': return configure(payload);
      case 'wait':
        if (payload.lead !== config?.lead) throw new Error('wait is restricted to the current primary.');
        return waitForReplies(payload.ids, payload.timeout);
      case 'ack':
        if (payload.lead !== config?.lead) throw new Error('ack is restricted to the current primary.');
        repos.agentMessages.markReadByInspect(config.lead, payload.ids);
        return {acknowledged: payload.ids.length};
      case 'stop': setTimeout(shutdown, 50); return {stopping: true, pid: process.pid};
      default: throw new Error('Unknown controller request.');
    }
  }
  async function shutdown() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    while (refreshing) await delay(50);
    await Promise.allSettled([...live.keys()].map(release));
    repos.db.close();
    for (const socket of sockets) socket.destroy();
    server.close();
  }
  server = net.createServer(socket => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
    let body = '';
    let handled = false;
    socket.on('error', () => {});
    socket.on('data', chunk => {
      if (handled) return;
      body += chunk.toString();
      if (body.length > 65536) { socket.destroy(); return; }
      if (!body.includes('\n')) return;
      handled = true;
      Promise.resolve().then(() => respond(JSON.parse(body.split('\n')[0])))
        .then(result => socket.end(JSON.stringify(result) + '\n'), error => socket.end(JSON.stringify({error: safeError(error)}) + '\n'));
    });
  });
  const timer = setInterval(() => { void refresh().catch(() => {}); }, 3000);
  server.on('error', error => { console.error(safeError(error)); clearInterval(timer); process.exitCode = 1; });
  server.listen(address);
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

async function connect() {
  validateAgents(requested);
  if (!lead) throw new Error('Pass --lead codex:<current-thread-id> (or run from a Codex session).');
  const started = Date.now();
  let ready;
  try { await request({action:'status'}, 400); ready = true; } catch { startController(); }
  while (!ready && Date.now() - started < connectionBudget - 200) {
    await delay(100);
    try { await request({action:'status'}, 400); ready = true; } catch {}
  }
  if (!ready) return {workspace, connected:false, elapsedMs:Date.now()-started, error:'Controller could not start within the connection deadline.'};
  const config = {action:'connect', agents:requested, sessions:selected, lead, backlog:flag('--resume-queued')};
  let result;
  try {
    result = await request(config, Math.max(1, connectionBudget - 250 - (Date.now() - started)));
  } catch (error) {
    const partial = await request({action:'status'}, Math.max(1, connectionBudget - 25 - (Date.now() - started))).catch(() => ({}));
    result = {...partial, workspace, connected:false, error:safeError(error)};
  }
  return {...result, elapsedMs:Date.now()-started, deadlineMs:connectionBudget,
    connected:result.connected === true && Date.now()-started <= connectionBudget};
}

async function callConcordMcp(tool, args) {
  const api = await loadConcord();
  const sdk = join(api.root, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm', 'client');
  const {Client} = await import(pathToFileURL(join(sdk, 'index.js')).href);
  const {StdioClientTransport} = await import(pathToFileURL(join(sdk, 'stdio.js')).href);
  const client = new Client({name:'concord-connect', version:'1.0.0'});
  const env = {...process.env};
  if (lead) env.CONCORD_AGENT_ID = lead;
  const transport = new StdioClientTransport({command:process.execPath,
    args:[join(api.root, 'dist', 'index.js')], cwd:workspace, env});
  try {
    await client.connect(transport);
    return await client.callTool({name:tool, arguments:args});
  } finally { await client.close(); }
}

async function send() {
  const target = option('--to'), prompt = option('--prompt');
  if (!lead || !target || !prompt) throw new Error('send requires --lead, --to, --prompt.');
  const status = await request({action:'status'});
  if (status.primary !== lead || !status.agents?.some(agent => agent.state === 'ready' && agent.agentId === target))
    throw new Error('Recipient is not connected to this controller under the current primary.');
  const payload = {agent_id:lead, operation:'prompt', to_agent_id:target, content:prompt,
    expects_reply:true, idempotency_key:option('--key') ?? randomUUID()};
  const result = await callConcordMcp('update_work', payload);
  if (result.isError) throw new Error(result.content?.find(item => item.type === 'text')?.text ?? 'Concord MCP send failed.');
  return result.structuredContent ?? result.content;
}

async function mcp() {
  const tool = option('--tool');
  if (!['start_work','inspect_work','update_work','transfer_work','finish_work'].includes(tool))
    throw new Error('Select one of Concord’s five MCP tools using --tool.');
  const raw = option('--json');
  const args = raw ? JSON.parse(raw) : {};
  if (tool !== 'inspect_work' && lead && !args.agent_id) args.agent_id = lead;
  const result = await callConcordMcp(tool, args);
  emit(result.structuredContent ?? result.content);
  if (result.isError) process.exitCode = 1;
}
try {
  switch (action) {
    case 'serve': await runController(); break;
    case 'connect': {
      const result = await connect(); emit(result); process.exitCode = result.connected ? 0 : 1; break;
    }
    case 'status': {
      const result = await request({action:'status'}); emit(result); process.exitCode = result.connected ? 0 : 1; break;
    }
    case 'send': emit(await send()); break;
    case 'mcp': await mcp(); break;
    case 'wait': {
      const ids = (option('--messages') ?? '').split(',').filter(Boolean);
      if (!ids.length) throw new Error('wait requires --messages message-id[,message-id].');
      const limit = Math.min(Math.max(Number(option('--timeout') ?? 30) * 1000, 1000), 60000);
      if (!Number.isFinite(limit)) throw new Error('Invalid timeout.');
      if (!lead) throw new Error('wait requires the current --lead identity.');
      const result = await request({action:'wait', ids, timeout:limit, lead}, limit+2000);
      emit(result);
      if (result.error) { process.exitCode = 1; break; }
      const replies = result.results.flatMap(item => (item.replies ?? []).map(reply => reply.messageId));
      if (replies.length) await request({action:'ack', lead, ids:replies});
      process.exitCode = result.results.every(item => item.status === 'replied' && item.replies?.length) ? 0 : 1;
      break;
    }
    case 'stop': emit(await request({action:'stop'})); break;
    default:
      console.log('Concord Connect: connect | status | send | wait | mcp | stop\n' +
        '  --workspace <existing Concord project root> --agents opencode,cline,cursor,workbuddy\n' +
        '  --lead codex:<thread-id> --select provider=existing-id (repeatable)\n' +
        '  --resume-queued also delivers messages queued before initial controller setup.');
      process.exitCode = action === 'help' ? 0 : 1;
  }
} catch (error) { emit({error:safeError(error), workspace}); process.exitCode=1; }


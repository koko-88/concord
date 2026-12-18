---
name: concord-connect
description: Connect existing project coding-agent sessions through Concord with a local controller. Use when the owner asks to connect Concord, delegate tasks to named agents, gather results or recover connection without new sessions or model changes.
---

# Concord Connect

Use the selected project's existing local Concord workspace. The owner chooses agents and models. Default team: OpenCode, Cline, Cursor, WorkBuddy.

## Connect

1. Determine the current project root and the requested agents. Use the actual Codex thread identity already registered, or let the command derive it from the session environment.
2. Run `node 'K:\concord\concord-connect.mjs' connect --workspace <absolute-project-root> --agents <comma-separated-requested-providers>`. Omit `--agents` for the default team. Run as the actual Windows user if the sandbox prevents native local CLI access. Installations and existing project data are reused.
3. The command must report `connected: true` and exit 0 within 10 seconds to satisfy the connection requirement. Partial readiness is an incomplete connection. Report the blocker and reuse the running controller's local status. Connection alone makes no worker model calls.
4. Reuse confirmed session selections. If the owner changes the selected session, pass `--select provider=existing-session-id` (for native monitors use the known Concord agent ID). Never create a fresh session to repair an existing one.

## Delegate and receive

- If Concord MCP tools are not exposed in the current chat, invoke the same installed MCP server through `node 'K:\concord\concord-connect.mjs' mcp --workspace <project> --tool inspect_work` or `mcp --tool update_work --json <arguments>`. This is the actual MCP SDK transport and uses the existing Concord workspace.
- Use Concord `start_work` for task claims and `transfer_work` for assignments and ownership changes. Use `update_work operation=prompt` for the actual work message. Record the message IDs and keep ownership and task context in Concord.
- Specify goal, scope, acceptance criteria and evidence. Keep independent writes separate. Read-only work may run in parallel in the same workspace.
- Use the single local wait command for a batch: `node 'K:\concord\concord-connect.mjs' wait --workspace <project> --messages <id1,id2> --timeout 60`. It waits on the store in the background, returns correlated replies, and acknowledges them when the primary reads the result. A nonzero exit or missing reply is incomplete.
- Inspect the returned work and real evidence. Send only necessary feedback via Concord. Repeat until the user's acceptance criteria are met.
- If a worker reports a provider usage limit, transfer its remaining work and evidence to an available existing agent. If all workers are exhausted, the primary completes the remaining work itself. Maintain the owner's model choices.
- The local controller keeps connections and retries new pending work without calling AI models for health checks. Use `status` when necessary. Use `--resume-queued` only when the owner wants work left pending before controller installation to run.
- The controller can attach existing OpenCode and Cline sessions directly. Cursor requires its installed Concord monitor and a live existing session. WorkBuddy requires a live wakeable Concord receiver; the current ACP route has not been verified. Do not present these as connected without an active receiver.
- Only consider restarting an application after the existing-session recovery path fails and the same conversation can be restored. Never silently select a different model or create a substitute session.


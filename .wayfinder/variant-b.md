# Variant B feasibility map

## Destination

Prove that Concord can coordinate WorkBuddy AI and Cursor through owner-selected, visible native conversations in the selected project, using the selected model and an observable receiver. Establish a viable connection and message route for each before choosing the production adapter implementation.

## Notes

- Requirements authority: [concord_requirments.md](../concord_requirments.md), especially R1–R4 and R6–R12.
- User approved native APIs, local bridges, plugins, extensions and Windows UI Automation. Start with existing mechanisms and test a fallback where needed.
- User selected `K:\concord` and requested a new native session in each agent for this verification. No other project's conversation is a test target.
- Verify the actual native application, project, session identity, selected model, visible prompt and reply, and Concord receipt. Discovery alone does not prove message delivery. Keep transport readiness and model response time distinct.
- This single file is the local Wayfinder map and contains its decision tickets, per the user's requested format.

## Decisions so far

- Retain Concord and validate a provider-specific native route, using Windows UI Automation where necessary. A conversation must remain visible in the original agent application.
- The owner controls session selection, model changes, quota recovery, unavailable-agent continuation and application restart decisions. Codex is the lead and reviewer.
- The owner clarified that when a running application needs to be stopped, Concord should notify the owner to close it; Concord then starts it and reconnects automatically. Normal app launch and control are authorized without additional routine confirmations.

## Evidence before work

- Historical 2026-12-18 evidence: [live-20261218.json](../.verification/live-20261218.json) verified OpenCode/Cline round trips. Cursor and WorkBuddy were unavailable; full-team connection failed.
- Current read-only inspection: WorkBuddy AI 5.12.5.0 runs from `E:\programs\WorkBuddyAI\versions\5.12.5\WorkBuddyAI-app.exe`; Cursor 3.35.11 is installed and was not running. Neither provider has a saved session for `K:\concord`.
- WorkBuddy discovery contained a stale `interactive-27980` host registration (PID no longer live); its recorded editor SDK port was not listening. A running WorkBuddy process alone does not establish a receiver for a native conversation.
- Cursor's desktop bridge discovery directory was absent. `concord-connect.mjs status --workspace K:\concord` returned ENOENT for its controller pipe (exit 1), and the historical project's controller was also absent. No existing controller was stopped.

## WorkBuddy native conversation and delivery

Type: empirical verification. Status: in progress.

**Question.** Can WorkBuddy AI 5.12.5 open a new native conversation in `K:\concord`, expose an identifiable session and model, accept a task through an authorized local control route and return a visible reply? Does a live receiver support Concord delivery to that same session?

**Acceptance evidence.** Application and selected workspace, native ID and model before/after, local control route, one minimal real prompt and correlated reply, Concord delivery/receipt if available, and timing. Reject a separate hidden bridge-owned session as proof of a native conversation.

**Approaches to compare.** Current native session/sidecar discovery and existing app controls; native GUI through Windows automation if there is no reachable API. A bridge that worked on an older version is a source of candidate mechanisms, not proof for this build.

**Results.** Partial live verification.

- The actual WorkBuddy AI 5.12.5 window was restored using Windows UI Automation; its accessible native UI exposed the New Task tab, editable prompt, Send button, Select Group control, permission mode and the selected model `DeepSeek-V4.1-Flash`. This proves the controls exist in the real app, with no model invocation.
- A fresh read of its session discovery found only the old dead CLI-host record. The recorded editor SDK port (`39099`) was not a live listener; the running WorkBuddy process had other loopback listeners but their session capabilities were not established.
- Subsequent attempts to select the new workspace were interrupted by the window returning to a minimized state and the automation reporting user input. A native `K:\concord` conversation, its ID and round trip remain unverified. No unrelated session or model setting was changed.
- REA package analysis: `ev_6cd272f5c4ea78870da7898e58ee47004e19927c781a739809db736141e6e277` parsed six selected packed JavaScript files. The ASAR reported integrity discrepancies in unpacked companion files, which are explicitly untrusted. The graph is partial; semantic searches for `session.list`, `session.reconnect` and `session/prompt` retained no matching seeds and cannot prove their absence. The packed source independently shows those Sidecar/ACP operations. The native WorkBuddy executable fuse evidence is `ev_97a5db076fdc19e0eb63ca17da0f80637a83cb7d051ea39b49fae7a2570636f7`.
- **Native WorkBuddy IPC verified:** the app's own `wbipc/endpoint.json` pointed to a live named pipe. The standard challenge/proof handshake authenticated an external `concord-verification` client (protocol 1, exit 0). It returned `wb.entitlement`, `wb.request`, `wb.slidep-telemetry`, and `wb.wecom-a2a`. Read-only GetPipe metadata confirmed `wb.entitlement` exposes `subscription.check` and `wb.request` exposes only `http.fetch`. No conversation create/load/prompt pipe was exposed to this external client. No credentials were printed, model called or permission bypassed. Sandbox named-pipe access returned EPERM; repeating as the Windows user succeeded.
- REA runtime discovery of the seven WorkBuddy-owned loopback listeners returned invalid Inspector endpoint responses; a live renderer debugging endpoint was not established. A deliberately enabled local desktop runtime is a distinct candidate requiring the owner's restart decision.
- The packed `preload/index.js` was copied into an isolated scratch directory with its declared ASAR SHA-256 independently verified (`21cf58dae05eb23c9e71b50d5a161b57fd44f9b44e10b904062e0ca6718d862a`). REA analysis `ev_33bf6becb1942fdf88c894177e22bd19c91785d7d2274fc44bb52bb54acdff92` reported 66 contextBridge API observations and 71 IPC operations (37 literal channels, partial semantic graph). The packed code exposes app-renderer session create/list/load/prompt calls on `session:create`, `session:list`, `session:load` and `session:sendMessage`, plus workspace operations. These are renderer IPC observations, not an externally reachable conversation API or proof of execution.
- The owner approved one normal restart to enable a loopback-only CDP verification endpoint. A graceful CloseMainWindow request succeeded, but all six processes remained running after 12 seconds and the window was hidden to the tray. No force termination was performed. Normal application exit is required before launching the same profile with the debug port.
- The owner requested that they handle shutdown themselves and Concord handle relaunch and control. WorkBuddy still had six live processes at the last check. The owner was notified to quit it from the tray; relaunch and the native conversation test are pending that exit.

## Cursor native conversation and delivery

Type: empirical verification. Status: in progress.

**Question.** Can the installed Cursor open `K:\concord`, create a visible native conversation with the already selected model, accept a task while idle and return a visible reply through the same conversation? Can Concord reach that conversation without requiring a routine manual turn?

**Acceptance evidence.** Workspace, native composer/session ID, model before/after, reachable receiver, one real prompt and reply in the same visible chat, Concord delivery/receipt if available, and timing.

**Approaches to compare.** Native Concord monitor/Desktop Bridge if present; in-app commands for identity/open; Windows automation if native delivery is unavailable. No CLI substitute for an IDE chat.

**Results.** Partial live verification.

- Started installed Cursor 3.35.11 through the original application executable. The installed build identifies its UI and agent model selector as Grok Build; its CLI help advertises `agent` and `tunnel` subcommands, and did not advertise a desktop-send subcommand. Its desktop bridge discovery was absent even after start.
- Opened a separate native window for `K:\concord` via Windows UI Automation and confirmed the Explorer root and file paths all match `K:\concord`. The original `bigdata_fac` window remained open.
- The new native Agent composer appeared in that window and exposed its editable prompt and selected model `Grok 4.7 High Fast`. The model was not changed.
- The installed Concord relay extension and a Concord hook reference were present. The current local Concord store contained no registered Cursor or WorkBuddy agents or endpoints when checked. A blank composer alone is not proof of a persisted conversation or a wakeable receiver.
- Attempts to focus the prompt after inspection were interrupted by user input and the window being minimized. A task prompt, persisted session ID, response, and Concord receipt remain unverified; a successful 10-second connection has not been demonstrated.
- REA evidence `ev_7ee8fb6c4e7676e775d6d42b8e702b0efe90c0ab9ca1a28ee9ac052278ec1c4c` parsed the complete installed Concord Cursor extension (three selected files). The extension probes Desktop Bridge commands; the session-start hook registers the native conversation and instructs the agent to arm Concord's one-shot monitor. Native idle wake therefore depends on a live monitor or an available Desktop Bridge.
- REA evidence `ev_c676b4f7d8c32f4e416beeed05184d77c9ba65f2a7e7c29da51ac1446b4fc48b` binds the shipped `cli.js` to the installed build. Source inspection found `desktop ls` and `desktop send` implemented behind discovery of a live, authenticated desktop-bridge instance. The native bridge discovery remained absent, and CLI help did not expose its command. Do not fabricate a discovery record or force an internal feature gate. Cursor executable fuse evidence: `ev_cfb5e5607e03be20f5a855d5a397f4b9526cf30a9610b8238e772302aa20f2b6`.
- A temporary read-only extension development host confirmed the native workbench exposes `composer.createNew`, `composer.openComposer`, and `composer.getOrderedSelectedComposerIds`. Its activation reported `folders: []` and refused to submit a prompt. Two explicit CLI launches and a native `vscode.openFolder` request did not establish the required workspace identity inside that temporary host (the latter opened the normal Concord window). No model prompt was sent and no replacement chat was used. Binding the command probe to the original workbench via an approved temporary extension is the remaining native-route check.
- **Native Cursor session creation verified.** The owner approved temporarily installing and later removing the local test extension. Cursor reported install success; the extension activated in the original workbench with `folders: ["k:\\concord"]` and all three composer commands. A single authorized verification turn created composer `c5abf921-1f06-447c-ab95-3e6c377b8875` and the native open-composer list confirmed that exact ID in 1,290 ms. The installed Concord hook automatically registered `cursor:5228306a`, which matches the SHA-256-derived native session identity and `k:\concord` workspace. The native Cursor database persisted the exact composer ID, workspace URI, original model `grok-4.7` and Agent mode.
- **Quota blocker verified:** the native composer status became `aborted`. The first turn persisted its user prompt and assistant messages, but no final `PONG CURSOR-CONCORD`. Its exact error was `ERROR_RATE_LIMITED` (out of usage; the app offered Switch to Auto). The initial Concord receiver did not yet have an idle monitor lease. Per R12, a model change requires the owner's decision. The 1,290 ms native-creation observation is not an R1 full connection measurement.
- **Concord connection gate passed for Cursor alone:** `node concord-connect.mjs connect --workspace K:\concord --agents cursor --select cursor=cursor:5228306a` run as the Windows owner returned exit 0, `connected: true`, `workspaceState: open`, `receiverReady: true`, `route: Existing Concord monitor`, actual `existingSessions: [c5abf921-1f06-447c-ab95-3e6c377b8875]`, controller PID 45912, and `elapsedMs: 3364` (external command wall time 3565 ms). Desktop Bridge was disabled. A follow-up read of the real Concord endpoint showed capabilities `pull, steer, busy, idle` and a non-null receiver lease. The command reported zero model calls; no model prompt was invoked by the connection check. This verifies native open, hook registration and the Cursor-only connection deadline. R6 round trip is still blocked by the quota decision; full-team readiness is not established.
- **Cleanup verified:** the temporary native route probe extension was successfully uninstalled and no longer appeared in the installed-extension listing. The verification-only controller PID 45912 exited; `status` then returned ENOENT for its named pipe. The native conversation remains available for continuation after the owner's quota decision.

## Current decision

The Cursor native command plus existing Concord hook and monitor is supported by live evidence for conversation creation and receiver connection within the deadline. End-to-end message delivery remains unresolved. WorkBuddy's authenticated broker and renderer session APIs establish candidate controls, but a live native conversation and Concord receiver have yet to be proven. Variant B cannot be accepted until both providers meet the acceptance evidence above.

## Not yet specified

- Production adapter contract and event subscriptions after both provider-route decisions are known.
- Message receipt reconciliation and end-to-end timing with the real controller; expand the existing verification workflow for the chosen routes.

## Out of scope

- Implementing the production integration before the provider-route decisions are proven.
- Testing other projects, changing model/account settings, or restarting an unrelated session.

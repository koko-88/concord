# Concord production gap audit

## Goal

Verify whether the current controller and operating instructions satisfy `concord_requirments.md` for the four-agent native-session workflow. Separate code behavior, live evidence, and unresolved product decisions.

## Scope and method

- Requirements: 11 present IDs. R5 is absent from the source file.
- Main implementation: `concord-connect.mjs` and `adapters.mjs`, 669 lines total.
- Providers: OpenCode, Cline, Cursor, and WorkBuddy.
- Evidence: current source, read-only local discovery, isolated synthetic probes, `.verification/live-20261218.json`, and `.wayfinder/variant-b.md`.
- Current runtime: Node.js 22.23.4 on Windows.
- No provider verification prompts were sent. No application or controller was started or stopped.
- One independent audit review was sent to Codex CLI with read-only access to the audit files and source.

Verdicts use three values. `VERIFIED` means the stated fact was checked against code or a real artifact. `NOT VERIFIED` means the complete requirement lacks sufficient evidence. `INCONCLUSIVE` means the observation method did not produce enough information.

## Graphify setup

- `graphify-out/graph.json` parses as JSON and represents all 17 detected source files: 117 nodes and 247 edges across 9 communities.
- The build used AST extraction for 7 code files and one semantic extraction agent for 10 documents. All 10 documents were read completely.
- HTML visualization is disabled with `.graphifyrc` setting `viz_node_limit=0`. No `graph.html` exists after the rebuild.
- `.audit/` is excluded through `.git/info/exclude`, which Graphify reads. The audit report does not appear as a graph source.
- Official hooks are installed for post-commit, post-checkout, post-merge, and post-rewrite. The `graph.json` merge driver is registered.
- A real `post-commit` run completed a background rebuild. A later run with the JSON-only setting reported no topology change and left outputs untouched.
- Graphify's health diagnostic reports 3 collapsed parallel edges between the same node pairs. It reports no missing endpoints, dangling endpoints, or self-loops.
- The semantic subagent host did not return token usage. `cost.json` marks usage unavailable instead of treating the zero placeholders as a measurement.
- The official hook updates code changes after commits. Requirement and other document changes still need an explicit Graphify update.

## Executive finding

The repository has a useful transport controller and real evidence for OpenCode and Cline replies. Cursor has newer evidence for native session creation and a Cursor-only connection. WorkBuddy still lacks a verified native conversation and delivery route. The complete four-agent workflow is not production-ready.

Three issues need correction before relying on readiness or delegation:

1. A stored monitor lease can produce `ready` when the receiver is unreachable.
2. The operating skill orders automatic worker transfer and Codex fallback, which conflicts with R12.
3. Reconnection can silently replace a previously saved session, which conflicts with the identity-preservation goal in R3 and R4.

## Requirement matrix

| ID | Current evidence | Gap or limit | Verdict |
| --- | --- | --- | --- |
| R1 | Historical full-team connect returned exit 1. OpenCode and Cline were ready. Cursor and WorkBuddy were unavailable. A newer Cursor-only run returned ready in 3,364 ms. | No successful full-team run exists. A synthetic probe proved that an unreachable pull monitor with an unexpired lease returns `ready`. | NOT VERIFIED |
| R2 | Discovery uses local CLIs, files, process inspection, and Concord stores. No model API is called by the discovery code. | Open-project and session coverage differs by provider. `modelCallsDuringConnect: 0` is a hardcoded report field, not a measured counter. | NOT VERIFIED for complete discovery |
| R3 | `--select` accepts an existing ID. OpenCode can create a session only when no project sessions exist. | There is no session-list command before selection and no explicit new-session command for every provider. Automatic ranking can choose a session before the user sees the candidates. | NOT VERIFIED |
| R4 | The controller releases and rebuilds attachments. Explicit `--select` disables reselection. | A saved, non-explicit selection may fall back to another session. Native receivers may also fall back to any matching provider endpoint. | NOT VERIFIED |
| R6 | OpenCode and Cline PONG replies were correlated to original Concord message IDs on 2026-12-18. | Cursor's round trip is blocked by quota. WorkBuddy has no verified delivery route. | NOT VERIFIED for the full team |
| R7 | Repeated OpenCode and Cline attachment logic exists. OpenCode service start and restart are implemented. | The user-close, relaunch, and automatic reconnect flow is not implemented for the native applications. Recovery evidence does not cover all providers. | NOT VERIFIED |
| R8 | Health checks run locally in the background. Provider selection is limited to a central registry and adapter module. | Adding a provider still requires edits across controller branches and adapter code. There is no single enforceable adapter contract with conformance tests. | NOT VERIFIED for scalability |
| R9 | Cursor project opening and native composer creation were proven through a temporary verification extension. OpenCode can create through its API in one narrow case. | Production create/resume and project/session/model/receiver verification are incomplete. Cursor's production adapter does not contain the verified creation route. WorkBuddy remains unresolved. | NOT VERIFIED |
| R10 | Cursor native composer identity and persistence were verified. OpenCode and Cline use existing application APIs. | The historical OpenCode and Cline evidence proves replies, not visibility in the original UI. WorkBuddy has no verified native conversation. | NOT VERIFIED for the full team |
| R11 | The connect skill tells Codex to delegate, inspect evidence, and send feedback. | Default research routing is not specified. Review and retry behavior is an instruction convention, not an enforceable workflow with tests. | NOT VERIFIED |
| R12 | The requirements require an explicit owner decision. The controller reports unavailable providers without changing models. | The connect skill says to transfer work automatically and let the primary finish when workers are exhausted. Structured quota options and an owner-decision flow are missing. | VERIFIED requirement conflict |

R5 is not assessed because it is absent. No requirement text was inferred for it.

## Provider capability boundary

| Provider | What the current repository can do | What remains unproven or unavailable |
| --- | --- | --- |
| OpenCode | List project sessions through the local service, attach an existing session, create only when none exists, send through Concord, and correlate replies. Historical round-trip evidence exists. | Explicit user-requested creation when sessions already exist, complete native UI evidence, strict saved-session recovery, and owner-directed quota handling. |
| Cline | List Hub sessions, attach an active existing session, preserve the current mode when sending, and correlate replies. Historical round-trip evidence exists. | Create or resume a native session through the production CLI, complete native UI evidence, strict saved-session recovery, and owner-directed quota handling. |
| Cursor | Discover local composer IDs, inspect and open the project, and use an existing Concord monitor. A temporary probe created a native composer. A Cursor-only connection passed. | Production-native creation is not integrated. End-to-end reply remains blocked by quota. Lease-only readiness can be false. |
| WorkBuddy | Discover `.acp-session.json` candidates and native receiver records when present. Prior investigation authenticated to the application broker but found no conversation API there. | Native create/load/prompt, visible reply, model verification, live receiver, and Concord round trip. |
| Codex | Supply the primary identity and invoke Concord MCP tools. | Deterministic review, default research assignment, retry ownership, and explicit owner decisions for quota or unavailable agents. |

## Confirmed high-priority findings

### F1. Monitor lease can create false readiness

`nativeReceiver` checks pipe reachability. For a pull monitor, it then accepts an unexpired `receiverExpiresAt` without another live check.

Evidence: `adapters.mjs:190-205`.

An isolated probe supplied a nonexistent pipe and a future lease. The function returned:

```json
{
  "provider": "cursor",
  "agentId": "cursor:synthetic",
  "state": "ready",
  "route": "Existing Concord monitor",
  "endpoint": "synthetic-endpoint"
}
```

Impact: R1 and R9 can report a live route when no receiver can accept work.

Required direction: distinguish `lease-present` from `receiver-ready`. Prove reachability through the real monitor path before setting `ready`.

### F2. R12 conflicts with the operating skill

Requirements: the owner chooses a model change, agent transfer, or Codex fallback. Automatic redistribution is forbidden.

Evidence: `concord_requirments.md:17` and `.agents/skills/concord-connect/SKILL.md:24`.

The skill instead instructs automatic transfer and primary fallback. `.agents/skills/verify/features/recovery.md:26` repeats the transfer assumption.

Impact: an agent following the skill can violate the source of truth even when the controller behaves correctly.

Required direction: use R12 and revise the operating instructions before further live delegation.

### F3. Saved-session recovery can change identity

Explicit `--select` is strict. A selection loaded from `.runtime` is not strict. `allowReselect` becomes true when no explicit selection was passed.

Evidence: `concord-connect.mjs:149-160` and `adapters.mjs:40-48`.

If the saved session is unavailable, OpenCode or Cline can select another available session. Cursor and WorkBuddy can fall back to another native endpoint for the same provider.

Impact: recovery can break R3 and R4 while still reporting `ready`.

Required direction: fail recovery with the old identity and candidates. Ask the owner before changing sessions.

### F4. The production session flow is incomplete

The CLI has no command that lists candidates and waits for selection. It has no provider-independent new-session request.

Evidence: `concord-connect.mjs:294-315`, `adapters.mjs:68-89`, and `adapters.mjs:131-176`.

OpenCode auto-creates only when no sessions exist. Cline attaches only to active existing sessions. Cursor's successful creation route lives in verification notes, not the production adapter. WorkBuddy has no proven route.

Impact: R3 and R9 cannot run as the documented user flow.

### F5. Model and native identity are not a uniform readiness gate

OpenCode and Cline reports may include a model. Native receiver reports primarily prove endpoint metadata. The snapshot's full `connected` value checks `state === 'ready'`, not explicit project, native session, and model verification for every provider.

Evidence: `concord-connect.mjs:125-146`, `concord-connect.mjs:187-191`, and `adapters.mjs:190-205`.

Impact: transport readiness can be mistaken for the complete R9 connection state.

### F6. The installation is not reproducible from the tracked repository

The root has no `package.json` or lockfile. `node_modules` is ignored. The controller imports Concord private module paths from version 0.29.1.

Evidence: `.gitignore:5-7`, `adapters.mjs:18-33`, and `node_modules/@concord-ai/concord-mcp/package.json:2-4`.

Impact: a fresh clone does not declare or install the runtime dependency. An upgrade can break private imports without an automated compatibility gate.

### F7. Behavioral regression coverage is manual

The tracked verification assets document real CLI journeys. There is no project test manifest or automated test suite for session selection, lease expiry, recovery, or policy decisions.

Evidence: `.agents/skills/verify/SKILL.md` and `.agents/skills/verify/features/`.

Current checks: both JavaScript files passed `node --check`. The local controller status returned `ENOENT` and exit 1. These facts do not prove a use case.

Impact: the false-readiness and reselection cases can regress without a failing test.

### F8. The policy layer is not enforceable

The skill describes delegation and review. The CLI exposes MCP calls and message waiting. It does not enforce task type routing, review ownership, or owner approval for redistribution.

Evidence: `.agents/skills/concord-connect/SKILL.md:17-27` and `concord-connect.mjs:317-380`.

Impact: R11 and R12 depend on each operator following prose consistently.

Decision needed: keep policy as operating instructions or enforce owner-affecting transitions in code.

## Assumptions that must not remain implicit

1. R5 was intentionally removed rather than accidentally omitted.
2. R12 overrides every conflicting operating instruction.
3. A saved session has the same identity guarantee as an explicit `--select` selection.
4. A lease is not sufficient evidence of a live receiver.
5. The first production release still requires all four providers, as the current requirements and default team state.
6. The controller's named pipe trusts only the intended Windows user and primary. The current source does not document or test this trust boundary.
7. Queued work while a controller is offline should follow one explicit resume policy.
8. Concord private APIs remain pinned until an upgrade passes real provider verification.
9. Documentation changes need a Graphify update policy. The official post-commit hook updates code only.
10. Live quota recovery requires an owner decision. Verification must not switch models to make a test pass.

## Current verification limits

- The full team has not connected successfully within 10 seconds.
- Cursor has a verified native session and receiver connection, but not a verified reply.
- WorkBuddy has a local saved-session candidate, not a verified live session or receiver.
- `tasklist.exe` timed out during this audit's sandboxed process check. Application running state is `INCONCLUSIVE` for that attempt.
- No live prompt was sent during this audit, so R6 was not remeasured.
- No failure-injection test was run against real applications.
- Independent cross-model review is unavailable. Claude CLI was blocked by the environment's program security policy. Codex CLI rejected the user's configured `gpt-6.2-sol` model as unavailable to the ChatGPT account. The owner's model was not changed.

## Decision trail

The append-only decision log is `.audit/concord-production-audit.tsv`.

## Glossary

- **Native session.** A conversation stored and visible in the original coding-agent application.
- **Receiver.** The local route that accepts Concord work for a specific native session.
- **Lease.** Stored metadata with an expiry time. It is not a reachability check.
- **Controller.** The background Node.js process that owns local attachments and relay endpoints for one workspace.
- **Primary.** The Codex identity that sends work and reads correlated replies.
- **Ready.** A provider state that should mean the selected project, session, model, and receiver satisfy the requirement. The current implementation does not apply one uniform readiness predicate.
- **Explicit selection.** An owner-provided `--select` value for the current command.
- **Saved selection.** A session identity loaded from `.runtime` during a later connection.

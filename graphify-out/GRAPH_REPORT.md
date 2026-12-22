# Graph Report - concord  (2026-12-22)

## Corpus Check
- 17 files · ~9,169 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .cmd 2)

## Summary
- 117 nodes · 247 edges · 9 communities (5 shown, 4 thin omitted)
- Extraction: 78% EXTRACTED · 22% INFERRED · 0% AMBIGUOUS · INFERRED: 54 edges (avg confidence: 0.89)
- Token cost: unavailable. The host did not return semantic subagent token usage; zero placeholders in `cost.json` are not measurements.
- Graph health: 3 parallel edges collapsed between identical node pairs. No missing endpoints, dangling endpoints, or self-loops were reported.

## Graph Freshness
- Built from commit: `d2090874`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Concord Requirements
- concord-connect.mjs
- adapters.mjs
- R6 Correlated Concord messaging
- runController

## God Nodes (most connected - your core abstractions)
1. `runController()` - 21 edges
2. `Concord Requirements` - 17 edges
3. `Variant B feasibility map` - 12 edges
4. `End-to-end Concord user flow` - 10 edges
5. `R6 Correlated Concord messaging` - 9 edges
6. `samePath()` - 8 edges
7. `attachCline()` - 8 edges
8. `inspectCursorProject()` - 8 edges
9. `Existing-session connection workflow` - 8 edges
10. `R1 Ten-second full-team connection deadline` - 8 edges

## Surprising Connections (you probably didn't know these)
- `Full-team connection acceptance gate` --implements--> `R1 Ten-second full-team connection deadline`  [INFERRED]
  .agents/skills/verify/SKILL.md → concord_requirments.md
- `Existing-session connection workflow` --implements--> `R1 Ten-second full-team connection deadline`  [INFERRED]
  .agents/skills/concord-connect/SKILL.md → concord_requirments.md
- `Existing-session connection workflow` --implements--> `R2 Model-free discovery`  [INFERRED]
  .agents/skills/concord-connect/SKILL.md → concord_requirments.md
- `Existing-session connection workflow` --implements--> `R3 Owner-selected sessions and models`  [INFERRED]
  .agents/skills/concord-connect/SKILL.md → concord_requirments.md
- `Existing-session connection workflow` --implements--> `R9 Project, session, model, and receiver verification`  [INFERRED]
  .agents/skills/concord-connect/SKILL.md → concord_requirments.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Correlated message roundtrip verification** — concord_requirments_r6_correlated_messaging, _agents_skills_concord_connect_skill_delegation_workflow, _agents_skills_concord_connect_skill_reply_correlation, _agents_skills_verify_skill_roundtrip_evidence, _agents_skills_verify_features_messages_pong_and_receipt_acceptance [INFERRED 0.85]
- **Identity-preserving recovery flow** — concord_requirments_r4_identity_preserving_recovery, concord_requirments_r7_owner_controlled_restart, _agents_skills_concord_connect_skill_recovery_policy, _agents_skills_verify_features_recovery_recovery_and_repeated_connection_feature, _agents_skills_verify_features_recovery_controller_identity_reuse [INFERRED 0.85]
- **Native connection acceptance flow** — concord_requirments_r1_connection_deadline, concord_requirments_r3_owner_selected_sessions, concord_requirments_r9_project_session_receiver_verification, concord_requirments_r10_visible_native_sessions, _agents_skills_verify_skill_full_team_connection_gate, _wayfinder_variant_b_native_route_decision [INFERRED 0.85]

## Communities (9 total, 4 thin omitted)

### Community 0 - "Concord Requirements"
Cohesion: 0.17
Nodes (10): Provider receiver routes, Cursor-only connection gate, Cursor native conversation and delivery route, Cursor quota blocker, Verified Cursor native session creation, Variant B feasibility map, Concord Requirements, End-to-end Concord user flow (+2 more)

### Community 1 - "concord-connect.mjs"
Cohesion: 0.12
Nodes (23): imported(), loadConcord(), argv, base, callConcordMcp(), connect(), emit(), flag() (+15 more)

### Community 2 - "adapters.mjs"
Cohesion: 0.14
Nodes (13): attachCline(), attachOpenCode(), canonical(), cursorWindowState(), exec, existingAgent(), hubCommand(), inspectCursorProject() (+5 more)

### Community 3 - "R6 Correlated Concord messaging"
Cohesion: 0.13
Nodes (15): Existing-session connection workflow, Concord delegation and ownership workflow, Batch reply correlation and acknowledgement, Connect existing sessions feature, Prompt and correlated reply feature, Verification feature map, Recovery and repeated connection feature, Message roundtrip evidence (+7 more)

### Community 4 - "runController"
Cohesion: 0.27
Nodes (16): localWorkBuddySessions(), nativeReceiver(), pipeReachable(), runningApplications(), errorResult(), loadSelection(), runController(), bind() (+8 more)

## Knowledge Gaps
- **1 isolated node(s):** `WorkBuddy IPC candidate controls`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 22 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `runController()` connect `runController` to `concord-connect.mjs`, `adapters.mjs`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `R6 Correlated Concord messaging` (e.g. with `Concord delegation and ownership workflow` and `Batch reply correlation and acknowledgement`) actually correct?**
  _`R6 Correlated Concord messaging` has 6 INFERRED edges - model-reasoned connections that need verification._
- **What connects `WorkBuddy IPC candidate controls` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `concord-connect.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.12 - nodes in this community are weakly interconnected._
- **Why does `Concord Requirements` connect `Concord Requirements` to `R6 Correlated Concord messaging`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `adapters.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.1422924901185771 - nodes in this community are weakly interconnected._
- **Why does `R6 Correlated Concord messaging` connect `R6 Correlated Concord messaging` to `Concord Requirements`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
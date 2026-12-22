# Decision frontier, round 1

These decisions are independent of one another. Facts were checked in the repository. Product choices belong to the owner.

## Q1. Missing requirement R5

Is R5 intentionally absent, so the audit should treat the current list as complete without inventing a replacement?

Recommended answer: yes. R5 was removed intentionally. Treat the 11 present IDs as the current requirement set.

## Q2. R12 overrides the connect skill

R12 requires an explicit owner decision before a model change, task transfer, or Codex fallback. `.agents/skills/concord-connect/SKILL.md` currently orders automatic transfer and primary fallback.

Recommended answer: yes. R12 is authoritative. Correct the skill and verification guidance so they never redistribute work without an owner decision.

## Q3. Saved-session recovery identity

Should a saved session receive the same strict identity guarantee as an explicit `--select` value? If it is unavailable, should the controller report the old identity and available candidates, then wait for the owner instead of selecting another session?

Recommended answer: yes. No automatic fallback to another session or endpoint for the same provider.

## Q4. Explicit session listing and creation

Should the CLI add a read-only `sessions` command and an explicit `--new provider` request? Connect should stop creating or choosing a session implicitly.

Recommended answer: yes. Listing and creation are separate owner actions. No provider may create a substitute session just to pass a readiness check.

## Q5. Enforce owner decisions in code

Should owner-affecting transitions be enforced by the controller rather than by prose instructions? This covers quota or unavailable-agent decisions, model changes, task transfer, and Codex fallback. Codex still performs evidence review and reasoning.

Recommended answer: yes. The controller should block forbidden transitions and expose verified choices. A skill alone cannot guarantee R12.

## Q6. Graphify updates for documents

The official hook updates code after commits and intentionally ignores documents. Requirement and design changes need an explicit Graphify update. Without a Gemini key, an agent session can run that update using the current model.

Recommended answer: yes. Keep the official code hook and add one instruction to the operating workflow: after changing requirements or design documents, run `/graphify --update`. Do not add a background watcher or require another API key.

## Q7. Local controller trust boundary

The controller uses a workspace-specific Windows named pipe. The source does not define whether other processes under the same Windows account are trusted or whether the pipe must reject them.

Recommended answer: yes. Define the trust boundary as the same Windows user only, verify the pipe ACL, and add a test that another user or unauthorized local client cannot issue connect, send, wait, or stop. Do not add remote access.

## Q8. Track Graphify outputs in Git

`graphify-out/graph.json` is currently generated and untracked. Tracking it makes the JSON a shared artifact but makes commits update it after the commit that changed code.

Recommended answer: yes for the first production baseline. Track `graph.json`, `.graphifyrc`, and the `.gitattributes` merge entry, while ignoring caches, credentials, temporary state, and reports unless the team wants them shared. Revisit once CI generates the graph.

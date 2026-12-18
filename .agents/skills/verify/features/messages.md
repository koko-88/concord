# Prompt and correlated reply

## Sub-features

Send through Concord, wake the selected existing session, receive and acknowledge a correlated reply.

## How to get to it (user POV)

Delegate a task to a connected agent and wait for its result.

## Driving it with the CLI

Use an actual ready recipient from the connect report. Use the current primary identity from the environment or supply it explicitly.

```powershell
$script = 'K:\concord\concord-connect.mjs'
$project = (Get-Location).Path
node $script send --workspace $project --to <actual-concord-agent-id> --key <unique-test-key> --prompt 'Connection verification only. Reply PONG through Concord to this message using your existing agent ID and original message ID. No project edits. Stop after replying.'
node $script wait --workspace $project --messages <id-from-send> --timeout 60
```

The original must have status replied and the response must contain PONG from the same agent. Use `inspect_work` on the reply ID to verify a read receipt.

## Gotchas

Invoking send starts real model work; use one short authorized prompt. Reuse its idempotency key if the send result was lost. A slow model may take longer than the connection deadline; distinguish model response time from transport readiness.


# Connect existing sessions

## Sub-features

Discover the selected project sessions, reconnect local receivers and report every requested provider within 10 seconds without invoking a worker model.

## How to get to it (user POV)

In a Codex chat, ask to connect Concord and name the team.

## Driving it with the CLI

```powershell
node 'K:\concord\concord-connect.mjs' connect --workspace (Get-Location).Path --agents opencode,cline,cursor,workbuddy
```

Record elapsedMs, connected, each provider state and process exit code. Pass requires every provider ready, elapsedMs <= 10000 and exit 0. Capture a failing route and reason when any member is unavailable.

## Gotchas

Cursor must have an active native Concord monitor in the intended session. WorkBuddy needs a verified wakeable receiver. Do not create a new session to make the check pass.


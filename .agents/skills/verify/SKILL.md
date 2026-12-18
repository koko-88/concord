---
name: verify
description: Verify Concord Connect's local Windows controller and CLI against actual existing coding-agent sessions, message receipts, connection deadline, and recovery.
---

# Verify Concord Connect

## Launch

From the initialized project root, choose the requested team (default: opencode,cline,cursor,workbuddy).

```powershell
$project = (Get-Location).Path
$script = 'K:\concord\concord-connect.mjs'
node --check $script
node --check 'K:\concord\adapters.mjs'
node $script connect --workspace $project
$connectExit = $LASTEXITCODE
```

Use the existing installed Concord store and owner-selected client sessions. Run outside the process sandbox if OpenCode cannot open its local log. A successful report must contain every requested provider with state `ready`, `connected: true`, elapsedMs <= 10000 and exit 0. A partial report is a failed full-team check. The controller is ready to accept `status` after boot. Do not run multiple project controllers for the same workspace.

## Doctor

```powershell
node $script status --workspace $project
```

Inspect the project, primary, target session identities, provider routes and states. A live named pipe or native monitor lease proves receiver availability. Use `concord doctor` in the project when a receiver is missing. The controller opens no model turns during connection; a successful connection check is not proof of a model reply.

## Drive

Read [features/README.md](features/README.md) and use its real CLI journeys. A single PING/PONG per selected agent is enough to prove the message route. To reuse a verification message already sent during this run, use its original Concord message ID with the wait command and inspect the original receipt and correlated reply. Never send duplicate tests merely to repeat evidence.

## Evidence

Capture connect output and exit code; record actual session IDs, elapsedMs, and all unavailable reasons. For dispatch, capture the real send message ID, receipt and wait reply. A matching PONG from the same recipient is success. A queued or delivered prompt without a reply is incomplete. Capture to `K:\concord\.verification\` using actual command output. The current full-team requirement is satisfied only when every named provider is ready within the deadline and the selected connection routes have verified roundtrips.

## Cleanup

If this run started a controller solely for verification, close it with:

```powershell
node $script stop --workspace $project
```

Verify the controller is unavailable afterward and keep all evidence files. If a production controller was already running, leave it running and retain the original configuration. Never stop the user's desktop applications or clear the project's Concord data.

## Helpers

The CLI is the driver: `connect`, `status`, `send`, `wait`, `stop`. No separate test server or fake agent is used.


# Recovery and repeated connection

## Sub-features

Reuse the controller and exact existing session selection, recover attachments, and preserve pending work. Stop closes only owned relay endpoints.

## How to get to it (user POV)

Run Connect to Concord again in the same project after a disconnect or a new Codex chat.

## Driving it with the CLI

```powershell
$script = 'K:\concord\concord-connect.mjs'
$project = (Get-Location).Path
node $script connect --workspace $project --agents opencode,cline,cursor,workbuddy
node $script connect --workspace $project --agents opencode,cline,cursor,workbuddy
node $script status --workspace $project
node $script stop --workspace $project
```

When the same team remains open, the repeated connect must preserve exact session IDs and controller PID. Capture the second status and exit codes. After stop, verify the owned controller is unavailable without stopping the agent applications.

## Gotchas

Ensure the initial controller was created by the verification run before stopping it. Older pending work is retained and needs explicit resume. The primary transfers unfinished work via Concord only when the assigned agent reports a limit; use remaining existing agents before the Codex fallback.


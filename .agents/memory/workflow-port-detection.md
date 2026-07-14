---
name: Workflow port detection workaround
description: Why waitForPort is omitted from the Start application workflow for foxprompt.
---

# Workflow port detection workaround

## The rule
The `Start application` workflow intentionally has no `waitForPort` setting.

**Why:** Replit's platform-side port/HTTP health check consistently fails for this app even though:
- Vite starts on port 5000 in ~400ms (confirmed in logs every run)
- `curl localhost:5000` returns HTTP 200 when started manually
- The server binds `0.0.0.0:5000` with `strictPort: true`

Every restart reported "workflow timed out: didn't open port 5000" regardless of timeout length, outputType (webview or console), or whether a bash wrapper or direct vite binary was used. Removing `waitForPort` entirely made the workflow start successfully.

**How to apply:** If the workflow ever needs to be reconfigured, do NOT add `waitForPort: 5000` back — it will break the workflow again. The app still shows in the webview since Vite serves on port 5000 and Replit's proxy routes there.

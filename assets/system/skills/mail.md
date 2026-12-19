---
name: Gmail Draft
description: Read the inbox and draft email in Gmail.
apps: gmail
permissions: accessibility
tools: open_app, click_by_text, type_text, click
risk: confirm-send
---

# Gmail Draft

Use this skill for reading and drafting email.

## Steps
1. `open_app` with `com.google.android.gm`.
2. Open the requested message with `click_by_text`.
3. Read the visible content and summarize it.
4. For a reply, `type_text` a draft and ask for approval.
5. `click` Send only after approval.

## Guardrails
- Never send, archive, or delete without confirmation.
- Do not open attachments automatically.

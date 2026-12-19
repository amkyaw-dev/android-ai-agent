---
name: WhatsApp Messaging
description: Open WhatsApp chats and send messages with confirmation.
apps: whatsapp
permissions: accessibility, contacts
tools: open_app, click_by_text, type_text, click
risk: confirm-send
---

# WhatsApp Messaging

Use this skill for WhatsApp conversations.

## Steps
1. `open_app` with `com.whatsapp`.
2. Resolve the contact through the Contacts permission.
3. `click_by_text` the chat name.
4. `type_text` the draft and ask for confirmation.
5. `click` Send only after approval.

## Guardrails
- Never send to a group without explicit approval.
- Do not read older messages after the task is complete.

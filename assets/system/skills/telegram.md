---
name: Telegram Messaging
description: Read chats, draft replies, and send messages in Telegram.
apps: telegram
permissions: accessibility
tools: open_app, click_by_text, type_text, click
risk: confirm-send
---

# Telegram Messaging

Use this skill when the user asks to read or send Telegram messages.

## Steps
1. `open_app` with `org.telegram.messenger`.
2. `click_by_text` the chat name the user named.
3. `type_text` the message into the composer.
4. Ask for confirmation, then `click` Send.

## Guardrails
- Always confirm before sending to a person or group.
- Do not open chats the user did not name.
- Stop if the screen shows a payment or delete action.

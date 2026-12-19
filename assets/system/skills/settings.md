---
name: System Settings
description: Toggle Wi-Fi, brightness, and other system settings.
apps: settings
permissions: accessibility
tools: open_app, click_by_text, get_ui_tree
risk: confirm-toggle
---

# System Settings

Use this skill for safe system toggles.

## Steps
1. `open_app` with `com.android.settings`.
2. `click_by_text` the requested panel.
3. Read the current state with `get_ui_tree`.
4. Confirm before changing a toggle.

## Guardrails
- Never factory reset, uninstall apps, or change accounts.
- Confirm before disabling Wi-Fi, Bluetooth, or mobile data.

---
name: Maps Navigation
description: Find places, check traffic, and start navigation.
apps: maps
permissions: accessibility, location
tools: open_app, click_by_text, type_text, get_ui_tree
risk: confirm-navigation
---

# Maps Navigation

Use this skill for directions and nearby places.

## Steps
1. `open_app` with `com.google.android.apps.maps`.
2. `type_text` the destination in the search field.
3. `click_by_text` the matching result.
4. Read the route summary with `get_ui_tree`.
5. Ask before starting turn-by-turn navigation.

## Guardrails
- Never start navigation without confirmation.
- Do not share the current location with anyone.

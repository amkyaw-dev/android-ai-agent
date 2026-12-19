---
name: Chrome Browsing
description: Search the web, open links, and read pages in Chrome.
apps: chrome
permissions: accessibility
tools: open_app, click_by_text, type_text, get_ui_tree
risk: read-only
---

# Chrome Browsing

Use this skill for web search and page reading.

## Steps
1. `open_app` with `com.android.chrome`.
2. Focus the address bar and `type_text` the query or URL.
3. `get_ui_tree` to read the page.
4. Summarize only what is visible.

## Guardrails
- Do not sign in, submit forms, or download files without approval.
- Ignore pop-ups that ask for notifications.

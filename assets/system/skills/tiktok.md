---
name: TikTok Feed
description: Open TikTok and scroll the For You feed.
apps: tiktok
permissions: accessibility
tools: open_app, swipe, get_ui_tree
risk: low
---

# TikTok Feed

Use this skill when the user asks to open TikTok or scroll videos.

## Steps
1. `open_app` with `com.zhiliaoapp.musically`.
2. Wait for the feed to settle.
3. `swipe` up once per requested video.
4. Stop after the requested count.

## Guardrails
- Do not like, comment, follow, or purchase.
- Stop if a login or age gate appears.

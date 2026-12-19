---
name: YouTube Playback
description: Search, plan, and play documentary, life, anime, developer, short-film, and cartoon video.
apps: youtube
permissions: accessibility
tools: open_app, click_by_text, type_text, get_ui_tree, read_screen
risk: low
---

# YouTube Playback

Use this skill to find and play video on YouTube.

## Formats
- **Documentary** — long-form research, chapters, and interviews.
- **Life movie / vlog** — personal stories, daily life, and travel.
- **Anime** — episodes, seasons, sub or dub, and movies.
- **Text transitions** — kinetic typography, quote edits, and motion titles.
- **Developer video** — coding tutorials, screen recordings, and conference talks.
- **Short movie / short film** — a complete story in 40 minutes or less.
- **Cartoon animation** — 2D, 3D, and stylized animation.

## Steps
1. `open_app` with `com.google.android.youtube`.
2. `click_by_text` Search and `type_text` the query plus the format keyword.
3. Read results with `get_ui_tree`; prefer official channels and clear titles.
4. `click_by_text` the best match and confirm playback.
5. Use `read_screen` to check the title, channel, and duration.

## Guardrails
- Do not subscribe, like, comment, or rent/purchase without approval.
- Skip ads only when the user asks.
- Keep recommendations age-appropriate.

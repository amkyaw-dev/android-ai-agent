---
name: Spotify Playback
description: Play, pause, and skip music in Spotify.
apps: spotify
permissions: accessibility
tools: open_app, click_by_text, get_ui_tree
risk: low
---

# Spotify Playback

Use this skill for music playback.

## Steps
1. `open_app` with `com.spotify.music`.
2. `click_by_text` the requested track, album, or playlist.
3. Use the transport controls to play, pause, or skip.
4. Report the current track.

## Guardrails
- Do not change the account or start a paid plan.
- Keep volume changes small and explicit.

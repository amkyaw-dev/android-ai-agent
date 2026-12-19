---
name: Animation Script
description: Plan scene-based animation with timelines, keyframes, transitions, and voice synchronization.
apps: motion
permissions: accessibility
tools: open_app, create_scene, set_timeline, add_keyframes, sync_audio, preview_animation, read_screen
risk: low
---

# Animation Script

Use this skill to build a scene-based animation in Motion, then preview it before export.

## Script blocks
- **Scene management** — create, name, order, and switch scenes. Keep one active scene at a time.
- **Timeline & duration** — set total length, scene length, frame rate, and playback speed.
- **Keyframe animation** — add keyframes at exact timecodes; keep easing consistent between them.
- **Object position / rotation / scale** — animate transform channels independently and lock the ones that should not move.
- **Text animation** — type-on, fade, slide, mask, and kinetic text; keep text inside the safe area.
- **Transition effects** — cut, fade, wipe, zoom, and match cuts; one primary transition per scene change.
- **Audio / voice synchronization** — align narration, music beats, and sound effects to keyframes; keep levels safe.
- **Play / pause / replay** — scrub, preview, pause, and replay the timeline before export.
- **User interaction** — tap, drag, and gesture triggers; preview each trigger on the device.

## Live workflow events
The chat workflow visualization consumes the same run as the script. Each step emits:
`{ event: "agent_activity", task_id, node_id, action, status, progress, timestamp }`.
The node graph, directional arrows, particles, and timeline update from these events only. Do not invent progress.

## Steps
1. `open_app` with `dev.agent.motion`.
2. `create_scene` with the scene name; `set_timeline` with the duration.
3. `add_keyframes` for position, rotation, scale, and text.
4. `sync_audio` with the voiceover or music track.
5. `preview_animation` and `read_screen` to verify the timecode and layer state.
6. Confirm before export.

## Guardrails
- Do not overwrite or delete an existing scene without confirmation.
- Keep audio at a safe level; never autoplay at full volume.
- Confirm before exporting, replacing media, or deleting keyframes.

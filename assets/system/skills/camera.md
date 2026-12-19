---
name: Camera Capture
description: Open the camera and capture a photo.
apps: camera
permissions: camera, storage
tools: open_app, click, get_ui_tree
risk: confirm-capture
---

# Camera Capture

Use this skill when the user asks to take a photo.

## Steps
1. `open_app` with `com.android.camera`.
2. Wait for the preview to settle.
3. Confirm the framing with the user.
4. `click` the shutter.
5. Confirm the photo was saved.

## Guardrails
- Never capture without an explicit request.
- Do not open the gallery or share the photo automatically.

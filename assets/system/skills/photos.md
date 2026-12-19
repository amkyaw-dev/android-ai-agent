---
name: Photos Gallery
description: Find and open photos in the gallery.
apps: photos
permissions: storage
tools: open_app, click_by_text, get_ui_tree
risk: read-only
---

# Photos Gallery

Use this skill to find a photo.

## Steps
1. `open_app` with `com.google.android.apps.photos`.
2. `click_by_text` Search and enter a description.
3. Read the results with `get_ui_tree`.
4. Open the photo the user chooses.

## Guardrails
- Do not delete, share, or upload photos.
- Do not open private albums without a direct request.

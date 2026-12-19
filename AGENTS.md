# Agent — AI Studio prototype

Interactive HTML/CSS/JS prototype of the Android AI Agent app described in
`Android-Ai-Agent.md`. Black-and-gray "AI Studio" visual direction with a
desktop phone mockup and a full-screen mobile layout.

## Run

```bash
cd /workspace/project
python3 -m http.server 12000 --bind 0.0.0.0
```

## Structure

- `index.html` — phone frame, screens, sheets, onboarding, Get started page, @ mention menu
- `assets/css/app.css` — design tokens, layout, components, motion, run panel, preview sheet
- `assets/js/app.js` — state, system loader, demo agent engine, @ mentions, Get started, previews, native bridge integration
- `assets/js/workflow.js` — AgentWorkflow visualization (nodes, arrows, play/pause/replay) used by the run panel
- `android/` — Android WebView wrapper + accessibility agent (see below)
- `assets/system/apps.json` — installed app registry (12 apps: mention token, package, glyph, permissions, skill)
- `assets/system/permissions.json` — permission catalog (11 permissions, defaults, risk)
- `assets/system/skills/index.json` — Skill.md manifest
- `assets/system/skills/*.md` — 12 Skill.md files with YAML frontmatter
- `Android-Ai-Agent.md` — authoritative product spec

## Key systems

- `@` mentions: typing `@` (or the composer `@` button) opens the installed-app dropdown. Selection inserts `@Mention`; the composer shows a removable chip; `buildMentionPlan()` opens the app, reads the UI tree, and loads the matching Skill.md. Blocked apps fail the `check_policy` step.
- Get started: `data-screen="start"` (no tab). `showStart()` / `renderStartPage()` render the app grid, Skill.md list, permission toggles, model, and system JSON readers. Reached from Settings → Get started, the chat starter card, or the onboarding final step.
- Automation run panel: `createRunPanel()` wraps tool cards in a collapsible dropdown with a live step counter and progress bar.
- Preview sheet: `openPreviewSheet()` renders a mini phone screen per app category; open it from an app's detail sheet (Get started → app → Preview). Built apps pass `app.built` and render the generated-files note instead of the manifest note.
- Build demo: `?demo=build` (or the "Build a notes app" chip) runs `create_project` → `write_file` → `write_file` → `preview_app`, then opens the Notes preview sheet.
- Video skill: `assets/system/skills/video.md` covers documentary, life movie/vlog, anime, text transitions, developer video, short film, and cartoon animation.
- System data is fetched at runtime; `app.js` keeps small fallbacks if the manifests cannot be loaded.

## Demo deep links

- `?tab=chat|tasks|console|providers|settings`
- `?start=1`
- `?mention=tele` (open the @ menu filtered)
- `?skill=video` (open a Skill.md sheet)
- `?onboarding=1`
- `?demo=telegram|notifications|tiktok|timer|build|animation`
- `?slow=1` slows the simulated run for review
- `?mockNative=1` installs a browser mock of the Android bridge so the screen-share card, floating bubble, native step results, and Grok-style arrow can be reviewed without a device
- `?native=1` hides the desktop phone bezel/status bar for the Android WebView

## Native on-device agent

`android/app/src/main/java/dev/agent/prototype/` contains:

- `MainActivity.java` — WebView shell. Loads `https://appassets.androidplatform.net/assets/index.html?native=1`, injects `AndroidAgent`, black status/nav bars, no zoom, portrait, adjustResize.
- `AgentBridge.java` — `@JavascriptInterface` bridge (`isReady`, `execute`, `getScreenFrame`, `startScreenShare`, `showFloatingIcon`, `openAccessibilitySettings`, `getDeviceInfo`). Executes on the main thread.
- `AgentAccessibilityService.java` — AccessibilityService that reads the UI tree, performs `open_app`, `click_by_text`, `type_text`, `swipe`, `click`, `set_timer`, `global_action`, and returns `{ok, needsUser, message}`. Shows a 30dp "A" floating bubble with `TYPE_ACCESSIBILITY_OVERLAY`, draws animated arrows to target bounds, and captures the screen with `takeScreenshot()` (Android 11+). If it cannot perform a step it returns `needsUser`, the JS asks the user, and the run continues.

Manifest: `BIND_ACCESSIBILITY_SERVICE` service, `INTERNET` (fonts), launcher `<queries>`, portrait, adjustResize. The service config is `res/xml/accessibility_service_config.xml` (`canPerformGestures`, `canRetrieveWindowContent`, `canTakeScreenshot`).

JS integration: `runAgent()` calls `window.AndroidAgent.execute()` for native tools when accessibility is ready; the Chat Body has a fixed screen-share preview (`#screenShareHost`), a fixed on-device setup banner (`#nativeBannerHost`), and the floating bubble is shown during a run. `?mockNative=1` provides a browser-only mock of the same bridge for design review.

## Android build

The sandbox now has JDK 21, Android SDK 35, and Gradle 8.9:

```bash
cd /workspace/project/android
export ANDROID_HOME=/home/openhands/android-sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export PATH=/home/openhands/gradle-8.9/bin:$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH
gradle assembleDebug --no-daemon
```

APK: `android/app/build/outputs/apk/debug/app-debug.apk` (package `dev.agent.prototype`, minSdk 26, targetSdk 35). `syncWebAssets` copies `index.html` + `assets/**` into the APK before `preBuild`.

To use the on-device agent: install the APK, open Agent, tap **Enable** on the On-device control banner, enable **Agent** in Android Accessibility settings, return to Agent, then run a command. The floating "A" bubble appears while a run is active; tap it to return to the chat. Screen share uses the accessibility screenshot API (Android 11+); no MediaProjection dialog.

<p align="center">
  <img src="docs/screenshots/app-icon.png" width="84" alt="Android AI Agent icon" />
</p>

<h1 align="center">Android AI Agent</h1>

<p align="center">
  <b>Real on-device actions · live screen share · live script · floating bot</b><br/>
  A native Android agent that opens apps, taps, types, swipes, and finishes multi-step tasks through Android accessibility.
</p>

<p align="center">
  <img alt="Android 8.0+" src="https://img.shields.io/badge/Android-8.0%2B-3ddc84?logo=android&logoColor=white" />
  <img alt="API 26+" src="https://img.shields.io/badge/API-26%2B-6ee7ff" />
  <img alt="Java 21" src="https://img.shields.io/badge/Java-21-f0a060" />
  <img alt="No cloud model" src="https://img.shields.io/badge/Cloud-none-8ef0c0" />
  <img alt="Apache-2.0" src="https://img.shields.io/badge/License-Apache--2.0-blue" />
</p>

> **Real actions only — no demo mode.**  
> The app never simulates a run. If Android accessibility is not enabled, the agent stops and shows setup instructions instead of faking taps or results. Every step in the Chat Body is a real accessibility action or a real failure that asks for help.

<p align="center">
  <img src="docs/screenshots/03-native-run.png" width="300" alt="Live on-device run with screen share, live script, and floating bot" />
</p>

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-chat.png" width="210" alt="Chat and starter commands" /><br/><sub><b>Chat</b> — real starter commands</sub></td>
    <td align="center"><img src="docs/screenshots/02-mention.png" width="210" alt="Mention an installed app" /><br/><sub><b>@ mention</b> — call an installed app</sub></td>
    <td align="center"><img src="docs/screenshots/07-runtime.png" width="210" alt="On-device runtime" /><br/><sub><b>Runtime</b> — local, no cloud model</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/03-native-run.png" width="210" alt="Live run with screen share and live script" /><br/><sub><b>Live run</b> — screen share + script</sub></td>
    <td align="center"><img src="docs/screenshots/04-confirm.png" width="210" alt="Confirmation before sending" /><br/><sub><b>Confirm</b> — asks before sending</sub></td>
    <td align="center"><img src="docs/screenshots/06-live-script.png" width="210" alt="Completed live script" /><br/><sub><b>Live script</b> — every step, live</sub></td>
  </tr>
</table>

<p align="center"><sub>Screenshots captured from the Android shell at 430 × 932.</sub></p>

## What it does

| Area | Behaviour |
| --- | --- |
| **Real app control** | Opens apps by package, finds nodes by text, taps, types, swipes, presses home/back, and sets timers through `AccessibilityService`. |
| **Screen awareness** | Reads the live accessibility tree and captures screen frames for the Chat Body preview. |
| **Live script** | The Chat Body shows each action as it happens: `open Telegram`, `tap "Mom"`, `type "I'll be late"`, `tap "Send"`. |
| **Screen share** | A live on-device frame appears above the chat while the agent works (Android 11+). |
| **Floating bot** | A small floating icon (the uploaded Android-head icon) appears over other apps; the service draws tap arrows on the target. |
| **Confirm before send** | Messages, sends, and other sensitive steps pause for an explicit **Send / Allow** confirmation. |
| **Ask, don't fake** | If a step needs a permission, a missing app, or manual input, the agent shows a toast, asks in chat, and continues the remaining steps. |
| **No cloud model** | The runtime is local. There is no API key, no token spend, and no simulated LLM provider. |
| **@ mention** | Type `@` in the composer to scope a request to an installed app and its Skill.md. |

## Architecture

```mermaid
flowchart LR
  UI["Chat UI<br/>index.html + app.js"] -->|JS bridge| B["AgentBridge.java"]
  B --> S["AgentAccessibilityService.java"]
  S -->|AccessibilityNodeInfo + gestures| A["Other apps"]
  S -->|TYPE_ACCESSIBILITY_OVERLAY| O["Floating bot + arrows"]
  S -->|takeScreenshot| F["Screen frames"]
  F --> UI
  S -->|step result JSON| UI
```

The UI is a WebView with a black-and-gray "AI Studio smooth" theme. `AgentBridge.java` exposes a small JavaScript API (`execute`, `getScreenFrame`, `showFloatingIcon`, `openAccessibilitySettings`). `AgentAccessibilityService.java` performs the actions on the main thread and returns `{ ok, message, needsUser }`.

## How a step runs

```mermaid
sequenceDiagram
  participant U as User
  participant UI as Chat UI
  participant B as AgentBridge
  participant S as AccessibilityService
  participant A as Target app
  U->>UI: open Telegram / tap Mom
  UI->>B: AndroidAgent.execute(tool, args)
  B->>S: run on main thread
  S->>A: performAction / dispatchGesture
  S-->>B: { ok, message, needsUser }
  B-->>UI: JSON result
  UI->>UI: append live-script line + screen frame
  alt needs user
    S-->>U: toast + chat prompt
    UI->>UI: continue remaining steps
  end
```

## Quick start

### Web UI preview

```bash
python3 -m http.server 12000
# open http://localhost:12000/?native=1
```

The browser preview is the same UI. It cannot execute Android actions, so when you try a command it shows the **On-device control is not ready** message instead of simulating a run.

### Build the Android app

Requirements: **JDK 21**, **Android SDK 35**, **Gradle 8.9**.

```bash
cd android
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
gradle assembleDebug
```

The APK is written to:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

This repository does not include a Gradle wrapper, so use your installed `gradle` (8.9) or generate a wrapper first.

## On-device setup

1. Install the debug APK (allow **Install unknown apps** for your file manager).
2. Open **Agent** and tap **On-device control → Enable**.
3. In **Settings → Accessibility**, enable **Agent**.
4. Allow **Display over other apps** so the floating bot and kill switch can appear.
5. On Android 11+, accept the screen-capture prompt when the first run starts.
6. Try a command. The floating bot appears, the Chat Body shows screen share and the live script, and the agent asks before sending.

The floating bubble and the **STOP** control are the kill switch. Stopping a run cancels the remaining steps immediately.

## Supported commands

| Say this | What the agent does |
| --- | --- |
| `Open Telegram` | Launches the app by package through accessibility. |
| `Tap Mom` | Finds the node whose text is “Mom” and taps it. |
| `Type I'll be late` | Types into the focused field. |
| `Scroll up` / `Go home` / `Go back` | Dispatches the gesture or global action. |
| `Set a 10 minute timer` | Opens Clock and starts a real timer. |
| `What's on the screen` | Reads the accessibility tree and reports. |
| `Send a Telegram message to Mom saying I'll be late` | Runs the real Telegram flow and asks for confirmation before **Send**. |
| `@Telegram open chats` | Scopes the request to Telegram and its skill manifest. |

`Summarize my notifications` is intentionally honest: notification access is not implemented in this build, so the agent asks you to check notifications manually instead of inventing a summary.

## Project structure

```text
index.html                         Chat UI shell
assets/
  css/app.css                      Black & gray theme, live script, screen share
  js/app.js                        Chat, command planner, native bridge calls
  js/workflow.js                   Run-panel animation
  icon/agent-icon.png              Uploaded launcher / floating-bot icon
  system/apps.json                 Installed-app registry
  system/permissions.json          Permission catalog
  system/skills/*.md               App-specific skill manifests
android/
  app/src/main/java/dev/agent/prototype/
    MainActivity.java              WebView + bridge registration
    AgentBridge.java               @JavascriptInterface surface
    AgentAccessibilityService.java Accessibility actions, overlay, screen capture
  app/src/main/res/                Launcher icon, themes, strings
docs/screenshots/                  README screenshots
```

## Safety and limitations

- **Powerful permissions.** Accessibility, overlay, and screen capture can control other apps. Enable them only on a device you own and understand.
- **Prototype, not production.** This is a debug APK and a focused prototype; it has not been hardened for the Play Store or for untrusted third-party apps.
- **No LLM planner.** Commands are mapped by a deterministic planner. An unrecognised request falls back to reading the current screen and device state; it is never guessed or simulated.
- **No notification listener.** Notification summaries are not implemented.
- **OEM differences.** Some manufacturers restrict `takeScreenshot` or accessibility gestures. If a step cannot run, the agent asks you to do it manually and continues.
- **No demo mode.** There are no hidden demo links, mock bridge, simulated taps, or fake task history in the app.

## License

Apache License 2.0 — see [LICENSE](LICENSE).

The launcher, adaptive/round icon, app header, assistant avatar, and floating bot use the image supplied for this project. The UI uses Clash Display and Satoshi from Fontshare.

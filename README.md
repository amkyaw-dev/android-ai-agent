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
  <img alt="Java 17" src="https://img.shields.io/badge/Java-17-f0a060" />
  <img alt="Bring your own provider" src="https://img.shields.io/badge/AI%20Provider-BYO-6ee7ff" />
  <img alt="Apache-2.0" src="https://img.shields.io/badge/License-Apache--2.0-blue" />
</p>

> **Real actions only — no demo mode.**  
> The app never simulates a run. If Android accessibility is not enabled, the agent stops and shows setup instructions instead of faking taps or results. Every step in the Chat Body is a real accessibility action or a real failure that asks for help.

<p align="center">
  <img src="docs/screenshots/03-native-run.png" width="300" alt="Live on-device run with screen share, live script, and floating bot" />
</p>

## Download

- **[Agent-release.apk](Agent-release.apk)** — signed release build (v1.0, 1.9 MB).
- `Agent.apk` — debug build for development.

## Screenshots

![Live action script](docs/screenshots/11-live-system.png)

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-chat.png" width="210" alt="Chat and starter commands" /><br/><sub><b>Chat</b> — real starter commands</sub></td>
    <td align="center"><img src="docs/screenshots/02-mention.png" width="210" alt="Mention an installed app" /><br/><sub><b>@ mention</b> — call an installed app</sub></td>
    <td align="center"><img src="docs/screenshots/07-ai-provider.png" width="210" alt="AI Provider screen" /><br/><sub><b>AI Provider</b> — on-device or your model</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/03-native-run.png" width="210" alt="Live run with screen share, workflow animation, and live script" /><br/><sub><b>Live run</b> — real workflow animation</sub></td>
    <td align="center"><img src="docs/screenshots/04-confirm.png" width="210" alt="Confirmation before sending" /><br/><sub><b>Confirm</b> — asks before sending</sub></td>
    <td align="center"><img src="docs/screenshots/06-live-script.png" width="210" alt="Completed live script" /><br/><sub><b>Live script</b> — every step, live</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/08-settings.png" width="210" alt="Settings with real toggles" /><br/><sub><b>Settings</b> — real toggles</sub></td>
    <td align="center"><img src="docs/screenshots/09-provider-sheet.png" width="210" alt="Add an AI provider" /><br/><sub><b>Add provider</b> — 16 presets + Keystore</sub></td>
    <td align="center"><img src="docs/screenshots/10-about.png" width="210" alt="About with admin and contact" /><br/><sub><b>About</b> — admin + contact</sub></td>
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
| **AI Provider** | Use the on-device deterministic planner or add your own **OpenAI-compatible**, **Anthropic**, **Gemini**, **Replicate**, or **Pollinations** provider. The **Quick add** list has 16 presets (Pollinations free/no-key, Groq, ModelScope, Cloudflare Workers AI, Google AI Studio, OpenRouter, Mistral, Cohere, Requesty, SambaNova, Cerebras, NVIDIA NIM, Replicate, ChatAnywhere, plus OpenAI/Anthropic). The provider receives the real tool schema and returns real tool calls; the app executes them. |
| **Real-time workflow** | The full workflow animation runs inside the Chat Body at the bottom of the run panel. Nodes, particles, and step state are driven by the actual `agent_activity` events. |
| **Run in background** | The optional foreground service keeps the automation process alive when you leave the app and shows a status notification. |
| **Real settings** | AI provider, confirm-dangerous, kill-switch overlay, background service, permissions, developer tools, and About with admin/contact are wired to real behaviour. |
| **@ mention** | Type `@` in the composer to scope a request to an installed app and its Skill.md. |

## Architecture

```mermaid
flowchart LR
  UI["Chat UI<br/>index.html + app.js"] -->|JS bridge| B["AgentBridge.java"]
  B --> S["AgentAccessibilityService.java"]
  B --> P["ProviderClient.java<br/>OpenAI · Anthropic · Gemini"]
  P -->|HTTPS| C["Your model"]
  B --> K["ProviderStore.java<br/>EncryptedSharedPreferences"]
  B --> R["AgentRunService.java<br/>foreground service"]
  S -->|AccessibilityNodeInfo + gestures| A["Other apps"]
  S -->|TYPE_ACCESSIBILITY_OVERLAY| O["Floating bot + arrows"]
  S -->|takeScreenshot| F["Screen frames"]
  F --> UI
  S -->|step result JSON| UI
```

The UI is a WebView with a black-and-gray "AI Studio smooth" theme. `AgentBridge.java` exposes a small JavaScript API (`execute`, `getScreenFrame`, `showFloatingIcon`, `openAccessibilitySettings`, `plan`, `listProviders`, `saveProvider`, `testProvider`, `setBackgroundMode`). `AgentAccessibilityService.java` performs the actions on the main thread and returns `{ ok, message, needsUser }`. `ProviderClient.java` calls the configured provider over HTTPS; `ProviderStore.java` keeps keys in Android Keystore-backed encrypted preferences.

## How a step runs

```mermaid
sequenceDiagram
  participant U as User
  participant UI as Chat UI
  participant B as AgentBridge
  participant S as AccessibilityService
  participant A as Target app
  U->>UI: open Telegram / tap Mom
  UI->>B: AndroidAgent.plan(prompt, tools)
  B-->>UI: real tool calls from the active provider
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

The browser preview is the same UI. It cannot execute Android actions, so when you try a command it shows the **On-device control is not ready** message instead of simulating a run. The AI Provider screen still works for adding and testing providers; in the browser the key stays in this browser's localStorage.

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
5. On Android 11+, screen frames come from the accessibility screenshot API — no extra capture prompt. If an OEM blocks it, the frame stays blank while the steps still run.
6. Try a command. The floating bot appears, the Chat Body shows screen share and the live script, and the agent asks before sending.

The floating bubble and the **STOP** control are the kill switch. Stopping a run cancels the remaining steps immediately.

### AI Provider

1. Open **AI** → **+**.
2. Choose **OpenAI-compatible**, **Anthropic**, or **Gemini**.
3. Enter the base URL, model, and API key; tap **Test connection**, then **Add provider**.
4. The active provider plans tool calls. If it fails or returns no usable calls, the app falls back to the on-device planner.

In the APK, keys are stored in Android Keystore-backed encrypted preferences. The browser preview uses localStorage.

### Provider presets

| Group | Providers |
| --- | --- |
| Free tier / rate-limited | **Pollinations (free, no key)**, Groq (`openai/gpt-oss-20b`), ModelScope, Cloudflare Workers AI, Google AI Studio, OpenRouter, Mistral (La Plateforme), Cohere, Requesty, SambaNova |
| Trial credit / developer sandbox | Cerebras, NVIDIA NIM, Replicate, ChatAnywhere |
| Direct | OpenAI, Anthropic |

- **Pollinations:** free, no key, 1 reply per 45 seconds per network; uses JSON-plan mode.
- **Conversation memory:** chat history, current goal, selected app, and completed steps persist locally; “it / that app / continue / အဲဒါ / ဆက်လုပ်” resolve from context.
- **Live action script:** Observe → Think → Act → Verify, showing only real observations and action results.
- **Device profile:** detects manufacturer/model/Android/OEM skin and opens the right accessibility, overlay, battery, and autostart settings.
- **Universal screen control v3:** one action per turn, with verification before the next step.
- **App opening works without accessibility:** open_app and open_url run from the app shell; taps, typing, and swipes still need accessibility.
- **Settings → Diagnostics:** shows Accessibility enabled/connected, provider storage, overlay, notifications, and Android SDK.
- **Chat vs action:** the system prompt keeps greetings and questions conversational; tools run only for clear on-device actions. **Settings → System prompt** shows the exact prompt.
- **Groq:** the preset uses `openai/gpt-oss-20b`, which supports tool calls on the free tier.
- **Cloudflare Workers AI:** replace `{ACCOUNT_ID}` in the base URL with your account ID; use an API token as the key.
- **OpenRouter:** the preset uses a `:free` model; change it for paid models.
- **Replicate:** uses Replicate's native predictions API with a JSON-plan prompt, not OpenAI tool calling.
- **ChatAnywhere:** a third-party proxy with its own free/limited quota and terms.
- Quotas, models, and free-tier rules are controlled by each provider and can change. The app does not bundle any provider keys or credits.

### Accessibility readiness

The app checks the system's enabled accessibility service, not only the live connection. If the service is enabled but still binding, the banner shows **Connecting…** instead of asking you to enable it again. The action bridge also waits briefly for the service and reports a clear "connecting" message instead of a false "Accessibility is off".

### Run in background

**Settings → Run in background** starts a foreground service with a notification. The automation process stays alive when you leave the app; turn it off from the same switch.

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
  js/app.js                        Chat, provider UI, planner, native bridge calls
  js/workflow.js                   Inline run-panel animation
  icon/agent-icon.png              Uploaded launcher / floating-bot icon
  system/apps.json                 Installed-app registry
  system/permissions.json          Permission catalog
  system/skills/*.md               App-specific skill manifests
android/
  app/src/main/java/dev/agent/prototype/
    MainActivity.java              WebView + bridge registration
    AgentBridge.java               @JavascriptInterface surface
    AgentAccessibilityService.java Accessibility actions, overlay, screen capture
    ProviderStore.java             Keystore-backed provider registry
    ProviderClient.java            OpenAI / Anthropic / Gemini tool calling
    AgentRunService.java           Optional foreground service
  app/src/main/res/                Launcher icon, themes, strings
docs/screenshots/                  README screenshots
```

## Safety and limitations

- **Powerful permissions.** Accessibility, overlay, and screen capture can control other apps. Enable them only on a device you own and understand.
- **Prototype, not production.** This is a debug APK and a focused prototype; it has not been hardened for the Play Store or for untrusted third-party apps.
- **Planner choice.** The on-device deterministic planner covers the listed commands. A configured provider can plan other supported tool sequences; if the provider fails or returns no usable tool calls, the app falls back to the deterministic planner. There is no hidden mock model.
- **Provider keys.** In the APK, keys are stored with `EncryptedSharedPreferences` (Android Keystore). In the browser preview, keys stay in this browser's localStorage. The provider is called over HTTPS; network access is required.
- **Foreground service.** The optional background service shows a notification; turn it off from Settings.
- **Third-party providers.** Pollinations, Groq, ModelScope, Cloudflare, Google AI Studio, OpenRouter, Mistral, Cohere, Requesty, SambaNova, Cerebras, NVIDIA NIM, Replicate, and ChatAnywhere are external services. Requests go directly to the provider you select; review their terms and data policies. The app does not include keys or free-tier credits.
- **No notification listener.** Notification summaries are not implemented.
- **OEM differences.** Some manufacturers restrict `takeScreenshot` or accessibility gestures. If a step cannot run, the agent asks you to do it manually and continues.
- **No demo mode.** There are no hidden demo links, mock bridge, simulated taps, or fake task history in the app.

## Admin & contact

- **Admin:** [amkyaw-dev](https://github.com/amkyaw-dev)
- **GitHub:** https://github.com/amkyaw-dev
- **Contact / issues:** https://github.com/amkyaw-dev/android-ai-agent/issues

## License

Apache License 2.0 — see [LICENSE](LICENSE).

The launcher, adaptive/round icon, app header, assistant avatar, and floating bot use the image supplied for this project. The UI uses Clash Display and Satoshi from Fontshare.

## Native control engine (feature/advanced-human-screen-control)

This branch fixes the native layer, not only the UI.

- Accessibility state is split into **enabled**, **connected**, and **operational**.
- Tap, swipe, long-press, and double-tap return the real gesture completion result.
- App launch is verified against the foreground package; `verified: true` is reported only after the check.
- Installed launchable applications are discovered from the device, not limited to a hardcoded list.
- Task records report `success`, `failed`, `needs_user`, or `cancelled`.
- `open_app` and `open_url` work without accessibility; taps, typing, and swipes require it.

### Permissions

| Permission | Why |
| --- | --- |
| Accessibility service | Read the UI tree and perform gestures. |
| Display over other apps | Floating Agent bubble and kill switch. |
| Notifications | Background run status and stop action. |
| Alarm & reminders | Set timers without opening the clock UI. |
| Screen capture (MediaProjection) | Optional live screen preview. |

### Build

```bash
cd android
ANDROID_KEYSTORE_PATH=/path/to/release.jks \
ANDROID_KEYSTORE_PASSWORD=... \
ANDROID_KEY_ALIAS=... \
ANDROID_KEY_PASSWORD=... \
gradle testDebugUnitTest assembleRelease bundleRelease
```

Signing keys and API credentials are never committed. The GitHub Actions workflow reads them from repository secrets.

### Limitations

See `TEST_REPORT.md`. Optional Shizuku, Agent IME, notification listener, usage access, and Phase 3 computer vision are not claimed as implemented.

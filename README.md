# Android AI Agent

A black-and-gray "AI Studio" prototype of an Android AI agent. The web UI runs in a native Android WebView shell, and an AccessibilityService performs real on-device actions.

## What it does

- Chat UI with `@` mentions, skills, automation run panel, preview sheets, and an app-builder demo.
- On-device agent: open apps, tap by text, type, swipe, global back/home, and set timers through Android accessibility.
- Screen-share preview in the Chat Body (Android 11+ accessibility screenshot).
- Tiny 30dp floating bot bubble (uploaded Android-head icon) over other apps.
- Animated arrow overlay pointing at the target of a tap.
- If a step cannot be completed, the agent asks the user and continues with the remaining steps.
- Real-time live script in the Chat Body, streamed as each action runs.

## Web preview

```bash
cd /workspace/project
python3 -m http.server 12000 --bind 0.0.0.0
```

Open `http://localhost:12000/`.

Useful deep links:

- `?demo=telegram|notifications|tiktok|timer|build|animation`
- `?slow=1`
- `?mockNative=1` — browser mock of the Android bridge (screen-share card, live script, floating bubble, arrow)
- `?native=1` — hides the desktop phone bezel for the Android WebView

## Android build

The project uses JDK 21, Android SDK 35, and Gradle 8.9.

```bash
cd android
export ANDROID_HOME=/home/openhands/android-sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export PATH=/home/openhands/gradle-8.9/bin:$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH
gradle assembleDebug --no-daemon
```

APK: `android/app/build/outputs/apk/debug/app-debug.apk` (package `dev.agent.prototype`, minSdk 26, targetSdk 35).

`syncWebAssets` copies `index.html` and `assets/**` into the APK before `preBuild`.

## On-device setup

1. Install the APK and open **Agent**.
2. Tap **Enable** on the **On-device control** banner.
3. Enable **Agent** under Android Accessibility settings.
4. Return to Agent and run a command, for example `open Telegram` or `tap Mom`.
5. While a run is active, the small bot bubble appears over other apps. Tap it to return to the chat.
6. The Chat Body shows the screen-share preview and the live script. If a step needs help, a toast and chat message explain what to do; the rest continues.

Screen share uses `AccessibilityService.takeScreenshot()` and requires Android 11+. It does not use MediaProjection or a screen-capture permission dialog.

## Limitations

- The planner is a deterministic prototype. Connect an LLM for open-ended commands.
- Notification reading is not implemented; the agent asks the user to check manually.
- Accessibility labels vary by app; some steps may need manual help.
- This is a debug APK. Accessibility, overlay, and screen capture require policy review before Play Store distribution.

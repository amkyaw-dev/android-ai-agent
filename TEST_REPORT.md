# Test Report — feature/advanced-human-screen-control

## Environment

- Branch: `feature/advanced-human-screen-control`
- JDK 21.0.13, Gradle 8.9, Android SDK 35, build-tools 35.0.0
- Sandbox: no Android device or emulator (`adb devices` empty; no KVM/AVD), so runtime device tests are listed as not run rather than reported as passing.

## Automated tests run

| Command | Result |
| --- | --- |
| `gradle testDebugUnitTest` | PASS — `ProviderClientTest` (2) and `DeviceProfileTest` (2) |
| `gradle assembleDebug` | PASS |
| `gradle assembleRelease` | PASS (signed when `ANDROID_KEYSTORE_PATH` is set) |
| `gradle bundleRelease` | PASS |
| `gradle lint` | In CI workflow |
| `gradle connectedDebugAndroidTest` | NOT RUN — no device in this sandbox |

## Instrumentation tests added (require a device)

- `AgentControlTest.accessibilityServiceConfigIsDeclared`
- `AgentControlTest.launchableAppsIncludeSelf`

## Native control changes in this PR

- Accessibility state is split into enabled, connected, and operational; `isReady()` is now operational.
- `execute`, `observe`, and `executeAction` no longer round-trip through the main thread, so gesture completion callbacks are not blocked.
- Tap, swipe, long-press, and double-tap report the real gesture callback result.
- App launch waits for the foreground package and reports `verified: true/false`; it never reports verified success without checking.
- Installed launchable applications are discovered through `PackageManager` and merged into the app registry.
- Task records use `success`, `failed`, `needs_user`, and `cancelled` instead of assuming success.
- `open_app` and `open_url` run from the app shell and work without accessibility; taps, typing, and swipes require accessibility.

## Not implemented in this PR (no fake success)

- Phase 3 computer vision (button/icon detection from screenshots). Screenshot capture and coordinate mapping data exist, but no CV claim is made.
- Optional Shizuku, Agent IME, notification listener, and usage-access integrations. These remain optional future work and are not presented as working.
- Instrumentation execution on Xiaomi/Redmi, Samsung, and stock devices. No hardware is available here.

## Manual device checklist

1. Install `Agent-release.apk`.
2. Open **Settings → Device → Accessibility settings** and enable **Agent**.
3. Confirm the Chat banner shows **Accessibility ready · screen control active**.
4. Ask **Open Chrome** and confirm the app opens and the live script shows `verified`.
5. Ask **Tap Search** and confirm the gesture callback reports success.
6. Ask to type into a focused field and confirm the text appears.
7. Open **Settings → Diagnostics** and capture the output if any step fails.

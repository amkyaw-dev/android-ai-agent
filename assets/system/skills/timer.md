---
name: Clock and Timers
description: Set timers and alarms in Clock.
apps: clock
permissions: accessibility
tools: open_app, set_timer, click_by_text
risk: low
---

# Clock and Timers

Use this skill for timers and alarms.

## Steps
1. `open_app` with `com.google.android.deskclock`.
2. Choose Timer or Alarm with `click_by_text`.
3. `set_timer` with the requested duration.
4. Confirm the countdown is running.

## Guardrails
- Do not delete existing alarms.
- Confirm durations longer than one hour.

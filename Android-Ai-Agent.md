🏗️ Android AI Agent — Master Project Structure (Final)

ဒါက တစ်ခုတည်းသော authoritative referen ce ဖြစ်ပါတယ်။ ယခင် discuss လုပ်ခဲ့သမျှ အားလုံး ပေါင်းစပ်ပြီး implementation-ready ဖြစ်အောင် စီစဉ်ထားပါတယ်။

---

📊 Project Summary

အမျိုးအစား Module အရေအတွက် File အကြမ်းဖျင်း
app 1 ~25
core/* 8 ~85
domain/* 3 ~60
data/* 3 ~45
agent/* 8 ~70
automation/* 13 ~110
skills/* 13 ~130
feature/* 7 ~90
စုစုပေါင်း 56 modules ~615 files

Gradle build time (est.): 2–4 မိနစ် (clean), 15–30 စက္ကန့် (incremental)

---

🌲 Master Tree — Single View

```
ai-agent-android/
│
├── 📄 settings.gradle.kts ················ 56 modules declare
├── 📄 build.gradle.kts ··················· root plugins
├── 📄 gradle.properties ·················· JVM args, AndroidX
├── 📄 local.properties ··················· (gitignore) API keys
├── 📄 .gitignore
├── 📄 README.md
├── 📄 LICENSE
│
├── 📁 gradle/
│   ├── libs.versions.toml ················ version catalog
│   └── wrapper/
│       ├── gradle-wrapper.jar
│       └── gradle-wrapper.properties
│
├── 📁 .github/
│   └── workflows/
│       ├── ci.yml ························ lint + test + build
│       └── release.yml ··················· signed APK/AAB
│
├── 📁 docs/
│   ├── ARCHITECTURE.md
│   ├── PROVIDERS.md ······················ AI provider setup
│   ├── PERMISSIONS.md ···················· all permission flows
│   ├── ADDING_A_SKILL.md ················· skill dev guide
│   ├── ADDING_A_TOOL.md ·················· tool dev guide
│   └── SECURITY.md ······················· token/safety policy
│
└── 📁 (source modules below)
```

---

📱 app/ — Application Shell

```
app/
├── 📄 build.gradle.kts
├── 📄 proguard-rules.pro
└── src/
    ├── main/
    │   ├── 📄 AndroidManifest.xml
    │   ├── 📁 res/
    │   │   ├── values/
    │   │   │   ├── strings.xml
    │   │   │   ├── strings_my.xml ······· Burmese
    │   │   │   ├── colors.xml
    │   │   │   └── themes.xml
    │   │   ├── xml/
    │   │   │   ├── accessibility_config.xml
    │   │   │   ├── method.xml ··········· IME
    │   │   │   ├── backup_rules.xml ····· exclude tokens
    │   │   │   ├── data_extraction_rules.xml
    │   │   │   └── network_security_config.xml
    │   │   ├── mipmap-*/ ················ launcher icons
    │   │   └── drawable/
    │   └── java/com/yourname/agent/
    │       ├── 📄 AgentApplication.kt ··· @HiltAndroidApp
    │       ├── 📄 MainActivity.kt ······· single activity
    │       │
    │       ├── 📁 navigation/
    │       │   ├── AppNavHost.kt
    │       │   ├── Routes.kt ············ type-safe routes
    │       │   └── DeepLinkHandler.kt
    │       │
    │       ├── 📁 di/
    │       │   ├── AppModule.kt
    │       │   ├── NetworkModule.kt
    │       │   ├── DatabaseModule.kt
    │       │   ├── CryptoModule.kt
    │       │   ├── ProviderModule.kt
    │       │   ├── LlmModule.kt
    │       │   ├── AgentModule.kt
    │       │   ├── AutomationModule.kt
    │       │   └── SkillsModule.kt
    │       │
    │       ├── 📁 service/
    │       │   ├── AgentForegroundService.kt
    │       │   ├── BootReceiver.kt ······ restart watchdog
    │       │   └── ServiceWatchdogReceiver.kt
    │       │
    │       └── 📁 util/
    │           └── NotificationHelper.kt
    │
    ├── test/ ································ unit tests
    └── androidTest/ ························· instrumented tests
```

---

🧱 core/ — Foundation Layer (8 modules)

core:common

```
core/common/
├── build.gradle.kts
└── src/main/java/com/yourname/core/common/
    ├── Result.kt ························ Success/Error/Loading
    ├── AppDispatchers.kt
    ├── Logger.kt ························ Timber wrapper
    ├── Constants.kt
    ├── extensions/
    │   ├── StringExt.kt ················· masking, Base64
    │   ├── ContextExt.kt ················ dp, toast, vibrate
    │   ├── ViewExt.kt
    │   └── CollectionExt.kt
    ├── coroutines/
    │   ├── FlowExt.kt
    │   └── CoroutineExt.kt
    └── time/
        └── TimeProvider.kt
```

core:crypto

```
core/crypto/
├── build.gradle.kts
└── src/main/java/com/yourname/core/crypto/
    ├── CryptoManager.kt ················· AES-GCM Keystore
    ├── KeyStoreHelper.kt
    ├── EncryptedBlob.kt
    ├── EncryptedTokenStore.kt ··········· per-provider token
    └── di/CryptoModule.kt
```

core:database

```
core/database/
├── build.gradle.kts
└── src/main/java/com/yourname/core/database/
    ├── AgentDatabase.kt ················· Room database
    ├── entity/
    │   ├── ConversationEntity.kt
    │   ├── MessageEntity.kt
    │   ├── TaskEntity.kt
    │   ├── ToolCallEntity.kt
    │   ├── ProviderEntity.kt ············ NO token field
    │   └── PermissionLogEntity.kt
    ├── dao/
    │   ├── ConversationDao.kt
    │   ├── MessageDao.kt
    │   ├── TaskDao.kt
    │   ├── ProviderDao.kt
    │   └── PermissionLogDao.kt
    ├── converter/Converters.kt
    ├── migration/
    │   ├── Migration_1_2.kt
    │   └── Migration_2_3.kt
    └── di/DatabaseModule.kt
```

core:datastore

```
core/datastore/
├── build.gradle.kts
└── src/main/java/com/yourname/core/datastore/
    ├── UserPreferences.kt ··············· activeProviderId, theme
    ├── SettingsKeys.kt
    └── di/DataStoreModule.kt
```

core:network

```
core/network/
├── build.gradle.kts
└── src/main/java/com/yourname/core/network/
    ├── HttpClientProvider.kt ············ per-provider OkHttp
    ├── NetworkMonitor.kt
    ├── interceptor/
    │   ├── BearerAuthInterceptor.kt
    │   ├── AnthropicHeaderInterceptor.kt
    │   ├── RetryInterceptor.kt
    │   └── LoggingInterceptor.kt ········ token masked
    └── di/NetworkModule.kt
```

core:ui

```
core/ui/
├── build.gradle.kts
└── src/main/java/com/yourname/core/ui/
    ├── theme/
    │   ├── AgentTheme.kt
    │   ├── Color.kt
    │   ├── Type.kt ······················ Padauk/Noto Sans MM
    │   └── Shape.kt
    ├── component/
    │   ├── AgentButton.kt
    │   ├── AgentCard.kt
    │   ├── AgentTextField.kt
    │   ├── AgentDialog.kt
    │   ├── AgentBottomSheet.kt
    │   ├── LoadingOverlay.kt
    │   ├── ErrorBanner.kt
    │   └── EmptyState.kt
    └── extension/ModifierExt.kt
```

core:permissions

```
core/permissions/
├── build.gradle.kts
└── src/main/java/com/yourname/core/permissions/
    ├── PermissionManager.kt ············· aggregate
    ├── PermissionState.kt ··············· GRANTED/DENIED/NOT_REQUESTED
    ├── PermissionSnapshot.kt ············ all-at-once status
    ├── PermissionRequester.kt
    ├── SpecialAccessChecker.kt ·········· unified checker
    ├── AccessibilityChecker.kt
    ├── OverlayChecker.kt
    ├── NotificationListenerChecker.kt
    ├── UsageAccessChecker.kt
    ├── ImeChecker.kt
    └── di/PermissionsModule.kt
```

core:device-capability

```
core/device-capability/
├── build.gradle.kts
└── src/main/java/com/yourname/core/device/capability/
    ├── DeviceCapabilities.kt ············ API level, OEM, rooted
    ├── OemHelper.kt ····················· MIUI/Samsung/Huawei quirks
    ├── OemType.kt
    ├── BatteryOptimizationHelper.kt
    ├── ForegroundServiceHelper.kt
    └── di/DeviceCapabilityModule.kt
```

---

🎯 domain/ — Business Logic (3 modules)

domain:model

```
domain/model/
├── build.gradle.kts
└── src/main/java/com/yourname/domain/model/
    ├── conversation/
    │   ├── Conversation.kt
    │   ├── Message.kt ··················· role, content, toolCalls
    │   ├── MessageRole.kt ··············· USER/ASSISTANT/TOOL/SYSTEM
    │   └── ToolCall.kt
    ├── task/
    │   ├── AgentTask.kt
    │   ├── TaskStatus.kt ················ PENDING/RUNNING/SUCCESS/FAILED/CANCELLED
    │   └── AgentEvent.kt ················ sealed event hierarchy
    ├── provider/
    │   ├── AiProvider.kt
    │   ├── ProviderType.kt ·············· ANTHROPIC/OPENAI/GEMINI/CUSTOM
    │   ├── ModelInfo.kt
    │   ├── ProviderTestResult.kt
    │   └── ProviderTestStatus.kt
    ├── skill/
    │   ├── SkillType.kt ················· MESSAGING/TIKTOK/YOUTUBE...
    │   └── RiskLevel.kt ················· SAFE/CONFIRM/DANGEROUS
    ├── tool/
    │   ├── ToolDefinition.kt
    │   ├── ToolParameters.kt
    │   ├── ToolProperty.kt
    │   └── ToolResult.kt
    ├── permission/PermissionType.kt
    └── llm/
        ├── LlmConfig.kt
        ├── LlmResponse.kt
        └── LlmStreamChunk.kt
```

domain:repository

```
domain/repository/
├── build.gradle.kts
└── src/main/java/com/yourname/domain/repository/
    ├── ConversationRepository.kt
    ├── TaskRepository.kt
    ├── LlmRepository.kt
    ├── SettingsRepository.kt
    ├── DeviceRepository.kt
    ├── ProviderRepository.kt
    ├── PermissionRepository.kt
    └── MemoryRepository.kt
```

domain:usecase

```
domain/usecase/
├── build.gradle.kts
└── src/main/java/com/yourname/domain/usecase/
    ├── agent/
    │   ├── RunAgentTaskUseCase.kt ······· ⭐ core loop
    │   ├── CancelTaskUseCase.kt
    │   ├── PauseTaskUseCase.kt
    │   ├── ResumeTaskUseCase.kt
    │   ├── GetTaskHistoryUseCase.kt
    │   └── BuildSystemPromptUseCase.kt
    ├── conversation/
    │   ├── GetConversationUseCase.kt
    │   ├── CreateConversationUseCase.kt
    │   ├── DeleteConversationUseCase.kt
    │   └── ListConversationsUseCase.kt
    ├── provider/
    │   ├── AddProviderUseCase.kt
    │   ├── UpdateProviderUseCase.kt
    │   ├── DeleteProviderUseCase.kt
    │   ├── SetActiveProviderUseCase.kt
    │   ├── TestProviderUseCase.kt
    │   └── ListProvidersUseCase.kt
    └── permission/
        ├── CheckAllPermissionsUseCase.kt
        └── GetPermissionSnapshotUseCase.kt
```

---

💾 data/ — Data Access (3 modules)

data:provider

```
data/provider/
├── build.gradle.kts
└── src/main/java/com/yourname/data/provider/
    ├── ProviderRepositoryImpl.kt
    ├── ProviderMapper.kt ················ entity ↔ domain
    ├── ProviderTokenStore.kt ············ wraps EncryptedTokenStore
    ├── ProviderValidator.kt ············· baseUrl/token format
    ├── ProviderHealthChecker.kt ········· test connection
    ├── ModelCatalogProvider.kt ·········· known models per type
    └── di/ProviderDataModule.kt
```

data:llm

```
data/llm/
├── build.gradle.kts
└── src/main/java/com/yourname/data/llm/
    ├── LlmRepositoryImpl.kt ············· uses active provider
    ├── router/
    │   └── LlmRouter.kt ················· ProviderType → Adapter
    ├── adapter/
    │   ├── LlmAdapter.kt
    │   ├── AnthropicAdapter.kt
    │   ├── OpenAiAdapter.kt
    │   ├── GeminiAdapter.kt
    │   └── OpenAiCompatibleAdapter.kt ··· custom baseUrl
    ├── dto/
    │   ├── anthropic/ ··················· Request/Response/Stream
    │   ├── openai/ ······················ Request/Response/Stream
    │   └── gemini/ ······················ Request/Response
    ├── mapper/
    │   ├── MessageMapper.kt
    │   ├── ToolMapper.kt
    │   └── RoleMapper.kt
    └── di/LlmModule.kt
```

data:repository

```
data/repository/
├── build.gradle.kts
└── src/main/java/com/yourname/data/repository/
    ├── ConversationRepositoryImpl.kt
    ├── TaskRepositoryImpl.kt
    ├── SettingsRepositoryImpl.kt
    ├── DeviceRepositoryImpl.kt
    ├── PermissionRepositoryImpl.kt
    ├── MemoryRepositoryImpl.kt
    ├── mapper/
    │   ├── ConversationMapper.kt
    │   ├── MessageMapper.kt
    │   └── TaskMapper.kt
    └── di/RepositoryModule.kt
```

---

🤖 agent/ — Agent Engine (8 modules)

agent:core

```
agent/core/
├── build.gradle.kts
└── src/main/java/com/yourname/agent/core/
    ├── Tool.kt ·························· interface
    ├── ToolRegistry.kt ·················· holds all tools
    ├── ToolExecutor.kt
    ├── ToolExecutorImpl.kt
    ├── ToolError.kt
    ├── confirmation/
    │   ├── ConfirmationManager.kt
    │   ├── ConfirmationRequest.kt
    │   └── ConfirmationResult.kt
    └── di/AgentCoreModule.kt
```

agent:tools

```
agent/tools/
├── build.gradle.kts
└── src/main/java/com/yourname/agent/tools/
    ├── device/
    │   ├── OpenAppTool.kt
    │   ├── KillAppTool.kt
    │   ├── TypeTextTool.kt
    │   ├── ClickTool.kt
    │   ├── ClickByTextTool.kt
    │   ├── SwipeTool.kt
    │   ├── LongPressTool.kt
    │   ├── DoubleTapTool.kt
    │   ├── DragTool.kt
    │   ├── PinchZoomTool.kt
    │   ├── PressBackTool.kt
    │   ├── PressHomeTool.kt
    │   ├── PressRecentsTool.kt
    │   ├── TakeScreenshotTool.kt
    │   ├── StartRecordingTool.kt
    │   ├── StopRecordingTool.kt
    │   ├── WaitTool.kt
    │   ├── GetUiTreeTool.kt
    │   ├── WaitForElementTool.kt
    │   └── ScrollTool.kt
    ├── system/
    │   ├── GetCurrentTimeTool.kt
    │   ├── OpenUrlTool.kt
    │   ├── SetClipboardTool.kt
    │   ├── GetClipboardTool.kt
    │   ├── ToggleWifiTool.kt
    │   ├── SetVolumeTool.kt
    │   ├── SetBrightnessTool.kt
    │   ├── GetDeviceStateTool.kt
    │   ├── GetForegroundAppTool.kt
    │   ├── GetNotificationsTool.kt
    │   └── WaitForNotificationTool.kt
    └── di/ToolsModule.kt ················ binds into ToolRegistry
```

agent:prompt

```
agent/prompt/
├── build.gradle.kts
└── src/main/java/com/yourname/agent/prompt/
    ├── SystemPromptBuilder.kt
    ├── ToolDescriptionBuilder.kt
    ├── DeviceContextInjector.kt
    └── resources/
        ├── system_base.md
        ├── system_myanmar.md
        └── few_shots.md
```

agent:observer

```
agent/observer/
├── build.gradle.kts
└── src/main/java/com/yourname/agent/observer/
    ├── ScreenObserver.kt ················ Flow<UiSnapshot>
    ├── EventBus.kt ······················ accessibility stream
    ├── ChangeDetector.kt
    ├── TriggerRouter.kt ················· "when X, do Y"
    ├── ObservationConfig.kt
    └── di/ObserverModule.kt
```

agent:planner

```
agent/planner/
├── build.gradle.kts
└── src/main/java/com/yourname/agent/planner/
    ├── TaskPlanner.kt ··················· LLM → List<Step>
    ├── PlanExecutor.kt ·················· orchestrate steps
    ├── StepExecutor.kt
    ├── TaskGraph.kt ····················· DAG
    ├── Step.kt
    ├── ReplanTrigger.kt ················· step fail → replan
    └── di/PlannerModule.kt
```

agent:memory

```
agent/memory/
├── build.gradle.kts
└── src/main/java/com/yourname/agent/memory/
    ├── WorkingMemory.kt ················· current app/screen
    ├── ScreenHistory.kt
    ├── ActionHistory.kt
    ├── ContextCompactor.kt ·············· compress for LLM
    ├── MemoryEntry.kt
    └── di/MemoryModule.kt
```

agent:safety

```
agent/safety/
├── build.gradle.kts
└── src/main/java/com/yourname/agent/safety/
    ├── KillSwitch.kt ···················· global stop flag
    ├── DangerousActionBlocker.kt ········ money/delete
    ├── RateLimiter.kt ··················· min interval
    ├── LoopDetector.kt ·················· same action 3x → stop
    ├── CostGuard.kt ····················· max cost/task
    ├── ConfirmationGate.kt
    ├── ActionPolicy.kt ·················· allow/deny per package
    ├── PolicyRule.kt
    └── di/SafetyModule.kt
```

agent:recovery

```
agent/recovery/
├── build.gradle.kts
└── src/main/java/com/yourname/agent/recovery/
    ├── RetryPolicy.kt ··················· exponential backoff
    ├── FallbackChain.kt ················· accessibility → shizuku → intent
    ├── ServiceWatchdog.kt ··············· restart dead services
    ├── TimeoutManager.kt
    ├── ErrorClassifier.kt ··············· transient vs fatal
    └── di/RecoveryModule.kt
```

---

⚙️ automation/ — Device Control (13 modules)

automation:accessibility

```
automation/accessibility/
├── build.gradle.kts
└── src/main/
    ├── AndroidManifest.xml
    ├── res/xml/accessibility_config.xml
    └── java/com/yourname/automation/accessibility/
        ├── AgentAccessibilityService.kt
        ├── AccessibilityController.kt ··· public API
        ├── AccessibilityEventBus.kt
        ├── ScreenNode.kt
        └── UiAction.kt
```

automation:shizuku

```
automation/shizuku/
├── build.gradle.kts
└── src/main/java/com/yourname/automation/shizuku/
    ├── ShizukuManager.kt
    ├── AdbShellExecutor.kt
    ├── ShizukuPermissionHelper.kt
    └── di/ShizukuModule.kt
```

automation:intent

```
automation/intent/
├── build.gradle.kts
└── src/main/java/com/yourname/automation/intent/
    ├── IntentDispatcher.kt
    ├── SmsIntentSender.kt
    ├── ShareIntentSender.kt
    ├── DialIntentSender.kt
    └── DeepLinkResolver.kt
```

automation:ui

```
automation/ui/
├── build.gradle.kts
└── src/main/java/com/yourname/automation/ui/
    ├── UiTreeDumper.kt ·················· screen → JSON for LLM
    ├── UiNode.kt
    ├── UiSnapshot.kt
    ├── UiSelector.kt ···················· text/id/bounds/index
    ├── UiWaiter.kt ······················ wait_until(selector)
    ├── UiChangeDetector.kt
    ├── UiTreeJsonSerializer.kt
    └── UiClipper.kt ····················· limit context size
```

automation:media-projection

```
automation/media-projection/
├── build.gradle.kts
└── src/main/
    ├── AndroidManifest.xml
    └── java/com/yourname/automation/media/
        ├── ScreenCaptureService.kt
        ├── MediaProjectionSession.kt
        ├── ScreenshotTaker.kt
        ├── ScreenRecorder.kt
        ├── PermissionRequester.kt
        └── ScreenCaptureConfig.kt
```

automation:ime

```
automation/ime/
├── build.gradle.kts
└── src/main/
    ├── AndroidManifest.xml
    ├── res/xml/method.xml
    └── java/com/yourname/automation/ime/
        ├── AgentInputMethodService.kt
        ├── ImeController.kt ············· commitText
        ├── ImeSwitcher.kt ··············· Shizuku
        └── ImeStateMonitor.kt
```

automation:overlay

```
automation/overlay/
├── build.gradle.kts
└── src/main/
    ├── AndroidManifest.xml
    └── java/com/yourname/automation/overlay/
        ├── OverlayService.kt ············ SYSTEM_ALERT_WINDOW
        ├── KillSwitchOverlay.kt ········· floating STOP
        ├── ProgressOverlay.kt ··········· "Thinking..."
        ├── OverlayPermissionHelper.kt
        └── OverlayWindowManager.kt
```

automation:notification

```
automation/notification/
├── build.gradle.kts
└── src/main/
    ├── AndroidManifest.xml
    └── java/com/yourname/automation/notification/
        ├── AgentNotificationListener.kt
        ├── NotificationCache.kt
        ├── NotificationParser.kt
        └── NotificationFilter.kt
```

automation:app-manager

```
automation/app-manager/
├── build.gradle.kts
└── src/main/java/com/yourname/automation/app/
    ├── AppLauncher.kt
    ├── AppInfoProvider.kt
    ├── AppForceStopper.kt ··············· Shizuku
    ├── AppClearData.kt ·················· Shizuku
    ├── PackageNameResolver.kt ··········· "TikTok" → package
    ├── FuzzyAppMatcher.kt
    └── di/AppManagerModule.kt
```

automation:device-state

```
automation/device-state/
├── build.gradle.kts
└── src/main/java/com/yourname/automation/state/
    ├── DeviceStateProvider.kt ··········· aggregate
    ├── ForegroundAppDetector.kt ········· UsageStatsManager
    ├── ScreenStateMonitor.kt
    ├── BatteryMonitor.kt
    ├── NetworkMonitor.kt
    ├── KeyguardController.kt
    ├── VolumeController.kt
    ├── DeviceStateSnapshot.kt
    └── di/DeviceStateModule.kt
```

automation:clipboard

```
automation/clipboard/
├── build.gradle.kts
└── src/main/java/com/yourname/automation/clipboard/
    ├── ClipboardController.kt
    └── ClipboardHistory.kt
```

automation:gesture

```
automation/gesture/
├── build.gradle.kts
└── src/main/java/com/yourname/automation/gesture/
    ├── AdvancedGestureController.kt
    ├── GesturePathBuilder.kt
    ├── PinchGesture.kt
    ├── DragGesture.kt
    └── MultiTapGesture.kt
```

automation:root

```
automation/root/
├── build.gradle.kts
└── src/main/java/com/yourname/automation/root/
    ├── RootChecker.kt
    ├── RootShell.kt
    ├── RootCapability.kt
    └── di/RootModule.kt
```

---

🛠️ skills/ — App-Specific Skills (13 modules)

skills:messaging

```
skills/messaging/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/messaging/
    ├── SendSmsTool.kt
    ├── ReadIncomingSmsTool.kt
    ├── SendTelegramTool.kt
    ├── SendWhatsAppTool.kt
    ├── SendMessengerTool.kt
    ├── SendViberTool.kt
    ├── telegram/TelegramFlow.kt ········ UI automation
    ├── whatsapp/WhatsAppFlow.kt
    ├── sms/SmsSender.kt
    └── di/MessagingSkillsModule.kt
```

skills:social

```
skills/social/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/social/
    ├── tiktok/
    │   ├── TikTokUploader.kt ··········· accessibility flow
    │   ├── TikTokFlow.kt
    │   ├── PostTikTokTool.kt
    │   └── TikTokSelectors.kt ·········· UI element IDs
    ├── youtube/
    │   ├── YouTubeApi.kt ··············· Data API v3
    │   ├── YouTubeUploader.kt
    │   ├── YouTubeOAuthManager.kt
    │   └── PostYouTubeTool.kt
    ├── facebook/
    │   ├── FacebookPoster.kt
    │   ├── FacebookFlow.kt
    │   └── PostFacebookTool.kt
    ├── instagram/
    │   ├── InstagramPoster.kt
    │   └── PostInstagramTool.kt
    ├── twitter/PostTwitterTool.kt
    └── di/SocialSkillsModule.kt
```

skills:media

```
skills/media/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/media/
    ├── FFmpegExecutor.kt
    ├── VideoEditor.kt
    ├── AudioMixer.kt
    ├── ThumbnailGenerator.kt
    ├── tools/
    │   ├── TrimVideoTool.kt
    │   ├── ConcatVideosTool.kt
    │   ├── AddMusicTool.kt
    │   ├── AddTextOverlayTool.kt
    │   ├── AddWatermarkTool.kt
    │   ├── ResizeVideoTool.kt
    │   ├── ExportVideoTool.kt
    │   ├── ExtractAudioTool.kt
    │   ├── RotateVideoTool.kt
    │   └── SpeedChangeTool.kt
    └── di/MediaSkillsModule.kt
```

skills:website

```
skills/website/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/website/
    ├── WebsiteGenerator.kt ············· LLM → HTML/CSS/JS
    ├── VercelDeployer.kt
    ├── NetlifyDeployer.kt
    ├── GitHubPagesDeployer.kt
    ├── TemplateEngine.kt
    ├── tools/
    │   ├── GenerateSiteTool.kt
    │   ├── DeploySiteTool.kt
    │   └── UpdateSiteTool.kt
    └── di/WebsiteSkillsModule.kt
```

skills:app-control

```
skills/app-control/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/appcontrol/
    ├── LaunchAppTool.kt
    ├── KillAppTool.kt
    ├── ListAppsTool.kt
    ├── ClearAppDataTool.kt
    ├── IsAppInstalledTool.kt
    └── di/AppControlSkillsModule.kt
```

skills:settings

```
skills/settings/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/settings/
    ├── ToggleWifiTool.kt
    ├── ToggleBluetoothTool.kt
    ├── SetBrightnessTool.kt
    ├── SetVolumeTool.kt
    ├── ToggleAirplaneModeTool.kt
    ├── ToggleFlashlightTool.kt
    ├── OpenSystemSettingsTool.kt
    └── di/SettingsSkillsModule.kt
```

skills:files

```
skills/files/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/files/
    ├── ListFilesTool.kt
    ├── ReadFileTool.kt
    ├── WriteFileTool.kt
    ├── DeleteFileTool.kt
    ├── CopyFileTool.kt
    ├── MoveFileTool.kt
    ├── SearchFilesTool.kt
    ├── FilePickerHelper.kt
    └── di/FilesSkillsModule.kt
```

skills:clipboard

```
skills/clipboard/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/clipboard/
    ├── GetClipboardTool.kt
    ├── SetClipboardTool.kt
    ├── PasteFromClipboardTool.kt
    └── di/ClipboardSkillsModule.kt
```

skills:contacts

```
skills/contacts/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/contacts/
    ├── SearchContactTool.kt
    ├── CallContactTool.kt
    ├── SendSmsToContactTool.kt
    ├── ContactsProvider.kt
    └── di/ContactsSkillsModule.kt
```

skills:calendar

```
skills/calendar/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/calendar/
    ├── CreateEventTool.kt
    ├── ListEventsTool.kt
    ├── UpdateEventTool.kt
    ├── DeleteEventTool.kt
    └── di/CalendarSkillsModule.kt
```

skills:location

```
skills/location/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/location/
    ├── GetCurrentLocationTool.kt
    ├── OpenInMapsTool.kt
    ├── GeocodeTool.kt
    └── di/LocationSkillsModule.kt
```

skills:camera

```
skills/camera/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/camera/
    ├── TakePhotoTool.kt
    ├── RecordVideoTool.kt
    ├── SwitchCameraTool.kt
    └── di/CameraSkillsModule.kt
```

skills:alarm

```
skills/alarm/
├── build.gradle.kts
└── src/main/java/com/yourname/skills/alarm/
    ├── SetAlarmTool.kt
    ├── SetTimerTool.kt
    ├── ListAlarmsTool.kt
    ├── CancelAlarmTool.kt
    └── di/AlarmSkillsModule.kt
```

---

🎨 feature/ — UI Screens (7 modules)

feature:chat

```
feature/chat/
├── build.gradle.kts
└── src/main/java/com/yourname/feature/chat/
    ├── ChatScreen.kt
    ├── ChatViewModel.kt
    ├── ChatUiState.kt
    ├── ChatIntent.kt
    ├── components/
    │   ├── MessageBubble.kt
    │   ├── UserMessageBubble.kt
    │   ├── AssistantMessageBubble.kt
    │   ├── ToolCallCard.kt
    │   ├── ThinkingIndicator.kt
    │   ├── ConfirmationDialog.kt
    │   ├── InputBar.kt
    │   ├── ProviderChip.kt
    │   ├── NoProviderBanner.kt
    │   └── VoiceInputButton.kt
    ├── preview/ChatPreview.kt
    └── navigation/ChatNavigation.kt
```

feature:tasks

```
feature/tasks/
├── build.gradle.kts
└── src/main/java/com/yourname/feature/tasks/
    ├── TaskListScreen.kt
    ├── TaskListViewModel.kt
    ├── TaskDetailScreen.kt
    ├── TaskDetailViewModel.kt
    ├── TaskUiState.kt
    └── components/
        ├── TaskCard.kt
        ├── TaskStatusBadge.kt
        ├── StepTimeline.kt
        └── CostBadge.kt
```

feature:settings

```
feature/settings/
├── build.gradle.kts
└── src/main/java/com/yourname/feature/settings/
    ├── SettingsScreen.kt
    ├── SettingsViewModel.kt
    ├── SettingsUiState.kt
    └── sections/
        ├── AiProviderSection.kt ········ → feature:providers
        ├── AutomationSection.kt
        ├── PermissionsSection.kt
        ├── SafetySection.kt
        ├── AboutSection.kt
        └── DeveloperSection.kt ········· → feature:debug
```

feature:providers

```
feature/providers/
├── build.gradle.kts
└── src/main/java/com/yourname/feature/providers/
    ├── ProviderListScreen.kt
    ├── ProviderListViewModel.kt
    ├── ProviderListUiState.kt
    ├── ProviderEditScreen.kt ··········· FLAG_SECURE
    ├── ProviderEditViewModel.kt
    ├── ProviderEditUiState.kt
    ├── ProviderTypeSelector.kt
    ├── components/
    │   ├── ProviderCard.kt
    │   ├── TokenField.kt ··············· masked input
    │   ├── BaseUrlField.kt ············· custom type only
    │   ├── ModelPickerSheet.kt
    │   ├── TestConnectionButton.kt
    │   ├── TestResultBanner.kt
    │   └── DeleteConfirmDialog.kt
    └── navigation/ProviderNavigation.kt
```

feature:onboarding

```
feature/onboarding/
├── build.gradle.kts
└── src/main/java/com/yourname/feature/onboarding/
    ├── OnboardingScreen.kt
    ├── OnboardingViewModel.kt
    ├── OnboardingState.kt
    ├── PermissionChecker.kt
    └── pages/
        ├── WelcomePage.kt
        ├── AccessibilitySetupPage.kt
        ├── ShizukuSetupPage.kt
        ├── OverlaySetupPage.kt
        ├── NotificationAccessPage.kt
        ├── MediaProjectionSetupPage.kt
        ├── AddProviderPage.kt ·········· → feature:providers
        └── CompletePage.kt
```

feature:automation-console

```
feature/automation-console/
├── build.gradle.kts
└── src/main/java/com/yourname/feature/automation/
    ├── AutomationConsoleScreen.kt
    ├── AutomationConsoleViewModel.kt
    ├── AutomationConsoleUiState.kt
    └── components/
        ├── LiveLogViewer.kt
        ├── KillSwitchButton.kt ········· big red STOP
        ├── PauseResumeControl.kt
        ├── StepInspector.kt
        ├── ScreenPreviewCard.kt
        └── CurrentActionBadge.kt
```

feature:debug

```
feature/debug/
├── build.gradle.kts
└── src/main/java/com/yourname/feature/debug/
    ├── DebugHomeScreen.kt
    ├── UiTreeViewerScreen.kt ··········· screen hierarchy
    ├── ToolTesterScreen.kt ············· manual tool run
    ├── PromptViewerScreen.kt ··········· sent prompt
    ├── TokenCounterScreen.kt ··········· context usage
    ├── PermissionDashboardScreen.kt
    ├── LogViewerScreen.kt
    └── DebugViewModel.kt
```

---

🔗 Complete Dependency Matrix

Module Depends on
app all feature, agent, automation, skills, data, domain, core
feature:* domain:*, core:ui, core:common
feature:providers + data:provider (for health check types)
agent:core domain:model, core:common
agent:tools agent:core, automation:*, domain:model
agent:prompt domain:model, agent:core
agent:observer automation:ui, automation:accessibility
agent:planner data:llm, agent:core, domain:model
agent:memory domain:model, core:common
agent:safety domain:model, core:common
agent:recovery automation:*, core:device-capability
skills:* agent:core, automation:*, domain:model
automation:* core:common, domain:model (automation ချင်း မမှီပါ)
data:provider core:database, core:crypto, domain:*, core:network
data:llm core:network, data:provider, domain:*
data:repository core:database, core:datastore, domain:*
domain:* domain:model (ပဲ)
core:* core:common (ပဲ)

စည်းမျဉ်း: အောက်သို့သာ စီးတယ် — circular dependency မရှိ။

---

🔐 Security Boundaries

```
┌─────────────────────────────────────────────────────┐
│  🔓 PUBLIC (Room / DataStore / UI)                  │
│     - Provider metadata (name, type, baseUrl)       │
│     - Conversation history                          │
│     - Task logs                                     │
│     - Settings                                      │
└─────────────────────────────────────────────────────┘
           │
           ▼ (one-way: read token via repository)
┌─────────────────────────────────────────────────────┐
│  🔐 SECRET (Android Keystore AES-GCM)               │
│     - Provider API tokens                           │
│     - OAuth refresh tokens                          │
└─────────────────────────────────────────────────────┘
           │
           ▼
┌─────────────────────────────────────────────────────┐
│  🌐 NETWORK (HTTP only to provider baseUrl)         │
│     - Bearer token in header (in-memory only)       │
│     - Logging interceptor masks tokens              │
└─────────────────────────────────────────────────────┘
```

Rules:

· ✅ Token ကို Keystore မှတဆင့်သာ ဖတ်
· ❌ Room entity ထဲ token field ဘယ်တော့မှ မထည့်
· ❌ SharedPreferences ထဲ plaintext ဘယ်တော့မှ မထည့်
· ✅ ProviderEditScreen → FLAG_SECURE
· ✅ allowBackup="false"
· ✅ Log မှာ token mask (sk-…abc)

---

📋 Permission Matrix

Permission ဘယ် module က လို Flow
INTERNET core:network Auto
ACCESSIBILITY automation:accessibility Onboarding → Settings
SYSTEM_ALERT_WINDOW automation:overlay Onboarding → Settings
NOTIFICATION_LISTENER automation:notification Onboarding → Settings
USAGE_ACCESS automation:device-state Onboarding → Settings
MEDIA_PROJECTION automation:media-projection Runtime → dialog
SEND_SMS skills:messaging Runtime → dialog
READ_SMS skills:messaging Runtime → dialog
READ_CONTACTS skills:contacts Runtime → dialog
READ_CALENDAR skills:calendar Runtime → dialog
CAMERA skills:camera Runtime → dialog
RECORD_AUDIO skills:camera Runtime → dialog
ACCESS_FINE_LOCATION skills:location Runtime → dialog
READ/WRITE_MEDIA skills:media Runtime → dialog
BIND_IME automation:ime Onboarding → Settings
SHIZUKU automation:shizuku Onboarding → Shizuku app
ROOT automation:root Runtime detect (optional)

---

🏃 Implementation Phases — အပြည့်အစုံ

Phase Duration Modules Milestone
0 2 days core:common, domain:model, settings.gradle.kts, libs.versions.toml Project compiles
1 3 days core:crypto, core:database, core:datastore Provider DB works
2 4 days data:provider, core:network, domain:usecase:provider Add provider via code
3 5 days data:llm, agent:core, agent:prompt LLM responds (mock tool)
4 3 days core:ui, feature:chat, feature:providers Chat UI working
5 4 days core:permissions, core:device-capability, feature:onboarding Full setup flow
6 5 days automation:accessibility, automation:ui, automation:device-state Screen read + click
7 3 days agent:tools (device), agent:safety Safe real actions
8 3 days automation:overlay, agent:recovery, feature:automation-console Kill switch + watch
9 4 days automation:media-projection, automation:notification Vision feedback
10 4 days agent:planner, agent:memory, agent:observer Multi-step tasks
11 3 days skills:messaging, automation:ime, automation:app-manager "Telegram hi" demo
12 5 days skills:media, skills:social TikTok/YouTube
13 7 days Remaining skills Full coverage
14 3 days feature:debug, polish, docs Release v0.1

စုစုပေါင်း: ~58 working days (~12 ပတ်, solo dev)

---

✅ Definition of Done — တစ်ခုချင်း Module

Module တစ်ခု ပြီးမြောက်ဖို့ အောက်ပါ အားလုံး ရှိရမယ်:

☐ build.gradle.kts — correct dependencies
☐ Public API (interface / class) documented with KDoc
☐ di/*Module.kt — Hilt bindings
☐ Unit tests — ≥ 70% coverage of core logic
☐ No hardcoded strings (strings.xml ထဲ)
☐ No hardcoded API endpoints (constants ထဲ)
☐ No System.out.println (Timber သုံး)
☐ No suspend function without dispatcher context
☐ If UI: Compose previews
☐ If database: migration tested
☐ If permission: checker + requester pair
☐ If tool: Tool interface + registry registration

---

Build Android Application with Kotlin ၏ နောက်ဆုံးထွက် SDK ဗားရှင်းမှာ 2.5.0 ဖြစ်ပါသည်။
smooth android application system , really working Agent Application . upload project to github and public releases applications 
---

## Implementation status — feature/advanced-human-screen-control

### Implemented in this branch

- Accessibility state split: enabled, connected, operational.
- Direct service execution without a main-thread round trip; gesture callbacks for tap, swipe, and long-press.
- App launch verification against the current foreground package.
- Dynamic launchable-app registry from PackageManager.
- Task outcomes: success, failed, needs_user, cancelled.
- `open_app` / `open_url` work without accessibility; taps, typing, and swipes require it.
- Unit tests and instrumentation smoke tests added; CI workflow builds signed APK and AAB from secrets.

### Not implemented yet (no fake claims)

- Phase 3 screenshot computer vision (button/icon detection).
- Optional Shizuku, Agent IME, notification listener, and usage access.
- On-device instrumentation execution for Xiaomi, Samsung, and stock profiles (no device in the build sandbox).

See `TEST_REPORT.md` for actual results and `README.md` for permissions.

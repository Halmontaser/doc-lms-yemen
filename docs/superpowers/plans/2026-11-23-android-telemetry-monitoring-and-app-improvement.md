# Android Telemetry Monitoring & App Improvement Plan

## Goal Description
Build an end-to-end, privacy-compliant, offline-resilient **Telemetry & Application Monitoring System** tailored for the LMS Yemen Android Expo application and web layer, ensuring compliance with **Google Play Android Vitals** (User-Perceived Crash Rate < 1.09%, ANR Rate < 0.47%), real-time visibility into fragile Yemen network conditions, WebView crash recovery, and automated offline sync reliability.

```mermaid
flowchart TD
    subgraph Android["Android Expo Shell (lms-yemen-expo)"]
        A[React Native App.tsx] -->|Global Error Handler| NT[nativeTelemetry.ts]
        A -->|onRenderProcessGone / onError| NT
        A -->|Cold Start & Lifecycle| NT
        A -->|NetInfo RTT / 2G-3G-4G| NT
        A -->|Sync Queue Stats| NT
        NT -->|Offline Buffer (AsyncStorage)| TB[(Telemetry Local Queue)]
        TB -->|Flush on Reconnect| ST[First-Party Sentry Tunnel]
        A -->|Triple-Tap Header / Diagnostics| DS[NativeDiagnosticsSheet]
    end

    subgraph WebViewContainer["Embedded React App (src/)"]
        EB[ErrorBoundary.tsx] -->|React Component Crash| SentryReact[Sentry React SDK]
        EB -->|postMessage: WEB_ERROR| A
        WV[Web Vitals LCP/FID/CLS] --> SentryReact
    end

    subgraph Backend["LMS Yemen Backend (api/)"]
        ST -->|Validation & Anti-SSRF| STunnel[api/_lib/sentry_tunnel_router.ts]
        STunnel -->|PII Scrubbed Envelopes| SentryUpstream[Sentry Ingest]
        A -->|Flush Offline Actions| SyncAPI["/api/v1/sync/offline_event (NEW)"]
        SyncAPI --> Supabase[(Supabase DB)]
        DynConfig["/api/v1/config/telemetry_settings (NEW)"] -->|Remote Flags| NT
    end
```

---

## User Review Required

> [!IMPORTANT]
> **Zero Google Advertising ID & MoE Privacy Policy Strict Invariant**:
> Telemetry collection must never re-introduce `AD_ID` permissions or collect personal identifiable information (PII) like student real names, phone numbers, or exact IP addresses. All student logs will use pseudonymous app instance IDs (`uuidv4` stored in local `AsyncStorage`).

> [!IMPORTANT]
> **Offline Buffer Constraint for Low-End Devices**:
> To avoid eating storage on 16GB/32GB Android devices in Yemen, the offline telemetry queue in `AsyncStorage` will be hard-capped at **100 events** (FIFO rotation) with compressed JSON payloads and batched transmissions (maximum 10 events per batch).

---

## Key Diagnostic Findings & Gaps Identified

1. **Android Layer Has Zero Native Crash & Telemetry Logging**:
   - `lms-yemen-expo` currently has no Sentry or telemetry reporter. Unhandled JavaScript exceptions in React Native or native thread errors fail silently without leaving operational traces.
2. **Missing WebView Renderer Crash Handler (`onRenderProcessGone`)**:
   - On budget Android devices in Yemen with 2GB–3GB RAM, the Android OS kills background WebView render processes under memory pressure. Without `onRenderProcessGone`, the app displays a frozen blank white screen.
3. **Missing Backend Route for Offline Action Sync**:
   - `nativeSyncQueue.ts` attempts to POST offline quiz submissions, lesson progress, and points awards to `${apiBaseUrl}/api/v1/sync/offline_event`, but the backend route does not exist (causing HTTP 404 drops).
4. **Web `ErrorBoundary.tsx` Disconnected from Sentry**:
   - `src/components/ErrorBoundary.tsx` catches runtime React rendering errors but only calls `console.error` instead of forwarding them to Sentry or the native wrapper.
5. **Cold Start Latency & Connectivity Measurement Missing**:
   - Google Play Vitals penalizes slow startup (> 5s). There is currently no telemetry measuring cold start duration or discriminating between true internet access vs captive/zero-balance local cell towers.

---

## Open Questions

> [!NOTE]
> 1. **Telemetry Sampling Rate**: We propose a default 20% sample rate for normal performance traces in production, and 100% capture for errors/crashes. Does this balance bandwidth conservation and diagnostic visibility well for you?
> 2. **Diagnostics Access**: Should the in-app Developer Diagnostics overlay be triggered by a 3-tap gesture on the `NativeHeader` logo, or through a dedicated button in the Offline Storage Manager sheet?

---

## Proposed Changes

### Phase 1: Native Telemetry & Crash Reporting Service (`lms-yemen-expo`)

#### [NEW] [lms-yemen-expo/services/nativeTelemetry.ts](file:///E:/Books/lms_yemen/lms-yemen-expo/services/nativeTelemetry.ts)
- Comprehensive offline-first telemetry engine:
  - Global uncaught exception handler (`ErrorUtils.setGlobalHandler`).
  - Unhandled promise rejection tracker.
  - Lifecycle tracking (`app_launch`, `cold_start_ms`, `app_background`, `app_foreground`).
  - Network state & ping latency probe (`measureLatencyMs`).
  - Local buffer with FIFO eviction (max 100 events) in `AsyncStorage`.
  - Batch flusher to `/api/sentry-tunnel` and `/api/v1/telemetry/report` upon reconnect.
  - Strict PII scrubber (strips student identity, emails, auth bearer tokens).

```typescript
export interface TelemetryEvent {
  id: string;
  type: 'crash' | 'error' | 'performance' | 'webview' | 'sync' | 'network';
  name: string;
  timestamp: number;
  level: 'info' | 'warning' | 'error' | 'fatal';
  payload: Record<string, any>;
  networkState?: {
    isConnected: boolean;
    type?: string;
    isInternetReachable?: boolean;
    latencyMs?: number;
  };
  appVersion: string;
  os: 'android' | 'ios' | 'web';
  osVersion: string | number;
}
```

#### [NEW] [lms-yemen-expo/components/NativeDiagnosticsSheet.tsx](file:///E:/Books/lms_yemen/lms-yemen-expo/components/NativeDiagnosticsSheet.tsx)
- Live in-app health inspector:
  - Display App Version, Target SDK 36, Device Model, Android OS Version.
  - Live ping test to LMS server with round-trip latency in ms.
  - Buffered telemetry count & last flush status.
  - Offline sync queue pending count & flush trigger.
  - Downloaded units storage consumption & cache reset.
  - "Send Diagnostic Report Now" one-click button.

---

### Phase 2: Android WebView Crash Guard & Lifecycle Integration

#### [MODIFY] [lms-yemen-expo/App.tsx](file:///E:/Books/lms_yemen/lms-yemen-expo/App.tsx)
- Integrate `nativeTelemetry`:
  - Record cold start latency (`Date.now() - appInitStartTime`).
  - Add `onRenderProcessGone`:
    ```tsx
    onRenderProcessGone={(syntheticEvent) => {
      const { didCrash } = syntheticEvent.nativeEvent;
      nativeTelemetry.captureEvent({
        type: 'webview',
        name: 'renderer_process_gone',
        level: 'fatal',
        payload: { didCrash, recovering: true }
      });
      // Graceful reload without native crash
      webViewRef.current?.reload();
    }}
    ```
  - Enhance `onError` and `onHttpError` to log telemetry with failed URL, HTTP status code, and network condition.
  - Listen for Web-to-Native bridge message `WEB_ERROR` and record it.
  - Bind triple-tap on NativeHeader to open `NativeDiagnosticsSheet`.

#### [MODIFY] [lms-yemen-expo/components/NativeHeader.tsx](file:///E:/Books/lms_yemen/lms-yemen-expo/components/NativeHeader.tsx)
- Add triple-tap handler or long-press on status pill to trigger `onOpenDiagnostics`.
- Add network latency warning indicator if round-trip latency exceeds 2,500ms (common on degraded 3G).

---

### Phase 3: Web Error Boundary & Telemetry Bridge (`src/`)

#### [MODIFY] [src/components/ErrorBoundary.tsx](file:///E:/Books/lms_yemen/src/components/ErrorBoundary.tsx)
- Connect `componentDidCatch` to `captureSentryException`.
- Send error envelope to React Native WebView bridge:
  ```tsx
  if (typeof window !== 'undefined' && (window as any).ReactNativeWebView) {
    (window as any).ReactNativeWebView.postMessage(JSON.stringify({
      type: 'WEB_ERROR',
      payload: {
        message: error.message,
        stack: error.stack,
        componentStack: errorInfo.componentStack
      }
    }));
  }
  ```
- Provide Arabic localized recovery button: "إعادة تحميل الصفحة" with cached state preservation.

#### [MODIFY] [src/lib/sentry.ts](file:///E:/Books/lms_yemen/src/lib/sentry.ts)
- Add web vitals reporting (LCP, FID, CLS, TTFB).
- Enhance offline fallback: if Sentry tunnel is unreachable or app is on `file:///android_asset/web/`, route captured errors through the React Native bridge.

---

### Phase 4: Backend Ingestion & Offline Sync Endpoints (`api/`)

#### [NEW] [api/_lib/offline_sync_router.ts](file:///E:/Books/lms_yemen/api/_lib/offline_sync_router.ts)
- Implement `/api/v1/sync/offline_event`:
  - Validates `X-Idempotency-Key` to avoid double points or duplicate quiz submissions.
  - Handles actions:
    - `QUIZ_SUBMISSION`: Inserts quiz attempt and score.
    - `LESSON_PROGRESS`: Upserts student progress percentage.
    - `UNIT_COMPLETION`: Records badge / certificate eligibility.
    - `POINTS_AWARD`: Updates student gamification wallet.
  - Returns HTTP 200 on success, or HTTP 409 if idempotency key was previously processed.

#### [NEW] [api/_lib/telemetry_router.ts](file:///E:/Books/lms_yemen/api/_lib/telemetry_router.ts)
- Implement `/api/v1/telemetry/report`:
  - Ingests native batch telemetry events.
  - Scrubs PII and forwards critical crashes directly to Sentry envelope pipeline.
  - Records aggregated Android Vitals in Supabase table `app_telemetry_vitals` for operational dashboards.
- Implement `/api/v1/config/telemetry_settings`:
  - Remote control for sampling rates, ping check URLs, and logging thresholds without requiring Google Play app updates.

#### [MODIFY] [api/index.ts](file:///E:/Books/lms_yemen/api/index.ts)
- Register `offline_sync_router` and `telemetry_router`.

---

## Verification Plan

### Automated Tests
1. **Sentry & Telemetry Suite**:
   ```powershell
   npx tsx --test tests/sentry-integration.test.ts
   ```
2. **New Android Telemetry & Offline Sync Suite**:
   - Write [tests/android-telemetry-and-offline-sync.test.ts](file:///E:/Books/lms_yemen/tests/android-telemetry-and-offline-sync.test.ts):
     - Test idempotency in `/api/v1/sync/offline_event`.
     - Test FIFO eviction in `nativeTelemetry` when buffer reaches 100 items.
     - Test PII elimination (passwords, tokens, emails).
     - Test `onRenderProcessGone` handler simulation.
     - Test remote config retrieval from `/api/v1/config/telemetry_settings`.
   - Command:
     ```powershell
     npx tsx --test tests/android-telemetry-and-offline-sync.test.ts
     ```
3. **TypeScript Compilation & Pre-Launch Gates**:
   ```powershell
   cd lms-yemen-expo && npm run check
   cd .. && npm run test:google-play
   ```

### Manual Verification
1. Launch `lms-yemen-expo` on Android emulator/device or run in development.
2. Trigger the Diagnostics overlay (triple-tap on header). Verify ping latency, memory/storage usage, and telemetry queue status.
3. Simulate offline mode (airplane mode), take a quiz, verify event enters `AsyncStorage` queue.
4. Turn off airplane mode, verify queue flushes automatically to `/api/v1/sync/offline_event` with HTTP 200 OK.
5. In Sentry dashboard, verify events arrive with zero student PII and appropriate tags (`os: android`, `targetSdk: 36`).

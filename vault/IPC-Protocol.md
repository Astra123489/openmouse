---
title: Driver-to-UI IPC Protocol
tags: [ipc, protocol, architecture]
---

# IPC protocol (`\\.\pipe\hy4flash`)

Line-delimited JSON over a Windows named pipe. The driver is the server and stays alive regardless of whether any UI is connected. The Tauri/Nori config UI is a short-lived subscriber.

## Rules

1. One JSON object per line (`\n` terminated), UTF-8.
2. `protocol_version = 1`; mismatched versions return `error` with code `protocol_mismatch`.
3. Every state change from the driver (`DevicesChanged`, `HookHealth`) is broadcast to all connected subscribers.
4. The UI never polls HID devices and never calls `SetForegroundWindow`; it only sends commands.
5. Heartbeat: `Ping` → `Pong` every 5 s from the UI; the driver drops silent subscribers after 15 s.

## Client → Server

| Message | Fields | Meaning |
| --- | --- | --- |
| `hello` | `protocol_version` | Handshake; server replies `hello` with driver and registry versions |
| `get_state` | – | Request full snapshot: detected devices, active profile, hook health |
| `select_profile` | `device_id`, `profile_id` | Switch active profile for a detected device |
| `set_suspended` | `suspended: bool` | Suspend hooks and release held keys (panic/latch) |
| `get_config` | – | Fetch full persisted configuration as JSON |
| `set_profile_locked` | `locked: bool` | Lock active profile against foreground auto-switch |
| `update_config` | `config` | Validate, persist and sync configuration to the engine |
| `device_command` | `device_id`, `command`, `value` | Execute a hardware command (safe `codec_pending` when unverified) |
| `simulate_hook_loss` | – | **Test-only**; rejected unless `HY4FLASH_TEST_HOOK_LOSS=1` was set at driver startup. Posts `WM_QUIT` to the hook thread to verify watchdog recovery |
| `ping` | – | Liveness check |

## Server → Client

| Message | Fields | Meaning |
| --- | --- | --- |
| `hello` | `protocol_version`, `driver_version`, `registry_version` | Handshake reply |
| `state` | `devices`, `active_profile_id`, `health` | Full snapshot |
| `devices_changed` | `devices` | Hotplug arrival/removal or capability change |
| `hook_health` | `health` | Periodic telemetry (1 s) and watchdog events |
| `config` | `config` | Configuration snapshot |
| `device_result` | `device_id`, `command`, `data` | Result of a `device_command` |
| `pong` | – | Heartbeat reply |
| `error` | `code`, `message` | Structured failure |

Types are defined in `driver/src/ipc.rs` and `driver/src/lib.rs`; `HookHealth` thresholds live in `driver/src/health.rs`.

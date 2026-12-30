---
title: HY 4.1 Flash - Obsidian Vault
tags: [vault, index]
---

# HY 4.1 Flash vault

Open this folder (`vault/`) as an Obsidian vault to track the entire rebuild.

## Start here

- [[progress]] — **auto-generated live progress bar**, current phase/step, done and not-done lists.
- [[activity]] — append-only edit log refreshed after every change.
- [[plan]] — machine-readable `plan.json`, the single source of truth for progress.

## Core documents

- [[Architecture-Decision]] — why Rust native driver + on-demand React/Nori UI.
- [[Stability-Contract]] — zero-focus-loss and low-RAM rules.
- [[Auto-Detection-Spec]] — how mouse detection and hotplug work.
- [[Feature-Inventory]] — keep / remove / add vs UniHub 0.10.0 and OpenMouse.
- [[Nori-UI-Gap-Analysis]] — 25 missing components to add to `Astra123489/nori-ui`.

## Templates

`templates/Step-Note.md` — use for hardware verification reports and per-phase notes.

## Auto-refresher

`tools/watch-progress.mjs` watches the checkout and regenerates `vault/progress.md` on every file edit (250 ms debounce). `tools/refresh-progress.mjs` can be called directly by a hook or manually:

```bash
node tools/refresh-progress.mjs "edited src/foo.rs"
node tools/watch-progress.mjs   # continuous watcher
```

To update the progress bar when a step is completed, edit `vault/plan.json` and set `"status": "done"` on that step. The watcher picks it up immediately.

## Branch policy

`HY-4.1-Flash` in `Astra123489/openmouse` (fork of `OpenMouse-Project/openmouse`). **Do not merge into `main` until Phase 6 sign-off.**

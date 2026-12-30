---
title: UI Layout Reference (UniHub)
tags: [ui, design, nori-ui]
---

# UI layout reference — keep the old UniHub layout

The user preferred the previous UniHub installer's layout because it was **simpler, easier to understand, and easier to find things**. HY 4.1 Flash uses the same layout and visual language, rendered with Nori UI v0.4.0 components and styled through UniHub's design tokens.

## Structure

| Area | UniHub reference | HY 4.1 Flash |
| --- | --- | --- |
| Top bar (64 px) | Brand diamond + `Devices / Profiles / Scripts` + `Desktop: Default · AUTO` pill + settings gear | Same: cyan diamond + `HY 4.1 FLASH` + `Devices / Profiles / Scripts` + `ProfileSwitcher` pill (`AUTO`/`LOCK`) + settings gear |
| Window chrome | Frameless, custom `− □ ×` top-right | Same (`decorations: false`, 1440×900, dark theme) |
| Devices home | Centered 360×492 device card(s), click to open | Same exact card dimensions, position, glow, USB badge and footer; neutral placeholder replaces the removed mouse illustration |
| Device page | **Top bar hidden**; back + uppercase device name, `AUTO` profile switcher, 76 px icon rail, 310 px feature panel, main stage | Same: TopNav hidden on device drill-down; back + `G502 HERO`, profile switcher, rail (Sensitivity, Assignments, Lighting, Macro Wheel, Device Settings) |
| Feature panel | Panel title + lock icon + `COMMANDS / KEYS / ACTIONS` tabs + description + list + bottom `TEST INPUT` box | Same structure: title + lock toggle + tabs + description + section rows + `TEST INPUT` box |
| Settings & Diagnostics | Settings modal from gear icon | Same: Nori `Modal` with Settings / Diagnostics tabs |
| Quick navigation | — | Ctrl+K `CommandPalette` (hidden until invoked, no visual clutter) |

## Visual tokens

UniHub palette mapped onto Nori CSS variables in `src/styles.css`:
- Background `#08090a`, surface `#17181b`, feature panel `#202125`, raised `#2a2b2f`
- Accent `#00b8fc` (cyan), danger `#ff4f5e`, gold `#ffd54a`
- Font `"Inter", "Segoe UI", system-ui, sans-serif` (overrides Nori's Nunito for this app)

## Explicitly not restored

- Drag-and-drop button customization
- Selectable mouse illustration variants / appearance modal
- Resident WebView2, bundled Python runtime, PostHog telemetry
- 8-item flat left sidebar with technical labels ("DPI & buttons", "Radial wheel", "Diagnostics", etc.)

## Verification

Headless Chrome screenshots at 1440×900 of the **old UniHub `dist/`** and **new HY 4.1 Flash `dist/`** were captured side by side and compared for both the home and device drill-down views. Matching items: brand diamond, 3-item top nav, `AUTO` profile pill, `− □ ×` controls, 360×492 centered card, hidden top nav on device page, 31 px uppercase device title, 76 px rail, 310 px feature panel with lock/tabs/`TEST INPUT`, and the dark `#08090a` / `#202125` / cyan `#00b8fc` palette. Only the main stage differs intentionally (button map grid instead of the removed mouse illustration and drag-and-drop targets).

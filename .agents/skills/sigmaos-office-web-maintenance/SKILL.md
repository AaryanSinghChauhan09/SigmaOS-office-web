---
name: sigmaos-office-web-maintenance
description: "Maintain SigmaOS-office-web (system): Offline-first web office suite (Docs, Sheets, Slides, Kanban, CRM, Invoices, Notes) with embedded Rust HTTP server, PWA bundler, and snapshot recovery."
---

# SigmaOS-office-web Maintenance & Parity Skill

Use this skill whenever modifying `SigmaOS-office-web` code, manifests, tests, or documentation.

## 1. Current Component Status (Observed)

- **Component:** `SigmaOS-office-web` · **Version:** `0.1.0` · **Category:** `system` · **Maturity:** `Implemented`
- **Primary Language:** `Rust` · **Source Files:** 5 (580 non-empty LOC) · **Dedicated Test Files:** 1
- **Rust Safety Guard (`#![forbid(unsafe_code)]`):** Yes
- **Provides:** `offline-office-web`, `asset-bundler`, `pwa-office-suite`
- **Depends On:** None declared
- **Test Evidence:** cargo test (7 AAA integration tests), clippy -D warnings, fmt --check, node --check
- **Next Milestone:** IndexedDB large-attachment storage

## 2. Source of Truth

- `COMPONENT.toml`: component contract (`provides`, `depends_on`), version, and maturity.
- `STATUS.md` & `wiki/`: current working status, connections, and dated roadmap.
- `tools-sigmaos.sh`: fleet interconnect hook.
- Key source files: `src/bundler.rs`, `src/lib.rs`, `src/main.rs`, `src/recovery.rs`, `src/server.rs`

## 3. Domain Rules & Open-Source OS Parity (Offline-First Web Suite (Office, BI, Craft, Data, Apps))

- **Competitor Parity Benchmarks (Internal Reference Only):** Offline-first PWAs (LibreOffice/OnlyOffice/Diagrams/Grafana/DuckDB/Blender/Wine/Bottles parity).
- **SigmaOS Core Mandates:**
  - **No Demo & No Stub:** ship real, tested code; never leave `todo!()` or dummy outputs.
  - **SigmaOS Identity Only:** never leak upstream/external project names into shipped code, comments, or UI. Maintain `GPL-3.0-or-later`.
  - **SOLID, GRASP & Systems Discipline:** Single Responsibility, Interface Segregation, Separation of Mechanism & Policy, Fail-Fast, Secure Defaults, DRY/KISS/YAGNI.
  - **Git & Security Hygiene:** single `main` branch (feature branches only for isolated tests, merged after passing), zero hardcoded secrets, no stale tags/releases.
- **Domain-Specific Rules:**
  - 100% offline-first and zero-CDN: embed all HTML/CSS/JS/SVG/WASM assets locally; never fetch external CDNs or fonts.
  - Include `manifest.webmanifest`, cache-first `sw.js`, debounced local persistence, and JSON backup/restore.
  - Never use unsafe `innerHTML` with untrusted input; enforce `X-Content-Type-Options: nosniff` and strict CSP.
  - Provide unified Command Palette (`Ctrl+K`), Light/Dark theme, and print-to-PDF stylesheets.

## 4. Known Gaps & Competitor Parity Checklist

- [ ] Verify offline asset bundling and zero external URL references in shipped UI.
- [ ] Add automated tests for state persistence, export/import, and server/API validation.

## 5. Mandatory Verification Gate

Run these checks before committing or marking any change done (never report a check as passing unless run on the final tree):

```sh
cargo fmt --all -- --check
cargo clippy --all-targets --all-features -- -D warnings
cargo build
cargo test
```

When `[contract]` (`provides` or `depends_on`) changes, also run `make verify` in `SigmaOS`.

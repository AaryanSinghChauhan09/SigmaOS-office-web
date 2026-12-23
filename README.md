# SigmaOS-office-web

Offline-first, zero-CDN web-based office & productivity suite for SigmaOS, combining inspiration from Google Workspace, Microsoft 365, Odoo, and Salesforce into a self-contained Rust server + Progressive Web App (PWA).

- **Category:** Office
- **Engine:** office
- **Language:** Rust + Vanilla ES6 PWA

## Features

- **12 Integrated Offline Apps:** Drive (file launcher & templates), Docs (rich editor, Craft-style callout cards, outline, word/read-time stats, `.md`/`.html`/PDF export), Sheets (formula engine with `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, CSV import/export), Slides (layouts, speaker notes, full-screen presenter, HTML export), Tasks/Kanban, CRM Pipeline, Invoices (line items, tax, print/PDF), Quick Notes, **Design Studio** (vector SVG shapes, freehand pen, text, layers, `.svg` export), **PDF & E-Sign Studio** (canvas/typed signature pad, role/date stamping, form fields, `.html`/PDF export), **Math Studio** (LibreOffice/OpenOffice Math-inspired symbol palette, live equation preview, `.svg` export), and **Base & Forms Studio** (LibreOffice Base / OnlyOffice Forms-inspired schema builder, record entry, `.csv`/`.json` export).
- **Global Command Palette (`Ctrl+K`)** & Light/Dark theme.
- **Offline-First PWA:** Service Worker (`sw.js`), Web App Manifest, debounced `localStorage` autosave, snapshot crash recovery, and full `.json` workspace backup/restore.
- **Zero-Dependency Rust Server & CLI:** Embeds all static assets in the binary (`#![forbid(unsafe_code)]`).

## Build & Test

```sh
cargo fmt --all -- --check
cargo clippy --all-targets --all-features -- -D warnings
cargo build
cargo test
```

## CLI Usage

```sh
cargo run -- serve --host 127.0.0.1 --port 8080
cargo run -- export ./dist
cargo run -- manifest
cargo run -- verify
```

Part of the SigmaOS multi-repository component ecosystem.

## What's next

- Declared next milestone: IndexedDB large-attachment storage
- Harden edge cases, extend differential tests against the reference behavior, and wire the component into the ISO image / dependent suites.
- Agent entry points: `AGENTS.md` (rules), `STATUS.md` (current state + fleet connections), `COMPONENT.toml` (contract), `wiki/` (full docs).

## See Also

- [SigmaOS](https://github.com/AaryanSinghChauhan09/SigmaOS) — fleet connector & registry
- [SigmaOS-meta](https://github.com/AaryanSinghChauhan09/SigmaOS-meta) — fleet status & agent guide
- [SigmaOS-ISO](https://github.com/AaryanSinghChauhan09/SigmaOS-ISO) — bootable images + installers

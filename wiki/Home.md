# SigmaOS-office-web Wiki

## Overview

**SigmaOS-office-web** is an offline-capable, zero-CDN web office and business productivity suite for SigmaOS. It pairs a zero-dependency Rust library and HTTP/1.1 server (`#![forbid(unsafe_code)]`) with an embedded Progressive Web App (PWA) inspired by Google Workspace, Microsoft 365, Odoo, and Salesforce.

## Suite Applications

| App | Inspiration | Key Capabilities |
| :--- | :--- | :--- |
| **Drive** | Google Drive | Local file dashboard, search, type/star filters, duplicate/delete, quick-create |
| **Docs** | Google Docs / MS Word | Ribbon formatting, heading outline, live word/char/read-time stats, find & replace, `.md`/`.html`/PDF export |
| **Sheets** | Google Sheets / Excel | Formula bar, cell references (`A1:B4`), `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, arithmetic, CSV import/export |
| **Slides** | Google Slides / PowerPoint | Slide thumbnails, layout selector, speaker notes, full-screen presenter (`←`/`→`), `.html` deck export |
| **Tasks (Kanban)** | Odoo Projects | Backlog / In Progress / Review / Done columns, priority badges, due dates |
| **CRM Pipeline** | Salesforce / Odoo CRM | Lead → Qualified → Proposal → Negotiation → Closed Won stages, deal value totals |
| **Invoices** | Odoo Invoicing | Line-item builder, configurable tax %, live subtotal/tax/total, print-to-PDF |
| **Notes** | Quick Notes | Fast local scratchpads |
| **Design Studio** | Adobe Illustrator / Express | Vector shapes, freehand pen, text, color pickers, layers, `.svg` export |
| **PDF & E-Sign** | Adobe Acrobat / Sign | Canvas & typed signature pad, role/date stamps, form fields, `.html`/PDF export |
| **Math Studio** | LibreOffice / OpenOffice Math | Symbol toolbar, live equation preview, `.svg` export |
| **Base & Forms** | LibreOffice Base / OnlyOffice Forms | Custom field schema, record entry form, live table, `.csv`/`.json` export |

## Architecture

- **`src/bundler.rs`**: `AssetBundle`, `EmbeddedAsset` (`include_str!`), `ServiceWorkerManifest` (deterministic FNV-1a cache versioning), and `export_pwa_bundle()` for standalone static deployment.
- **`src/recovery.rs`**: `AutosaveStore`, `WorkspaceDocument`, `DocumentKind`, and `RecoverySnapshot` with bounded retention and FNV-1a integrity verification.
- **`src/server.rs`**: Zero-dependency `std::net::TcpListener` HTTP/1.1 server with `X-Content-Type-Options: nosniff`, `/api/health`, and `/api/bundle`.
- **`src/main.rs`**: CLI supporting `serve`, `export <dir>`, `manifest`, and `verify`.
- **`assets/`**: Self-contained `index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, and `icon.svg`.

## Build, Test & Verification (AAA Pattern)

All tests in `tests/suite_tests.rs` follow the **Arrange-Act-Assert (AAA)** pattern:

```sh
cargo fmt --all -- --check
cargo clippy --all-targets --all-features -- -D warnings
cargo test --verbose
```

## CLI Quickstart

```sh
# Start local offline office server
cargo run -- serve --host 127.0.0.1 --port 8080

# Export standalone offline PWA bundle
cargo run -- export ./dist

# Verify embedded assets & print Service Worker manifest
cargo run -- verify
cargo run -- manifest
```

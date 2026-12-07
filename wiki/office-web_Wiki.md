# SigmaOS-office-web Component Wiki

## Overview
`SigmaOS-office-web` delivers a complete, offline-first browser-based office suite for SigmaOS. Every asset (HTML, CSS, JS, SVG icon, Web App Manifest, Service Worker) is embedded directly into the Rust binary with zero external CDN requests or network dependencies.

## Principles
- **Zero-Dependency & Offline-First**: Runs air-gapped via Service Worker caching and local `localStorage` persistence.
- **No Unsafe Code**: Enforced crate-wide with `#![forbid(unsafe_code)]`.
- **Fail-Fast & Integrity-Checked Recovery**: `RecoverySnapshot` verifies FNV-1a checksums before restoring workspace state.
- **Modular Suite Design**: Clean separation between `bundler`, `recovery`, `server`, and frontend `assets/`.

## Public Rust API
- `bundler::AssetBundle`, `bundler::ServiceWorkerManifest`, `bundler::export_pwa_bundle`, `bundler::resolve_asset`
- `recovery::AutosaveStore`, `recovery::WorkspaceDocument`, `recovery::RecoverySnapshot`, `recovery::DocumentKind`
- `server::route_request`, `server::serve_blocking`, `server::HttpResponse`
- `suite_modules()`

## Test Structure (Arrange-Act-Assert)
`tests/suite_tests.rs` validates:
1. `AssetBundle` uniqueness and clearing (`test_asset_bundle_unique_and_clear_aaa`)
2. Deterministic `ServiceWorkerManifest` generation (`test_default_suite_bundle_and_manifest_aaa`)
3. Root/query-string asset resolution (`test_resolve_asset_routes_root_and_strips_query_aaa`)
4. Standalone PWA bundle export to disk (`test_export_pwa_bundle_writes_all_assets_aaa`)
5. `AutosaveStore` bounded retention and integrity-checked restore (`test_autosave_store_snapshot_and_restore_aaa`)
6. HTTP/1.1 routing, HEAD, 404/405, and security headers (`test_server_routing_and_http_serialization_aaa`)
7. All 8 suite modules registered (`test_suite_modules_contains_all_eight_apps_aaa`)

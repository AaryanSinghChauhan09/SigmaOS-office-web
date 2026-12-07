use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};

use sigmaos_office_web::{
    embedded_assets, export_pwa_bundle, resolve_asset, route_request, suite_modules, AssetBundle,
    AutosaveStore, DocumentKind, ServiceWorkerManifest, WorkspaceDocument,
};

#[test]
fn test_asset_bundle_unique_and_clear_aaa() {
    // Arrange
    let mut bundle = AssetBundle::new("core");

    // Act
    let first = bundle.add_unique("/app.js");
    let duplicate = bundle.add_unique("/app.js");

    // Assert
    assert!(first);
    assert!(!duplicate);
    assert_eq!(bundle.count(), 1);
    assert!(bundle.contains("/app.js"));

    // Act
    bundle.clear();

    // Assert
    assert!(bundle.is_empty());
}

#[test]
fn test_default_suite_bundle_and_manifest_aaa() {
    // Arrange
    let bundle = AssetBundle::default_suite();

    // Act
    let m1 = ServiceWorkerManifest::from_bundle(&bundle, "0.2.0");
    let m2 = ServiceWorkerManifest::from_bundle(&bundle, "0.2.0");

    // Assert
    assert!(bundle.contains("/"));
    assert!(bundle.contains("/index.html"));
    assert!(bundle.contains("/sw.js"));
    assert_eq!(m1.content_hash, m2.content_hash);
    assert!(m1.to_json().contains("\"precache_urls\""));
}

#[test]
fn test_resolve_asset_routes_root_and_strips_query_aaa() {
    // Arrange & Act
    let root = resolve_asset("/");
    let with_query = resolve_asset("/app.js?v=123");
    let missing = resolve_asset("/nonexistent.png");

    // Assert
    assert_eq!(root.map(|a| a.filename), Some("index.html"));
    assert_eq!(with_query.map(|a| a.filename), Some("app.js"));
    assert!(missing.is_none());
}

#[test]
fn test_export_pwa_bundle_writes_all_assets_aaa() {
    // Arrange
    let suffix = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let out_dir = std::env::temp_dir().join(format!("sigmaos-office-web-test-{suffix}"));

    // Act
    let written = export_pwa_bundle(&out_dir).expect("export should succeed");

    // Assert
    assert_eq!(written, embedded_assets().len());
    assert!(out_dir.join("index.html").exists());
    assert!(out_dir.join("styles.css").exists());
    assert!(out_dir.join("app.js").exists());
    assert!(out_dir.join("sw.js").exists());
    assert!(out_dir.join("manifest.webmanifest").exists());
    assert!(out_dir.join("icon.svg").exists());

    let _ = fs::remove_dir_all(&out_dir);
}

#[test]
fn test_autosave_store_snapshot_and_restore_aaa() {
    // Arrange
    let mut store = AutosaveStore::new(2);
    let mut doc = WorkspaceDocument::new("d1", DocumentKind::Doc, "Spec", "<p>v1</p>");
    store.upsert(doc.clone());
    let snap1_id = store.capture_snapshot("Initial").snapshot_id;

    // Act
    doc.update_payload("<p>v2</p>");
    store.upsert(doc);
    let snap2_id = store.capture_snapshot("Second").snapshot_id;
    let _snap3_id = store.capture_snapshot("Third").snapshot_id;

    // Assert bounded retention (max 2)
    assert_eq!(store.snapshots().len(), 2);
    assert!(!store.restore_snapshot(snap1_id));

    // Act: mutate live workspace then restore snap2
    store.remove("d1");
    assert_eq!(store.document_count(), 0);
    let restored = store.restore_snapshot(snap2_id);

    // Assert
    assert!(restored);
    assert_eq!(store.document_count(), 1);
    assert_eq!(
        store.get("d1").map(|d| d.payload.as_str()),
        Some("<p>v2</p>")
    );
    assert!(store.snapshots()[0].verify_integrity());
}

#[test]
fn test_server_routing_and_http_serialization_aaa() {
    // Arrange & Act
    let home = route_request("GET", "/");
    let health = route_request("GET", "/api/health");
    let bundle = route_request("GET", "/api/bundle");
    let head = route_request("HEAD", "/app.js");
    let method_err = route_request("POST", "/");
    let not_found = route_request("GET", "/missing");

    // Assert
    assert_eq!(home.status_code, 200);
    assert!(home.content_type.starts_with("text/html"));
    assert_eq!(health.status_code, 200);
    assert!(String::from_utf8_lossy(&health.body).contains("offline-first"));
    assert_eq!(bundle.status_code, 200);
    assert_eq!(head.status_code, 200);
    assert!(head.body.is_empty());
    assert_eq!(method_err.status_code, 405);
    assert_eq!(not_found.status_code, 404);

    let wire = String::from_utf8_lossy(&health.to_bytes()).into_owned();
    assert!(wire.starts_with("HTTP/1.1 200 OK\r\n"));
    assert!(wire.contains("X-Content-Type-Options: nosniff"));
}

#[test]
fn test_suite_modules_contains_all_twelve_apps_aaa() {
    // Arrange & Act
    let mods = suite_modules();

    // Assert
    assert_eq!(mods.len(), 12);
    for expected in [
        "drive", "docs", "sheets", "slides", "kanban", "crm", "invoices", "notes", "design",
        "pdfsign", "math", "forms",
    ] {
        assert!(mods.contains(&expected));
    }
}

#[test]
fn test_math_and_forms_document_kinds_snapshot_aaa() {
    // Arrange
    let mut store = AutosaveStore::new(4);
    let eq = WorkspaceDocument::new("m1", DocumentKind::Math, "Physics", "E = mc^2");
    let form = WorkspaceDocument::new(
        "f1",
        DocumentKind::Forms,
        "Clients",
        "[{\"Client\":\"Acme\"}]",
    );

    // Act
    store.upsert(eq);
    store.upsert(form);
    let snap_id = store.capture_snapshot("Math & Base").snapshot_id;
    store.remove("m1");
    let ok = store.restore_snapshot(snap_id);

    // Assert
    assert!(ok);
    assert_eq!(store.document_count(), 2);
    assert_eq!(store.get("m1").map(|d| d.kind.as_str()), Some("math"));
    assert_eq!(store.get("f1").map(|d| d.kind.as_str()), Some("forms"));
}

#[test]
fn test_adobe_inspired_document_kinds_snapshot_aaa() {
    // Arrange
    let mut store = AutosaveStore::new(4);
    let design = WorkspaceDocument::new("v1", DocumentKind::Design, "Logo", "<svg/>");
    let pdfsign = WorkspaceDocument::new("p1", DocumentKind::PdfSign, "NDA", "<div>signed</div>");

    // Act
    store.upsert(design);
    store.upsert(pdfsign);
    let snap_id = store.capture_snapshot("Creative & Sign").snapshot_id;
    store.remove("v1");
    let ok = store.restore_snapshot(snap_id);

    // Assert
    assert!(ok);
    assert_eq!(store.document_count(), 2);
    assert_eq!(store.get("v1").map(|d| d.kind.as_str()), Some("design"));
    assert_eq!(store.get("p1").map(|d| d.kind.as_str()), Some("pdfsign"));
}

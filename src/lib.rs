#![forbid(unsafe_code)]

pub mod bundler;
pub mod recovery;
pub mod server;

pub use bundler::{
    embedded_assets, export_pwa_bundle, resolve_asset, AssetBundle, EmbeddedAsset,
    ServiceWorkerManifest,
};
pub use recovery::{fnv1a_hex, AutosaveStore, DocumentKind, RecoverySnapshot, WorkspaceDocument};
pub use server::{route_request, serve_blocking, HttpResponse};

/// Describes the offline suite modules available in SigmaOS Office Web.
pub fn suite_modules() -> &'static [&'static str] {
    &[
        "drive", "docs", "sheets", "slides", "kanban", "crm", "invoices", "notes", "design",
        "pdfsign", "math", "forms",
    ]
}

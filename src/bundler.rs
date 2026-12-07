use std::fs;
use std::io;
use std::path::Path;

/// A single embedded static asset bundled into the offline web office suite.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EmbeddedAsset {
    pub url: &'static str,
    pub filename: &'static str,
    pub mime_type: &'static str,
    pub content: &'static str,
}

/// Returns all built-in offline PWA assets embedded in the binary.
pub fn embedded_assets() -> Vec<EmbeddedAsset> {
    vec![
        EmbeddedAsset {
            url: "/index.html",
            filename: "index.html",
            mime_type: "text/html; charset=utf-8",
            content: include_str!("../assets/index.html"),
        },
        EmbeddedAsset {
            url: "/styles.css",
            filename: "styles.css",
            mime_type: "text/css; charset=utf-8",
            content: include_str!("../assets/styles.css"),
        },
        EmbeddedAsset {
            url: "/app.js",
            filename: "app.js",
            mime_type: "application/javascript; charset=utf-8",
            content: include_str!("../assets/app.js"),
        },
        EmbeddedAsset {
            url: "/sw.js",
            filename: "sw.js",
            mime_type: "application/javascript; charset=utf-8",
            content: include_str!("../assets/sw.js"),
        },
        EmbeddedAsset {
            url: "/manifest.webmanifest",
            filename: "manifest.webmanifest",
            mime_type: "application/manifest+json; charset=utf-8",
            content: include_str!("../assets/manifest.webmanifest"),
        },
        EmbeddedAsset {
            url: "/icon.svg",
            filename: "icon.svg",
            mime_type: "image/svg+xml",
            content: include_str!("../assets/icon.svg"),
        },
    ]
}

/// Resolves an HTTP request path to an embedded asset, defaulting `/` to `/index.html`.
pub fn resolve_asset(request_path: &str) -> Option<EmbeddedAsset> {
    let clean = request_path.split('?').next().unwrap_or(request_path);
    let target = if clean == "/" || clean.is_empty() {
        "/index.html"
    } else {
        clean
    };
    embedded_assets().into_iter().find(|a| a.url == target)
}

/// Logical collection of local asset URLs for offline caching and bundling.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AssetBundle {
    pub name: String,
    pub urls: Vec<String>,
}

impl AssetBundle {
    /// Creates an empty asset bundle with the given logical name.
    pub fn new(name: impl Into<String>) -> Self {
        Self {
            name: name.into(),
            urls: Vec::new(),
        }
    }

    /// Appends an asset URL to the bundle.
    pub fn add(&mut self, url: impl Into<String>) {
        self.urls.push(url.into());
    }

    /// Appends an asset URL only if it is not already present; returns `true` if inserted.
    pub fn add_unique(&mut self, url: impl Into<String>) -> bool {
        let val = url.into();
        if self.contains(&val) {
            return false;
        }
        self.urls.push(val);
        true
    }

    /// Returns the number of URLs in the bundle.
    pub fn count(&self) -> usize {
        self.urls.len()
    }

    /// Returns `true` if the bundle contains `url`.
    pub fn contains(&self, url: &str) -> bool {
        self.urls.iter().any(|u| u == url)
    }

    /// Removes all URLs from the bundle.
    pub fn clear(&mut self) {
        self.urls.clear();
    }

    /// Returns `true` if the bundle has no URLs.
    pub fn is_empty(&self) -> bool {
        self.urls.is_empty()
    }

    /// Builds the default `AssetBundle` containing all embedded SigmaOS Office Web assets.
    pub fn default_suite() -> Self {
        let mut bundle = Self::new("sigmaos-office-web-core");
        bundle.add("/");
        for asset in embedded_assets() {
            bundle.add_unique(asset.url);
        }
        bundle
    }
}

/// Deterministic Service Worker precache manifest derived from an `AssetBundle`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ServiceWorkerManifest {
    pub cache_name: String,
    pub precache_urls: Vec<String>,
    pub content_hash: String,
}

impl ServiceWorkerManifest {
    /// Generates a deterministic precache manifest from the given bundle and version tag.
    pub fn from_bundle(bundle: &AssetBundle, version: &str) -> Self {
        let mut hash: u64 = 0xcbf29ce484222325;
        for url in &bundle.urls {
            for b in url.as_bytes() {
                hash ^= u64::from(*b);
                hash = hash.wrapping_mul(0x100000001b3);
            }
        }
        let content_hash = format!("{hash:016x}");
        Self {
            cache_name: format!("{}-v{}-{}", bundle.name, version, &content_hash[..8]),
            precache_urls: bundle.urls.clone(),
            content_hash,
        }
    }

    /// Serializes the manifest as a JSON string for inspection or `/api/bundle`.
    pub fn to_json(&self) -> String {
        let urls_json: Vec<String> = self
            .precache_urls
            .iter()
            .map(|u| format!("\"{}\"", u.replace('"', "\\\"")))
            .collect();
        format!(
            "{{\"cache_name\":\"{}\",\"content_hash\":\"{}\",\"precache_urls\":[{}]}}",
            self.cache_name,
            self.content_hash,
            urls_json.join(",")
        )
    }
}

/// Exports the complete standalone offline PWA bundle into `output_dir`.
pub fn export_pwa_bundle(output_dir: &Path) -> io::Result<usize> {
    fs::create_dir_all(output_dir)?;
    let assets = embedded_assets();
    for asset in &assets {
        let dest = output_dir.join(asset.filename);
        fs::write(&dest, asset.content.as_bytes())?;
    }
    Ok(assets.len())
}

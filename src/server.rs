use std::io::{self, Read, Write};
use std::net::{TcpListener, TcpStream};

use crate::bundler::{resolve_asset, AssetBundle, ServiceWorkerManifest};

/// HTTP response representation for embedded asset and API serving.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HttpResponse {
    pub status_code: u16,
    pub status_text: &'static str,
    pub content_type: &'static str,
    pub body: Vec<u8>,
}

impl HttpResponse {
    /// Serializes the response as a valid HTTP/1.1 byte payload.
    pub fn to_bytes(&self) -> Vec<u8> {
        let header = format!(
            "HTTP/1.1 {} {}\r\n\
             Content-Type: {}\r\n\
             Content-Length: {}\r\n\
             X-Content-Type-Options: nosniff\r\n\
             Cache-Control: no-cache\r\n\
             Connection: close\r\n\r\n",
            self.status_code,
            self.status_text,
            self.content_type,
            self.body.len()
        );
        let mut out = header.into_bytes();
        out.extend_from_slice(&self.body);
        out
    }
}

/// Routes a single HTTP `method` + `path` to an `HttpResponse`.
pub fn route_request(method: &str, path: &str) -> HttpResponse {
    if method != "GET" && method != "HEAD" {
        return HttpResponse {
            status_code: 405,
            status_text: "Method Not Allowed",
            content_type: "text/plain; charset=utf-8",
            body: b"Method Not Allowed".to_vec(),
        };
    }

    let clean_path = path.split('?').next().unwrap_or(path);
    match clean_path {
        "/api/health" => HttpResponse {
            status_code: 200,
            status_text: "OK",
            content_type: "application/json; charset=utf-8",
            body: br#"{"status":"ok","mode":"offline-first","suite":"SigmaOS Office Web"}"#
                .to_vec(),
        },
        "/api/bundle" => {
            let manifest = ServiceWorkerManifest::from_bundle(
                &AssetBundle::default_suite(),
                env!("CARGO_PKG_VERSION"),
            );
            HttpResponse {
                status_code: 200,
                status_text: "OK",
                content_type: "application/json; charset=utf-8",
                body: manifest.to_json().into_bytes(),
            }
        }
        _ => {
            if let Some(asset) = resolve_asset(clean_path) {
                HttpResponse {
                    status_code: 200,
                    status_text: "OK",
                    content_type: asset.mime_type,
                    body: if method == "HEAD" {
                        Vec::new()
                    } else {
                        asset.content.as_bytes().to_vec()
                    },
                }
            } else {
                HttpResponse {
                    status_code: 404,
                    status_text: "Not Found",
                    content_type: "text/plain; charset=utf-8",
                    body: b"404 Not Found".to_vec(),
                }
            }
        }
    }
}

fn handle_client(mut stream: TcpStream) -> io::Result<()> {
    let mut buf = [0u8; 4096];
    let n = stream.read(&mut buf)?;
    if n == 0 {
        return Ok(());
    }
    let req = String::from_utf8_lossy(&buf[..n]);
    let first_line = req.lines().next().unwrap_or("");
    let mut parts = first_line.split_whitespace();
    let method = parts.next().unwrap_or("GET");
    let path = parts.next().unwrap_or("/");

    let resp = route_request(method, path);
    stream.write_all(&resp.to_bytes())?;
    stream.flush()
}

/// Starts the blocking local HTTP server on `addr` (e.g., `127.0.0.1:8080`).
pub fn serve_blocking(addr: &str) -> io::Result<()> {
    let listener = TcpListener::bind(addr)?;
    println!("SigmaOS Office Web serving offline suite at http://{addr}/");
    for stream in listener.incoming() {
        match stream {
            Ok(s) => {
                if let Err(err) = handle_client(s) {
                    eprintln!("request error: {err}");
                }
            }
            Err(err) => eprintln!("accept error: {err}"),
        }
    }
    Ok(())
}

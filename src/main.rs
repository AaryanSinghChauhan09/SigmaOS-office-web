#![forbid(unsafe_code)]

use std::env;
use std::path::Path;
use std::process;

use sigmaos_office_web::{
    embedded_assets, export_pwa_bundle, route_request, serve_blocking, suite_modules, AssetBundle,
    ServiceWorkerManifest,
};

fn print_usage() {
    println!(
        "sigmaos-office-web {} — Offline-First Web Office Suite\n\n\
         USAGE:\n\
         \tsigmaos-office-web serve [--host 127.0.0.1] [--port 8080]\n\
         \tsigmaos-office-web export <output-dir>\n\
         \tsigmaos-office-web manifest\n\
         \tsigmaos-office-web verify\n\
         \tsigmaos-office-web --help | --version",
        env!("CARGO_PKG_VERSION")
    );
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let cmd = args.first().map(String::as_str).unwrap_or("--help");

    match cmd {
        "-h" | "--help" | "help" => print_usage(),
        "-V" | "--version" => println!("sigmaos-office-web {}", env!("CARGO_PKG_VERSION")),
        "manifest" => {
            let manifest = ServiceWorkerManifest::from_bundle(
                &AssetBundle::default_suite(),
                env!("CARGO_PKG_VERSION"),
            );
            println!("{}", manifest.to_json());
        }
        "verify" => {
            let assets = embedded_assets();
            let resp = route_request("GET", "/");
            if assets.len() < 6 || resp.status_code != 200 {
                eprintln!("Verification failed: missing embedded assets");
                process::exit(1);
            }
            println!(
                "Verified {} embedded assets, {} suite modules: {}",
                assets.len(),
                suite_modules().len(),
                suite_modules().join(", ")
            );
        }
        "export" => {
            let Some(dir) = args.get(1) else {
                eprintln!("Usage: sigmaos-office-web export <output-dir>");
                process::exit(2);
            };
            match export_pwa_bundle(Path::new(dir)) {
                Ok(count) => println!("Exported {count} offline PWA files to {dir}"),
                Err(err) => {
                    eprintln!("Export failed: {err}");
                    process::exit(1);
                }
            }
        }
        "serve" => {
            let mut host = "127.0.0.1".to_string();
            let mut port = "8080".to_string();
            let mut i = 1;
            while i < args.len() {
                match args[i].as_str() {
                    "--host" if i + 1 < args.len() => {
                        host = args[i + 1].clone();
                        i += 2;
                    }
                    "--port" if i + 1 < args.len() => {
                        port = args[i + 1].clone();
                        i += 2;
                    }
                    other => {
                        eprintln!("Unknown option: {other}");
                        process::exit(2);
                    }
                }
            }
            let addr = format!("{host}:{port}");
            if let Err(err) = serve_blocking(&addr) {
                eprintln!("Server error on {addr}: {err}");
                process::exit(1);
            }
        }
        other => {
            eprintln!("Unknown command: {other}");
            print_usage();
            process::exit(2);
        }
    }
}

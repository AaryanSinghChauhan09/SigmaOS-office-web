# SigmaOS-office-web Component Wiki

Offline-first web office suite (Docs, Sheets, Slides, Kanban, CRM, Invoices, Notes) with embedded Rust HTTP server, PWA bundler, and snapshot recovery.

## Component contract

- **Language:** rust

## Engineering principles

SigmaOS components follow fleet-wide rules: single responsibility,
fail-fast errors, secure defaults, SOLID/GRASP, DRY/KISS/YAGNI,
AAA + FIRST testing, SigmaOS identity only, GPL-3.0-or-later, and
`#![forbid(unsafe_code)]` outside kernel/driver modules.

## Development & verification

- Run the build/test/lint gates documented in `AGENTS.md` and `README.md`
  before committing.
- See `STATUS.md` for current state and next steps, and `COMPONENT.toml`
  for the machine-readable contract.

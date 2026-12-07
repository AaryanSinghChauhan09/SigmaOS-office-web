use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

/// Supported application document categories in SigmaOS Office Web.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum DocumentKind {
    Doc,
    Sheet,
    Slide,
    Kanban,
    Crm,
    Invoice,
    Note,
    Design,
    PdfSign,
    Math,
    Forms,
}

impl DocumentKind {
    /// Returns the lowercase identifier used by the web frontend.
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Doc => "doc",
            Self::Sheet => "sheet",
            Self::Slide => "slide",
            Self::Kanban => "kanban",
            Self::Crm => "crm",
            Self::Invoice => "invoice",
            Self::Note => "note",
            Self::Design => "design",
            Self::PdfSign => "pdfsign",
            Self::Math => "math",
            Self::Forms => "forms",
        }
    }
}

/// Computes a deterministic 64-bit FNV-1a checksum for integrity verification.
pub fn fnv1a_hex(data: &str) -> String {
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in data.as_bytes() {
        hash ^= u64::from(*b);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{hash:016x}")
}

/// A single local workspace document or suite record.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WorkspaceDocument {
    pub id: String,
    pub kind: DocumentKind,
    pub title: String,
    pub payload: String,
    pub starred: bool,
    pub revision: u64,
}

impl WorkspaceDocument {
    /// Creates a new document at revision 1.
    pub fn new(
        id: impl Into<String>,
        kind: DocumentKind,
        title: impl Into<String>,
        payload: impl Into<String>,
    ) -> Self {
        Self {
            id: id.into(),
            kind,
            title: title.into(),
            payload: payload.into(),
            starred: false,
            revision: 1,
        }
    }

    /// Updates the payload and increments the revision counter.
    pub fn update_payload(&mut self, payload: impl Into<String>) {
        self.payload = payload.into();
        self.revision += 1;
    }
}

/// Point-in-time recovery snapshot with integrity checksum.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RecoverySnapshot {
    pub snapshot_id: u64,
    pub label: String,
    pub timestamp_secs: u64,
    pub document_count: usize,
    pub checksum: String,
    pub documents: Vec<WorkspaceDocument>,
}

impl RecoverySnapshot {
    /// Verifies that the snapshot's documents still match its recorded checksum.
    pub fn verify_integrity(&self) -> bool {
        Self::compute_checksum(&self.documents) == self.checksum
    }

    fn compute_checksum(docs: &[WorkspaceDocument]) -> String {
        let mut combined = String::new();
        for doc in docs {
            combined.push_str(&doc.id);
            combined.push('|');
            combined.push_str(doc.kind.as_str());
            combined.push('|');
            combined.push_str(&doc.title);
            combined.push('|');
            combined.push_str(&doc.payload);
            combined.push('\n');
        }
        fnv1a_hex(&combined)
    }
}

/// In-memory autosave and crash-recovery store with bounded snapshot retention.
#[derive(Debug, Clone)]
pub struct AutosaveStore {
    documents: HashMap<String, WorkspaceDocument>,
    snapshots: Vec<RecoverySnapshot>,
    next_snapshot_id: u64,
    max_snapshots: usize,
}

impl AutosaveStore {
    /// Creates a new store retaining up to `max_snapshots` recovery points (minimum 1).
    pub fn new(max_snapshots: usize) -> Self {
        Self {
            documents: HashMap::new(),
            snapshots: Vec::new(),
            next_snapshot_id: 1,
            max_snapshots: max_snapshots.max(1),
        }
    }

    /// Inserts or updates a document in the live workspace.
    pub fn upsert(&mut self, doc: WorkspaceDocument) {
        self.documents.insert(doc.id.clone(), doc);
    }

    /// Retrieves a document by ID.
    pub fn get(&self, id: &str) -> Option<&WorkspaceDocument> {
        self.documents.get(id)
    }

    /// Removes a document by ID, returning it if present.
    pub fn remove(&mut self, id: &str) -> Option<WorkspaceDocument> {
        self.documents.remove(id)
    }

    /// Returns the number of documents in the live workspace.
    pub fn document_count(&self) -> usize {
        self.documents.len()
    }

    /// Captures an immutable, checksummed recovery snapshot of the current workspace.
    pub fn capture_snapshot(&mut self, label: impl Into<String>) -> &RecoverySnapshot {
        let mut docs: Vec<WorkspaceDocument> = self.documents.values().cloned().collect();
        docs.sort_by(|a, b| a.id.cmp(&b.id));

        let checksum = RecoverySnapshot::compute_checksum(&docs);
        let timestamp_secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);

        let snap = RecoverySnapshot {
            snapshot_id: self.next_snapshot_id,
            label: label.into(),
            timestamp_secs,
            document_count: docs.len(),
            checksum,
            documents: docs,
        };
        self.next_snapshot_id += 1;
        self.snapshots.insert(0, snap);
        if self.snapshots.len() > self.max_snapshots {
            self.snapshots.truncate(self.max_snapshots);
        }
        &self.snapshots[0]
    }

    /// Lists all retained snapshots (most recent first).
    pub fn snapshots(&self) -> &[RecoverySnapshot] {
        &self.snapshots
    }

    /// Restores the live workspace from the snapshot matching `snapshot_id`.
    /// Returns `false` if the snapshot is missing or fails integrity verification.
    pub fn restore_snapshot(&mut self, snapshot_id: u64) -> bool {
        let Some(snap) = self
            .snapshots
            .iter()
            .find(|s| s.snapshot_id == snapshot_id)
            .cloned()
        else {
            return false;
        };
        if !snap.verify_integrity() {
            return false;
        }
        self.documents.clear();
        for doc in snap.documents {
            self.documents.insert(doc.id.clone(), doc);
        }
        true
    }
}

/* SigmaOS Office Web — Offline-First Suite Application */
(() => {
  "use strict";

  const STORAGE_KEY = "sigmaos.office.web.workspace.v1";
  const SNAPSHOT_KEY = "sigmaos.office.web.snapshots.v1";
  const MAX_SNAPSHOTS = 15;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function uid() {
    return "id-" + Math.random().toString(36).slice(2, 10) + "-" + Date.now().toString(36);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function downloadFile(name, content, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Default seeded workspace
  function defaultWorkspace() {
    const docId = uid();
    const sheetId = uid();
    const slideId = uid();
    return {
      theme: "light",
      activeApp: "drive",
      activeDocId: docId,
      activeSheetId: sheetId,
      activeSlideDeckId: slideId,
      files: [
        {
          id: docId,
          kind: "doc",
          title: "Q4 Product Strategy",
          starred: true,
          updatedAt: new Date().toISOString(),
          content: "<h1>Q4 Product Strategy</h1><p>Welcome to <strong>SigmaOS Office Web</strong> — an offline-first productivity suite inspired by Google Workspace, Microsoft 365, Odoo, and Salesforce.</p><h2>Key Objectives</h2><ul><li>100% local execution with zero cloud lock-in</li><li>Instant autosave &amp; crash recovery snapshots</li><li>Seamless CSV, Markdown, HTML, and PDF exports</li></ul>"
        },
        {
          id: sheetId,
          kind: "sheet",
          title: "Monthly Budget",
          starred: false,
          updatedAt: new Date().toISOString(),
          rows: 20,
          cols: 10,
          cells: {
            A1: "Category", B1: "Planned", C1: "Actual", D1: "Variance",
            A2: "Infrastructure", B2: "1200", C2: "1150", D2: "=B2-C2",
            A3: "Design", B3: "800", C3: "760", D3: "=B3-C3",
            A4: "Engineering", B4: "2500", C4: "2400", D4: "=B4-C4",
            A5: "Total", B5: "=SUM(B2:B4)", C5: "=SUM(C2:C4)", D5: "=SUM(D2:D4)"
          }
        },
        {
          id: slideId,
          kind: "slide",
          title: "SigmaOS Office Pitch",
          starred: true,
          updatedAt: new Date().toISOString(),
          slides: [
            { layout: "title", title: "SigmaOS Office Web", body: "Offline-First Productivity Suite\nDocs • Sheets • Slides • Tasks • CRM • Invoices", notes: "Introduce the offline-first architecture." },
            { layout: "content", title: "Why Offline-First?", body: "• Zero external dependencies or telemetry\n• Works on air-gapped & field devices\n• Instant local autosave & snapshot recovery", notes: "Highlight Service Worker + localStorage." }
          ]
        }
      ],
      kanban: [
        { id: uid(), title: "Finalize offline PWA manifest", status: "Done", priority: "high", due: "2026-12-05" },
        { id: uid(), title: "Implement spreadsheet formula parser", status: "In Progress", priority: "high", due: "2026-12-10" },
        { id: uid(), title: "Prepare customer demo deck", status: "Backlog", priority: "medium", due: "2026-12-15" }
      ],
      crm: [
        { id: uid(), name: "Acme Enterprise Rollout", contact: "Alex Rivera", value: 24000, stage: "Proposal" },
        { id: uid(), name: "Nordic Logistics Suite", contact: "Maja Lindqvist", value: 15500, stage: "Qualified" },
        { id: uid(), name: "Summit Health Offline", contact: "Priya Patel", value: 42000, stage: "Closed Won" }
      ],
      invoice: {
        number: "INV-2026-001",
        from: "SigmaOS Consulting",
        to: "Acme Corp",
        taxRate: 10,
        lines: [
          { desc: "Offline Suite Deployment", qty: 1, price: 2500 },
          { desc: "Custom Template Pack", qty: 3, price: 300 }
        ]
      },
      notes: [
        { id: uid(), title: "Keyboard Shortcuts", body: "Ctrl+K: Command Palette\nCtrl+S: Capture Snapshot\nEsc: Close Modals / Exit Presenter" }
      ],
      designShapes: [
        { type: "rect", x: 60, y: 60, w: 220, h: 120, fill: "#2563eb", stroke: "#0f172a", strokeWidth: 2 },
        { type: "text", x: 95, y: 128, text: "SigmaOS Vector", fill: "#ffffff", stroke: "none", strokeWidth: 0 }
      ],
      pdfSignHtml: "",
      mathExpr: "E = mc²  |  ∑(i=1..n) xᵢ / n",
      formsSchema: [
        { name: "Client", type: "text" },
        { name: "Amount", type: "number" },
        { name: "DueDate", type: "date" }
      ],
      formsRecords: [
        { Client: "Acme Corp", Amount: "4200", DueDate: "2026-12-15" }
      ]
    };
  }

  let state = loadWorkspace();
  let saveTimer = null;
  let driveFilter = "all";
  let selectedCell = "A1";
  let activeSlideIdx = 0;
  let presenterIdx = 0;

  function loadWorkspace() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) { /* ignore corrupt storage */ }
    return defaultWorkspace();
  }

  function scheduleSave(reason = "Autosaved") {
    const pill = $("#save-status");
    pill.textContent = "Saving...";
    pill.classList.remove("saved");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        pill.textContent = reason + " " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        pill.classList.add("saved");
      } catch (err) {
        pill.textContent = "Save failed";
        console.error(err);
      }
    }, 300);
  }

  function captureSnapshot(label = "Manual checkpoint") {
    let snaps = [];
    try {
      snaps = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || "[]");
    } catch (_) { snaps = []; }
    snaps.unshift({
      id: uid(),
      label,
      timestamp: new Date().toISOString(),
      payload: JSON.stringify(state)
    });
    if (snaps.length > MAX_SNAPSHOTS) snaps = snaps.slice(0, MAX_SNAPSHOTS);
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snaps));
    renderSnapshots();
  }

  function getFile(id) {
    return state.files.find((f) => f.id === id);
  }

  // Navigation & App Switcher
  function switchApp(app) {
    state.activeApp = app;
    $$(".rail-btn").forEach((b) => b.classList.toggle("active", b.dataset.app === app));
    $$(".app-view").forEach((v) => v.classList.toggle("active", v.id === "view-" + app));
    $("#status-module").textContent = app.toUpperCase();

    const titleInput = $("#active-doc-title");
    if (app === "docs") {
      const f = getFile(state.activeDocId) || state.files.find((x) => x.kind === "doc");
      if (f) { state.activeDocId = f.id; titleInput.value = f.title; titleInput.readOnly = false; }
      renderDoc();
    } else if (app === "sheets") {
      const f = getFile(state.activeSheetId) || state.files.find((x) => x.kind === "sheet");
      if (f) { state.activeSheetId = f.id; titleInput.value = f.title; titleInput.readOnly = false; }
      renderSheet();
    } else if (app === "slides") {
      const f = getFile(state.activeSlideDeckId) || state.files.find((x) => x.kind === "slide");
      if (f) { state.activeSlideDeckId = f.id; titleInput.value = f.title; titleInput.readOnly = false; }
      renderSlides();
    } else {
      titleInput.value = app === "drive" ? "Workspace Home" : app.toUpperCase();
      titleInput.readOnly = true;
    }

    if (app === "drive") renderDrive();
    if (app === "kanban") renderKanban();
    if (app === "crm") renderCrm();
    if (app === "invoices") renderInvoice();
    if (app === "notes") renderNotes();
    if (app === "design") renderDesign();
    if (app === "pdfsign") renderPdfSign();
    if (app === "math") renderMath();
    if (app === "forms") renderForms();
    scheduleSave();
  }

  // Drive
  function renderDrive() {
    const q = ($("#drive-search").value || "").trim().toLowerCase();
    const list = $("#drive-list");
    const items = state.files.filter((f) => {
      if (driveFilter === "starred" && !f.starred) return false;
      if (driveFilter !== "all" && driveFilter !== "starred" && f.kind !== driveFilter) return false;
      if (q && !f.title.toLowerCase().includes(q) && !f.kind.includes(q)) return false;
      return true;
    });

    if (!items.length) {
      list.innerHTML = `<div class="muted">No local files match this filter. Create one above!</div>`;
      return;
    }

    const icons = { doc: "📝", sheet: "📊", slide: "📽️" };
    list.innerHTML = items.map((f) => `
      <div class="file-card" data-id="${f.id}">
        <div class="file-card-top">
          <span>${icons[f.kind] || "📄"} <small class="muted">${f.kind.toUpperCase()}</small></span>
          <button class="icon-btn btn-star" data-id="${f.id}" title="Star">${f.starred ? "★" : "☆"}</button>
        </div>
        <div class="file-card-title" data-open="${f.id}">${escapeHtml(f.title)}</div>
        <div class="file-card-meta">Updated ${new Date(f.updatedAt).toLocaleString()}</div>
        <div class="file-card-actions">
          <button class="rbtn primary" data-open="${f.id}">Open</button>
          <button class="rbtn" data-dup="${f.id}">Duplicate</button>
          <button class="rbtn" data-del="${f.id}">Delete</button>
        </div>
      </div>
    `).join("");

    $$("[data-open]").forEach((el) => el.addEventListener("click", () => openFile(el.dataset.open)));
    $$(".btn-star").forEach((el) => el.addEventListener("click", () => {
      const f = getFile(el.dataset.id);
      if (f) { f.starred = !f.starred; renderDrive(); scheduleSave(); }
    }));
    $$("[data-dup]").forEach((el) => el.addEventListener("click", () => {
      const f = getFile(el.dataset.dup);
      if (f) {
        const copy = JSON.parse(JSON.stringify(f));
        copy.id = uid();
        copy.title = f.title + " (Copy)";
        copy.updatedAt = new Date().toISOString();
        state.files.unshift(copy);
        renderDrive();
        scheduleSave();
      }
    }));
    $$("[data-del]").forEach((el) => el.addEventListener("click", () => {
      state.files = state.files.filter((x) => x.id !== el.dataset.del);
      renderDrive();
      scheduleSave();
    }));
    $("#status-detail").textContent = `${state.files.length} local files`;
  }

  function openFile(id) {
    const f = getFile(id);
    if (!f) return;
    if (f.kind === "doc") { state.activeDocId = f.id; switchApp("docs"); }
    if (f.kind === "sheet") { state.activeSheetId = f.id; switchApp("sheets"); }
    if (f.kind === "slide") { state.activeSlideDeckId = f.id; activeSlideIdx = 0; switchApp("slides"); }
  }

  function createItem(kind) {
    if (kind === "kanban") return switchApp("kanban");
    if (kind === "crm") return switchApp("crm");
    if (kind === "invoice") return switchApp("invoices");
    if (kind === "design") return switchApp("design");
    if (kind === "pdfsign") return switchApp("pdfsign");
    if (kind === "math") return switchApp("math");
    if (kind === "forms") return switchApp("forms");
    const id = uid();
    const now = new Date().toISOString();
    if (kind === "doc") {
      state.files.unshift({ id, kind: "doc", title: "Untitled Document", starred: false, updatedAt: now, content: "<h1>Untitled Document</h1><p>Start typing...</p>" });
      state.activeDocId = id;
      switchApp("docs");
    } else if (kind === "sheet") {
      state.files.unshift({ id, kind: "sheet", title: "Untitled Spreadsheet", starred: false, updatedAt: now, rows: 20, cols: 10, cells: {} });
      state.activeSheetId = id;
      switchApp("sheets");
    } else if (kind === "slide") {
      state.files.unshift({ id, kind: "slide", title: "Untitled Presentation", starred: false, updatedAt: now, slides: [{ layout: "title", title: "Presentation Title", body: "Subtitle or key takeaway", notes: "" }] });
      state.activeSlideDeckId = id;
      activeSlideIdx = 0;
      switchApp("slides");
    }
  }

  // Docs
  function renderDoc() {
    const f = getFile(state.activeDocId);
    if (!f) return;
    const ed = $("#doc-editor");
    ed.innerHTML = f.content || "";
    updateDocStats();
  }

  function updateDocStats() {
    const ed = $("#doc-editor");
    const text = (ed.innerText || "").trim();
    const words = text ? text.split(/\s+/).length : 0;
    const chars = text.length;
    const mins = Math.max(1, Math.ceil(words / 200));
    $("#stat-words").textContent = String(words);
    $("#stat-chars").textContent = String(chars);
    $("#stat-read").textContent = words ? `${mins} min` : "0 min";
    $("#status-detail").textContent = `${words} words`;

    const headings = Array.from(ed.querySelectorAll("h1, h2, h3"));
    $("#doc-outline-list").innerHTML = headings.length
      ? headings.map((h, i) => `<li data-hidx="${i}">${escapeHtml(h.textContent || "Untitled")}</li>`).join("")
      : `<li class="muted">Add headings (H1-H3) for outline</li>`;
    $$("#doc-outline-list li[data-hidx]").forEach((li) => {
      li.addEventListener("click", () => {
        const target = headings[Number(li.dataset.hidx)];
        if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }

  // Sheets Formula Engine
  function colLabel(idx) {
    return String.fromCharCode(65 + idx);
  }

  function parseRef(ref) {
    const m = /^([A-Z]+)(\d+)$/.exec(ref.toUpperCase());
    if (!m) return null;
    return { col: m[1].charCodeAt(0) - 65, row: parseInt(m[2], 10) };
  }

  function expandRange(a, b) {
    const p1 = parseRef(a);
    const p2 = parseRef(b);
    if (!p1 || !p2) return [];
    const refs = [];
    for (let r = Math.min(p1.row, p2.row); r <= Math.max(p1.row, p2.row); r++) {
      for (let c = Math.min(p1.col, p2.col); c <= Math.max(p1.col, p2.col); c++) {
        refs.push(colLabel(c) + r);
      }
    }
    return refs;
  }

  function evalCell(cells, ref, seen = new Set()) {
    const raw = cells[ref];
    if (raw === undefined || raw === null || raw === "") return "";
    const str = String(raw).trim();
    if (!str.startsWith("=")) {
      const n = Number(str);
      return Number.isNaN(n) ? str : n;
    }
    if (seen.has(ref)) return "#CYCLE!";
    seen.add(ref);
    const expr = str.slice(1).trim();

    // Functions: SUM, AVG, MIN, MAX, COUNT
    const fnMatch = /^(SUM|AVG|AVERAGE|MIN|MAX|COUNT)\(([^)]+)\)$/i.exec(expr);
    if (fnMatch) {
      const fn = fnMatch[1].toUpperCase();
      const parts = fnMatch[2].split(",").map((s) => s.trim());
      const vals = [];
      for (const p of parts) {
        if (p.includes(":")) {
          const [s, e] = p.split(":");
          for (const r of expandRange(s, e)) {
            const v = evalCell(cells, r, new Set(seen));
            if (typeof v === "number") vals.push(v);
          }
        } else {
          const v = evalCell(cells, p.toUpperCase(), new Set(seen));
          if (typeof v === "number") vals.push(v);
        }
      }
      if (fn === "COUNT") return vals.length;
      if (!vals.length) return 0;
      if (fn === "SUM") return vals.reduce((a, b) => a + b, 0);
      if (fn === "AVG" || fn === "AVERAGE") return vals.reduce((a, b) => a + b, 0) / vals.length;
      if (fn === "MIN") return Math.min(...vals);
      if (fn === "MAX") return Math.max(...vals);
    }

    // IF(cond, t, f)
    const ifMatch = /^IF\(([^,]+),([^,]+),([^)]+)\)$/i.exec(expr);
    if (ifMatch) {
      const cond = evalArithmetic(cells, ifMatch[1], seen);
      return cond ? evalArithmetic(cells, ifMatch[2], seen) : evalArithmetic(cells, ifMatch[3], seen);
    }

    return evalArithmetic(cells, expr, seen);
  }

  function evalArithmetic(cells, expr, seen) {
    try {
      const replaced = expr.replace(/\b([A-Z]+\d+)\b/gi, (_, r) => {
        const v = evalCell(cells, r.toUpperCase(), new Set(seen));
        return typeof v === "number" ? String(v) : "0";
      });
      if (!/^[0-9+\-*/().<>=!\s]+$/.test(replaced)) return "#ERR";
      // Safe arithmetic evaluation via Function on validated numeric/operator characters only
      const res = Function(`"use strict"; return (${replaced});`)();
      return typeof res === "number" && !Number.isFinite(res) ? "#DIV/0!" : res;
    } catch (_) {
      return "#ERR";
    }
  }

  function renderSheet() {
    const f = getFile(state.activeSheetId);
    if (!f) return;
    const tbl = $("#sheet-grid");
    let html = "<thead><tr><th class='row-hdr'>#</th>";
    for (let c = 0; c < f.cols; c++) html += `<th>${colLabel(c)}</th>`;
    html += "</tr></thead><tbody>";
    for (let r = 1; r <= f.rows; r++) {
      html += `<tr><th class="row-hdr">${r}</th>`;
      for (let c = 0; c < f.cols; c++) {
        const ref = colLabel(c) + r;
        const val = evalCell(f.cells, ref);
        const sel = ref === selectedCell ? "selected" : "";
        html += `<td data-ref="${ref}" class="${sel}" title="${escapeHtml(f.cells[ref] || "")}">${escapeHtml(val)}</td>`;
      }
      html += "</tr>";
    }
    html += "</tbody>";
    tbl.innerHTML = html;

    $("#sheet-cell-ref").textContent = selectedCell;
    $("#sheet-formula-input").value = f.cells[selectedCell] || "";
    $("#status-detail").textContent = `${selectedCell}: ${f.cells[selectedCell] || "(empty)"}`;

    $$("#sheet-grid td").forEach((td) => {
      td.addEventListener("click", () => {
        selectedCell = td.dataset.ref;
        renderSheet();
        $("#sheet-formula-input").focus();
      });
    });
  }

  // Slides
  function renderSlides() {
    const f = getFile(state.activeSlideDeckId);
    if (!f || !f.slides.length) return;
    if (activeSlideIdx >= f.slides.length) activeSlideIdx = f.slides.length - 1;
    const s = f.slides[activeSlideIdx];

    $("#slide-thumbs").innerHTML = f.slides.map((sl, idx) => `
      <div class="slide-thumb ${idx === activeSlideIdx ? "active" : ""}" data-sidx="${idx}">
        <strong>#${idx + 1}</strong> ${escapeHtml(sl.title || "Untitled")}
      </div>
    `).join("");
    $$(".slide-thumb").forEach((el) => el.addEventListener("click", () => {
      activeSlideIdx = Number(el.dataset.sidx);
      renderSlides();
    }));

    $("#slide-layout").value = s.layout || "content";
    $("#slide-title-input").value = s.title || "";
    $("#slide-body-input").value = s.body || "";
    $("#slide-notes-input").value = s.notes || "";
    $("#status-detail").textContent = `Slide ${activeSlideIdx + 1} of ${f.slides.length}`;
  }

  // Kanban
  function renderKanban() {
    const cols = ["Backlog", "In Progress", "Review", "Done"];
    const board = $("#kanban-board");
    board.innerHTML = cols.map((col) => {
      const cards = state.kanban.filter((t) => t.status === col);
      return `
        <div class="board-col">
          <div class="board-col-hdr"><span>${col}</span><span>${cards.length}</span></div>
          ${cards.map((t) => `
            <div class="board-card">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="badge ${t.priority}">${t.priority}</span>
                <small class="muted">${t.due || ""}</small>
              </div>
              <strong>${escapeHtml(t.title)}</strong>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${cols.filter((c) => c !== col).map((c) => `<button class="rbtn" data-kmove="${t.id}" data-to="${c}">→ ${c}</button>`).join("")}
                <button class="rbtn" data-kdel="${t.id}">✕</button>
              </div>
            </div>
          `).join("")}
        </div>
      `;
    }).join("");

    $$("[data-kmove]").forEach((b) => b.addEventListener("click", () => {
      const item = state.kanban.find((x) => x.id === b.dataset.kmove);
      if (item) { item.status = b.dataset.to; renderKanban(); scheduleSave(); }
    }));
    $$("[data-kdel]").forEach((b) => b.addEventListener("click", () => {
      state.kanban = state.kanban.filter((x) => x.id !== b.dataset.kdel);
      renderKanban();
      scheduleSave();
    }));
    $("#status-detail").textContent = `${state.kanban.length} tasks`;
  }

  // CRM
  function renderCrm() {
    const stages = ["Lead", "Qualified", "Proposal", "Negotiation", "Closed Won"];
    const total = state.crm.reduce((s, d) => s + Number(d.value || 0), 0);
    $("#crm-pipeline-total").textContent = `Pipeline: $${total.toLocaleString()}`;

    $("#crm-board").innerHTML = stages.map((st) => {
      const deals = state.crm.filter((d) => d.stage === st);
      const stSum = deals.reduce((s, d) => s + Number(d.value || 0), 0);
      return `
        <div class="board-col">
          <div class="board-col-hdr"><span>${st}</span><span>$${stSum.toLocaleString()}</span></div>
          ${deals.map((d) => `
            <div class="board-card">
              <strong>${escapeHtml(d.name)}</strong>
              <small class="muted">Contact: ${escapeHtml(d.contact || "—")}</small>
              <div><strong>$${Number(d.value || 0).toLocaleString()}</strong></div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <select class="ribbon-select" data-cstage="${d.id}">
                  ${stages.map((opt) => `<option value="${opt}" ${opt === d.stage ? "selected" : ""}>${opt}</option>`).join("")}
                </select>
                <button class="rbtn" data-cdel="${d.id}">✕</button>
              </div>
            </div>
          `).join("")}
        </div>
      `;
    }).join("");

    $$("[data-cstage]").forEach((sel) => sel.addEventListener("change", () => {
      const deal = state.crm.find((x) => x.id === sel.dataset.cstage);
      if (deal) { deal.stage = sel.value; renderCrm(); scheduleSave(); }
    }));
    $$("[data-cdel]").forEach((b) => b.addEventListener("click", () => {
      state.crm = state.crm.filter((x) => x.id !== b.dataset.cdel);
      renderCrm();
      scheduleSave();
    }));
    $("#status-detail").textContent = `${state.crm.length} deals ($${total.toLocaleString()})`;
  }

  // Invoices
  function renderInvoice() {
    const inv = state.invoice;
    $("#inv-number").value = inv.number;
    $("#inv-from").value = inv.from;
    $("#inv-to").value = inv.to;
    $("#inv-tax-rate").value = inv.taxRate;

    $("#inv-lines").innerHTML = inv.lines.map((ln, idx) => `
      <tr>
        <td><input type="text" data-inv-field="desc" data-idx="${idx}" value="${escapeHtml(ln.desc)}"></td>
        <td><input type="number" min="1" data-inv-field="qty" data-idx="${idx}" value="${ln.qty}"></td>
        <td><input type="number" min="0" step="0.01" data-inv-field="price" data-idx="${idx}" value="${ln.price}"></td>
        <td>$${(Number(ln.qty) * Number(ln.price)).toFixed(2)}</td>
        <td><button class="rbtn" data-inv-del="${idx}">✕</button></td>
      </tr>
    `).join("");

    const sub = inv.lines.reduce((s, ln) => s + Number(ln.qty) * Number(ln.price), 0);
    const tax = sub * (Number(inv.taxRate) / 100);
    $("#inv-subtotal").textContent = `$${sub.toFixed(2)}`;
    $("#inv-tax").textContent = `$${tax.toFixed(2)}`;
    $("#inv-total").textContent = `$${(sub + tax).toFixed(2)}`;
    $("#status-detail").textContent = `${inv.number} • Total $${(sub + tax).toFixed(2)}`;

    $$("[data-inv-field]").forEach((inp) => inp.addEventListener("input", () => {
      const idx = Number(inp.dataset.idx);
      const field = inp.dataset.invField;
      inv.lines[idx][field] = field === "desc" ? inp.value : Number(inp.value || 0);
      renderInvoice();
      scheduleSave();
    }));
    $$("[data-inv-del]").forEach((b) => b.addEventListener("click", () => {
      inv.lines.splice(Number(b.dataset.invDel), 1);
      renderInvoice();
      scheduleSave();
    }));
  }

  // Notes
  function renderNotes() {
    $("#notes-grid").innerHTML = state.notes.map((n) => `
      <div class="note-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <input type="text" data-ntitle="${n.id}" value="${escapeHtml(n.title)}">
          <button class="rbtn" data-ndel="${n.id}">✕</button>
        </div>
        <textarea data-nbody="${n.id}">${escapeHtml(n.body)}</textarea>
      </div>
    `).join("");
    $$("[data-ntitle]").forEach((inp) => inp.addEventListener("input", () => {
      const n = state.notes.find((x) => x.id === inp.dataset.ntitle);
      if (n) { n.title = inp.value; scheduleSave(); }
    }));
    $$("[data-nbody]").forEach((ta) => ta.addEventListener("input", () => {
      const n = state.notes.find((x) => x.id === ta.dataset.nbody);
      if (n) { n.body = ta.value; scheduleSave(); }
    }));
    $$("[data-ndel]").forEach((b) => b.addEventListener("click", () => {
      state.notes = state.notes.filter((x) => x.id !== b.dataset.ndel);
      renderNotes();
      scheduleSave();
    }));
    $("#status-detail").textContent = `${state.notes.length} notes`;
  }

  // Snapshots
  function renderSnapshots() {
    let snaps = [];
    try { snaps = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || "[]"); } catch (_) {}
    $("#recovery-list").innerHTML = snaps.length
      ? snaps.map((s) => `
          <li>
            <div><strong>${escapeHtml(s.label)}</strong><br><small class="muted">${new Date(s.timestamp).toLocaleString()}</small></div>
            <button class="rbtn primary" data-restore-snap="${s.id}">Restore</button>
          </li>
        `).join("")
      : `<li class="muted">No snapshots captured yet.</li>`;
    $$("[data-restore-snap]").forEach((b) => b.addEventListener("click", () => {
      const found = snaps.find((x) => x.id === b.dataset.restoreSnap);
      if (found) {
        state = JSON.parse(found.payload);
        $("#recovery-modal").classList.add("hidden");
        applyTheme();
        switchApp(state.activeApp || "drive");
        scheduleSave("Restored");
      }
    }));
  }

  // Command Palette
  function openCommandPalette() {
    $("#cmd-modal").classList.remove("hidden");
    $("#cmd-input").value = "";
    renderCommands("");
    $("#cmd-input").focus();
  }

  function renderCommands(q) {
    const query = q.trim().toLowerCase();
    const cmds = [
      { label: "Go to Drive / Home", action: () => switchApp("drive") },
      { label: "Go to Docs", action: () => switchApp("docs") },
      { label: "Go to Sheets", action: () => switchApp("sheets") },
      { label: "Go to Slides", action: () => switchApp("slides") },
      { label: "Go to Tasks / Kanban", action: () => switchApp("kanban") },
      { label: "Go to CRM Pipeline", action: () => switchApp("crm") },
      { label: "Go to Invoices", action: () => switchApp("invoices") },
      { label: "Go to Quick Notes", action: () => switchApp("notes") },
      { label: "Go to Design Studio (Vector/SVG)", action: () => switchApp("design") },
      { label: "Go to PDF & E-Sign Studio", action: () => switchApp("pdfsign") },
      { label: "Go to Math & Equation Studio", action: () => switchApp("math") },
      { label: "Go to Base & Forms Studio", action: () => switchApp("forms") },
      { label: "Create New Document", action: () => createItem("doc") },
      { label: "Create New Spreadsheet", action: () => createItem("sheet") },
      { label: "Create New Presentation", action: () => createItem("slide") },
      { label: "Capture Recovery Snapshot", action: () => { captureSnapshot("Command palette snapshot"); $("#recovery-modal").classList.remove("hidden"); } },
      { label: "Toggle Dark / Light Theme", action: toggleTheme },
      ...state.files.map((f) => ({ label: `Open ${f.kind.toUpperCase()}: ${f.title}`, action: () => openFile(f.id) }))
    ].filter((c) => !query || c.label.toLowerCase().includes(query));

    $("#cmd-results").innerHTML = cmds.map((c, i) => `<li data-cmd-idx="${i}"><span>${escapeHtml(c.label)}</span></li>`).join("");
    $$("#cmd-results li").forEach((li) => li.addEventListener("click", () => {
      $("#cmd-modal").classList.add("hidden");
      cmds[Number(li.dataset.cmdIdx)].action();
    }));
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme === "dark" ? "dark" : "light");
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme();
    scheduleSave();
  }

  // Event Wiring
  function bindEvents() {
    $$(".rail-btn").forEach((b) => b.addEventListener("click", () => switchApp(b.dataset.app)));
    $("#btn-launcher").addEventListener("click", () => switchApp("drive"));
    $("#btn-theme").addEventListener("click", toggleTheme);
    $("#btn-cmd-palette").addEventListener("click", openCommandPalette);
    $("#cmd-input").addEventListener("input", (e) => renderCommands(e.target.value));
    $("#cmd-modal").addEventListener("click", (e) => { if (e.target.id === "cmd-modal") e.target.classList.add("hidden"); });

    $("#btn-recovery").addEventListener("click", () => { renderSnapshots(); $("#recovery-modal").classList.remove("hidden"); });
    $("#recovery-close").addEventListener("click", () => $("#recovery-modal").classList.add("hidden"));
    $("#recovery-capture-now").addEventListener("click", () => captureSnapshot("Manual checkpoint"));

    $("#btn-export-ws").addEventListener("click", () => {
      downloadFile(`sigmaos-office-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), "application/json");
    });
    $("#input-import-ws").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      file.text().then((txt) => {
        state = JSON.parse(txt);
        applyTheme();
        switchApp(state.activeApp || "drive");
        scheduleSave("Imported");
      });
    });

    $("#active-doc-title").addEventListener("input", (e) => {
      const id = state.activeApp === "docs" ? state.activeDocId : state.activeApp === "sheets" ? state.activeSheetId : state.activeSlideDeckId;
      const f = getFile(id);
      if (f) { f.title = e.target.value; f.updatedAt = new Date().toISOString(); scheduleSave(); }
    });

    // Drive
    $$("[data-create]").forEach((b) => b.addEventListener("click", () => createItem(b.dataset.create)));
    $("#drive-search").addEventListener("input", renderDrive);
    $$(".pill[data-filter]").forEach((p) => p.addEventListener("click", () => {
      driveFilter = p.dataset.filter;
      $$(".pill[data-filter]").forEach((x) => x.classList.toggle("active", x === p));
      renderDrive();
    }));

    // Docs
    $$(".rbtn[data-cmd]").forEach((b) => b.addEventListener("click", () => {
      document.execCommand(b.dataset.cmd, false, null);
      $("#doc-editor").focus();
    }));
    $("#doc-block-format").addEventListener("change", (e) => {
      document.execCommand("formatBlock", false, e.target.value);
      $("#doc-editor").focus();
    });
    $("#doc-insert-table").addEventListener("click", () => {
      document.execCommand("insertHTML", false, "<table><tr><th>Col 1</th><th>Col 2</th><th>Col 3</th></tr><tr><td>A</td><td>B</td><td>C</td></tr></table>");
    });
    $("#doc-insert-callout").addEventListener("click", () => {
      document.execCommand("insertHTML", false, `<div class="callout-card"><strong>Key Note:</strong> Summarize takeaway here.</div><p></p>`);
    });
    $("#doc-insert-hr").addEventListener("click", () => document.execCommand("insertHorizontalRule", false, null));
    $("#doc-find-btn").addEventListener("click", () => $("#doc-find-bar").classList.toggle("hidden"));
    $("#doc-find-close").addEventListener("click", () => $("#doc-find-bar").classList.add("hidden"));
    $("#doc-replace-all").addEventListener("click", () => {
      const find = $("#doc-find-input").value;
      const rep = $("#doc-replace-input").value;
      if (!find) return;
      const ed = $("#doc-editor");
      ed.innerHTML = ed.innerHTML.split(find).join(escapeHtml(rep));
      const f = getFile(state.activeDocId);
      if (f) { f.content = ed.innerHTML; f.updatedAt = new Date().toISOString(); }
      updateDocStats();
      scheduleSave();
    });
    $("#doc-editor").addEventListener("input", () => {
      const f = getFile(state.activeDocId);
      if (f) { f.content = $("#doc-editor").innerHTML; f.updatedAt = new Date().toISOString(); }
      updateDocStats();
      scheduleSave();
    });
    $("#doc-export-html").addEventListener("click", () => {
      const f = getFile(state.activeDocId);
      if (f) downloadFile(`${f.title || "doc"}.html`, `<!DOCTYPE html><html><meta charset="utf-8"><title>${escapeHtml(f.title)}</title><body>${f.content}</body></html>`, "text/html");
    });
    $("#doc-export-md").addEventListener("click", () => {
      const f = getFile(state.activeDocId);
      if (f) downloadFile(`${f.title || "doc"}.md`, `# ${f.title}\n\n${$("#doc-editor").innerText}`, "text/markdown");
    });
    $("#doc-print").addEventListener("click", () => window.print());

    // Sheets
    $("#sheet-formula-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const f = getFile(state.activeSheetId);
        if (f) {
          f.cells[selectedCell] = e.target.value;
          f.updatedAt = new Date().toISOString();
          renderSheet();
          scheduleSave();
        }
      }
    });
    $("#sheet-add-row").addEventListener("click", () => {
      const f = getFile(state.activeSheetId);
      if (f) { f.rows += 5; renderSheet(); scheduleSave(); }
    });
    $("#sheet-export-csv").addEventListener("click", () => {
      const f = getFile(state.activeSheetId);
      if (!f) return;
      const lines = [];
      for (let r = 1; r <= f.rows; r++) {
        const row = [];
        for (let c = 0; c < f.cols; c++) row.push(`"${String(evalCell(f.cells, colLabel(c) + r)).replace(/"/g, '""')}"`);
        lines.push(row.join(","));
      }
      downloadFile(`${f.title || "sheet"}.csv`, lines.join("\n"), "text/csv");
    });
    $("#sheet-import-csv").addEventListener("change", (e) => {
      const file = e.target.files[0];
      const f = getFile(state.activeSheetId);
      if (!file || !f) return;
      file.text().then((txt) => {
        f.cells = {};
        const rows = txt.split(/\r?\n/);
        f.rows = Math.max(20, rows.length);
        rows.forEach((line, rIdx) => {
          line.split(",").forEach((val, cIdx) => {
            if (cIdx < f.cols && val.trim() !== "") {
              f.cells[colLabel(cIdx) + (rIdx + 1)] = val.replace(/^"|"$/g, "");
            }
          });
        });
        renderSheet();
        scheduleSave();
      });
    });

    // Slides
    $("#slide-add").addEventListener("click", () => {
      const f = getFile(state.activeSlideDeckId);
      if (f) { f.slides.push({ layout: "content", title: "New Slide", body: "• Point 1", notes: "" }); activeSlideIdx = f.slides.length - 1; renderSlides(); scheduleSave(); }
    });
    $("#slide-dup").addEventListener("click", () => {
      const f = getFile(state.activeSlideDeckId);
      if (f) { f.slides.splice(activeSlideIdx + 1, 0, JSON.parse(JSON.stringify(f.slides[activeSlideIdx]))); activeSlideIdx++; renderSlides(); scheduleSave(); }
    });
    $("#slide-del").addEventListener("click", () => {
      const f = getFile(state.activeSlideDeckId);
      if (f && f.slides.length > 1) { f.slides.splice(activeSlideIdx, 1); activeSlideIdx = Math.max(0, activeSlideIdx - 1); renderSlides(); scheduleSave(); }
    });
    const syncSlideField = () => {
      const f = getFile(state.activeSlideDeckId);
      if (!f) return;
      const s = f.slides[activeSlideIdx];
      s.layout = $("#slide-layout").value;
      s.title = $("#slide-title-input").value;
      s.body = $("#slide-body-input").value;
      s.notes = $("#slide-notes-input").value;
      f.updatedAt = new Date().toISOString();
      scheduleSave();
    };
    ["#slide-layout", "#slide-title-input", "#slide-body-input", "#slide-notes-input"].forEach((sel) => $(sel).addEventListener("input", syncSlideField));
    $("#slide-export-html").addEventListener("click", () => {
      const f = getFile(state.activeSlideDeckId);
      if (!f) return;
      const slidesHtml = f.slides.map((s) => `<section style="padding:48px;border-bottom:1px solid #ccc"><h1>${escapeHtml(s.title)}</h1><pre style="font-family:inherit;white-space:pre-wrap">${escapeHtml(s.body)}</pre></section>`).join("");
      downloadFile(`${f.title || "deck"}.html`, `<!DOCTYPE html><html><meta charset="utf-8"><title>${escapeHtml(f.title)}</title><body>${slidesHtml}</body></html>`, "text/html");
    });

    // Presenter
    const showPresenterSlide = () => {
      const f = getFile(state.activeSlideDeckId);
      if (!f) return;
      const s = f.slides[presenterIdx];
      $("#presenter-title").textContent = s.title;
      $("#presenter-body").textContent = s.body;
      $("#presenter-counter").textContent = `${presenterIdx + 1} / ${f.slides.length}`;
    };
    $("#slide-present").addEventListener("click", () => { presenterIdx = activeSlideIdx; $("#presenter-overlay").classList.remove("hidden"); showPresenterSlide(); });
    $("#presenter-exit").addEventListener("click", () => $("#presenter-overlay").classList.add("hidden"));
    $("#presenter-prev").addEventListener("click", () => { if (presenterIdx > 0) { presenterIdx--; showPresenterSlide(); } });
    $("#presenter-next").addEventListener("click", () => {
      const f = getFile(state.activeSlideDeckId);
      if (f && presenterIdx < f.slides.length - 1) { presenterIdx++; showPresenterSlide(); }
    });

    // Kanban
    $("#kanban-add-btn").addEventListener("click", () => {
      const title = $("#kanban-new-title").value.trim();
      if (!title) return;
      state.kanban.push({ id: uid(), title, status: "Backlog", priority: $("#kanban-new-priority").value, due: $("#kanban-new-due").value });
      $("#kanban-new-title").value = "";
      renderKanban();
      scheduleSave();
    });

    // CRM
    $("#crm-add-btn").addEventListener("click", () => {
      const name = $("#crm-deal-name").value.trim();
      if (!name) return;
      state.crm.push({ id: uid(), name, contact: $("#crm-deal-contact").value.trim(), value: Number($("#crm-deal-value").value || 0), stage: $("#crm-deal-stage").value });
      $("#crm-deal-name").value = "";
      renderCrm();
      scheduleSave();
    });

    // Invoices
    $("#inv-add-line").addEventListener("click", () => { state.invoice.lines.push({ desc: "Service item", qty: 1, price: 100 }); renderInvoice(); scheduleSave(); });
    ["#inv-number", "#inv-from", "#inv-to", "#inv-tax-rate"].forEach((sel) => $(sel).addEventListener("input", () => {
      state.invoice.number = $("#inv-number").value;
      state.invoice.from = $("#inv-from").value;
      state.invoice.to = $("#inv-to").value;
      state.invoice.taxRate = Number($("#inv-tax-rate").value || 0);
      renderInvoice();
      scheduleSave();
    }));
    $("#inv-print").addEventListener("click", () => window.print());

    // Notes
    $("#note-add-btn").addEventListener("click", () => { state.notes.unshift({ id: uid(), title: "New Note", body: "" }); renderNotes(); scheduleSave(); });

    // Design Studio (Adobe Illustrator/Express-inspired)
    let designTool = "rect";
    let drawingShape = null;
    $$("[data-tool]").forEach((b) => b.addEventListener("click", () => {
      designTool = b.dataset.tool;
      $$("[data-tool]").forEach((x) => x.classList.toggle("primary", x === b));
    }));
    const svgPt = (e) => {
      const svg = $("#design-svg");
      const r = svg.getBoundingClientRect();
      return {
        x: Math.round(((e.clientX - r.left) / r.width) * 800),
        y: Math.round(((e.clientY - r.top) / r.height) * 500)
      };
    };
    $("#design-svg").addEventListener("mousedown", (e) => {
      const pt = svgPt(e);
      const fill = $("#design-fill").value;
      const stroke = $("#design-stroke").value;
      const strokeWidth = Number($("#design-stroke-w").value || 2);
      if (!state.designShapes) state.designShapes = [];
      if (designTool === "text") {
        const label = window.prompt("Enter vector text:", "SigmaOS") || "";
        if (label) {
          state.designShapes.push({ type: "text", x: pt.x, y: pt.y, text: label, fill, stroke: "none", strokeWidth: 0 });
          renderDesign();
          scheduleSave();
        }
        return;
      }
      if (designTool === "pen") {
        drawingShape = { type: "path", points: [`${pt.x},${pt.y}`], fill: "none", stroke, strokeWidth };
      } else if (designTool === "rect") {
        drawingShape = { type: "rect", x: pt.x, y: pt.y, w: 1, h: 1, startX: pt.x, startY: pt.y, fill, stroke, strokeWidth };
      } else if (designTool === "ellipse") {
        drawingShape = { type: "ellipse", cx: pt.x, cy: pt.y, rx: 1, ry: 1, startX: pt.x, startY: pt.y, fill, stroke, strokeWidth };
      } else if (designTool === "line") {
        drawingShape = { type: "line", x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, fill: "none", stroke, strokeWidth };
      }
      if (drawingShape) state.designShapes.push(drawingShape);
    });
    $("#design-svg").addEventListener("mousemove", (e) => {
      if (!drawingShape) return;
      const pt = svgPt(e);
      if (drawingShape.type === "path") {
        drawingShape.points.push(`${pt.x},${pt.y}`);
      } else if (drawingShape.type === "rect") {
        drawingShape.x = Math.min(drawingShape.startX, pt.x);
        drawingShape.y = Math.min(drawingShape.startY, pt.y);
        drawingShape.w = Math.max(4, Math.abs(pt.x - drawingShape.startX));
        drawingShape.h = Math.max(4, Math.abs(pt.y - drawingShape.startY));
      } else if (drawingShape.type === "ellipse") {
        drawingShape.cx = Math.round((drawingShape.startX + pt.x) / 2);
        drawingShape.cy = Math.round((drawingShape.startY + pt.y) / 2);
        drawingShape.rx = Math.max(4, Math.round(Math.abs(pt.x - drawingShape.startX) / 2));
        drawingShape.ry = Math.max(4, Math.round(Math.abs(pt.y - drawingShape.startY) / 2));
      } else if (drawingShape.type === "line") {
        drawingShape.x2 = pt.x;
        drawingShape.y2 = pt.y;
      }
      renderDesign();
    });
    window.addEventListener("mouseup", () => {
      if (drawingShape) {
        drawingShape = null;
        scheduleSave();
      }
    });
    $("#design-undo").addEventListener("click", () => {
      if (state.designShapes && state.designShapes.length) {
        state.designShapes.pop();
        renderDesign();
        scheduleSave();
      }
    });
    $("#design-clear").addEventListener("click", () => {
      state.designShapes = [];
      renderDesign();
      scheduleSave();
    });
    $("#design-export-svg").addEventListener("click", () => {
      const svg = $("#design-svg");
      downloadFile("sigmaos-design.svg", svg.outerHTML, "image/svg+xml");
    });

    // PDF & E-Sign Studio (Adobe Acrobat/Sign-inspired)
    let signing = false;
    const pad = $("#sign-pad");
    const ctx = pad.getContext("2d");
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
    const padPt = (e) => {
      const r = pad.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * pad.width, y: ((e.clientY - r.top) / r.height) * pad.height };
    };
    pad.addEventListener("mousedown", (e) => { signing = true; const p = padPt(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); });
    pad.addEventListener("mousemove", (e) => { if (!signing) return; const p = padPt(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    window.addEventListener("mouseup", () => { signing = false; });
    $("#sign-clear-pad").addEventListener("click", () => ctx.clearRect(0, 0, pad.width, pad.height));
    $("#sign-apply-typed").addEventListener("click", () => {
      const name = ($("#sign-typed-name").value || "").trim();
      if (!name) return;
      ctx.clearRect(0, 0, pad.width, pad.height);
      ctx.font = "italic 34px Georgia, serif";
      ctx.fillStyle = "#0f172a";
      ctx.fillText(name, 16, 74);
    });
    $("#sign-stamp-doc").addEventListener("click", () => {
      const dataUrl = pad.toDataURL("image/png");
      const role = escapeHtml($("#sign-role").value || "Signer");
      const dateVal = escapeHtml($("#sign-date").value || new Date().toISOString().slice(0, 10));
      const zone = $("#pdfsign-stamps");
      zone.insertAdjacentHTML("beforeend", `<div class="sig-stamp"><img src="${dataUrl}" alt="Signature"><strong>${role}</strong><small class="muted">Signed ${dateVal}</small></div>`);
      state.pdfSignHtml = $("#pdfsign-doc").innerHTML;
      scheduleSave();
    });
    $("#sign-add-checkbox").addEventListener("click", () => {
      $("#pdfsign-doc").insertAdjacentHTML("beforeend", `<p><label><input type="checkbox"> Approved for release</label></p>`);
      state.pdfSignHtml = $("#pdfsign-doc").innerHTML;
      scheduleSave();
    });
    $("#sign-add-initials").addEventListener("click", () => {
      $("#pdfsign-doc").insertAdjacentHTML("beforeend", `<p><strong>Initials:</strong> [ _____ ]</p>`);
      state.pdfSignHtml = $("#pdfsign-doc").innerHTML;
      scheduleSave();
    });
    $("#pdfsign-doc").addEventListener("input", () => {
      state.pdfSignHtml = $("#pdfsign-doc").innerHTML;
      scheduleSave();
    });
    $("#sign-export-html").addEventListener("click", () => {
      downloadFile("signed-document.html", `<!DOCTYPE html><html><meta charset="utf-8"><title>Signed Document</title><body style="font-family:sans-serif;max-width:800px;margin:40px auto">${$("#pdfsign-doc").innerHTML}</body></html>`, "text/html");
    });
    $("#sign-print-pdf").addEventListener("click", () => window.print());

    // Math & Equation Studio (LibreOffice/OpenOffice Math-inspired)
    $$(".math-sym").forEach((b) => b.addEventListener("click", () => {
      const inp = $("#math-input");
      inp.value += b.dataset.sym;
      state.mathExpr = inp.value;
      renderMath();
      scheduleSave();
    }));
    $("#math-input").addEventListener("input", (e) => {
      state.mathExpr = e.target.value;
      renderMath();
      scheduleSave();
    });
    $("#math-export-svg").addEventListener("click", () => {
      const expr = escapeHtml(state.mathExpr || "");
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="140"><rect width="100%" height="100%" fill="#ffffff"/><text x="320" y="78" text-anchor="middle" font-family="Georgia, serif" font-size="28" fill="#0f172a">${expr}</text></svg>`;
      downloadFile("equation.svg", svg, "image/svg+xml");
    });

    // Base & Forms Studio (LibreOffice Base / OnlyOffice Forms-inspired)
    $("#form-add-field").addEventListener("click", () => {
      const name = ($("#form-field-name").value || "").trim();
      const type = $("#form-field-type").value;
      if (!name) return;
      if (!state.formsSchema) state.formsSchema = [];
      if (!state.formsSchema.some((f) => f.name === name)) {
        state.formsSchema.push({ name, type });
        $("#form-field-name").value = "";
        renderForms();
        scheduleSave();
      }
    });
    $("#form-export-csv").addEventListener("click", () => {
      const cols = (state.formsSchema || []).map((f) => f.name);
      const rows = [cols.join(",")];
      for (const rec of state.formsRecords || []) {
        rows.push(cols.map((c) => `"${String(rec[c] || "").replace(/"/g, '""')}"`).join(","));
      }
      downloadFile("base-records.csv", rows.join("\n"), "text/csv");
    });
    $("#form-export-json").addEventListener("click", () => {
      downloadFile("base-records.json", JSON.stringify({ schema: state.formsSchema, records: state.formsRecords }, null, 2), "application/json");
    });

    // Zoom
    $("#zoom-slider").addEventListener("input", (e) => {
      const z = e.target.value;
      $("#zoom-val").textContent = z + "%";
      $(".main-stage").style.zoom = z + "%";
    });

    // Global Keyboard Shortcuts
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCommandPalette();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        captureSnapshot("Manual save (Ctrl+S)");
        scheduleSave("Saved");
      } else if (e.key === "Escape") {
        $("#cmd-modal").classList.add("hidden");
        $("#recovery-modal").classList.add("hidden");
        $("#presenter-overlay").classList.add("hidden");
      } else if (!$("#presenter-overlay").classList.contains("hidden")) {
        if (e.key === "ArrowRight") $("#presenter-next").click();
        if (e.key === "ArrowLeft") $("#presenter-prev").click();
      }
    });
  }

  // Register Service Worker for offline PWA capability
  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        $("#net-status").textContent = "Local Mode";
      });
    }
    window.addEventListener("offline", () => { $("#net-status").textContent = "Offline (Cached)"; });
    window.addEventListener("online", () => { $("#net-status").textContent = "Offline Ready"; });
  }

  function renderDesign() {
    const shapes = state.designShapes || [];
    const svg = $("#design-svg");
    svg.innerHTML = shapes.map((s) => {
      if (s.type === "rect") return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.strokeWidth}"/>`;
      if (s.type === "ellipse") return `<ellipse cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.strokeWidth}"/>`;
      if (s.type === "line") return `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="${s.stroke}" stroke-width="${s.strokeWidth}"/>`;
      if (s.type === "path") return `<polyline fill="none" stroke="${s.stroke}" stroke-width="${s.strokeWidth}" points="${(s.points || []).join(" ")}"/>`;
      if (s.type === "text") return `<text x="${s.x}" y="${s.y}" fill="${s.fill}" font-size="22" font-family="sans-serif">${escapeHtml(s.text)}</text>`;
      return "";
    }).join("");
    $("#design-layer-list").innerHTML = shapes.length
      ? shapes.map((s, i) => `<li><span>#${i + 1} ${s.type}</span><button class="rbtn" data-ldel="${i}">✕</button></li>`).join("")
      : `<li class="muted">Draw on canvas to add layers</li>`;
    $$("[data-ldel]").forEach((b) => b.addEventListener("click", () => {
      state.designShapes.splice(Number(b.dataset.ldel), 1);
      renderDesign();
      scheduleSave();
    }));
    $("#status-detail").textContent = `${shapes.length} vector layers`;
  }

  function renderPdfSign() {
    if (state.pdfSignHtml) {
      $("#pdfsign-doc").innerHTML = state.pdfSignHtml;
    }
    if (!$("#sign-date").value) {
      $("#sign-date").value = new Date().toISOString().slice(0, 10);
    }
    $("#status-detail").textContent = "PDF & E-Sign Studio ready";
  }

  function renderMath() {
    const expr = state.mathExpr || "";
    $("#math-input").value = expr;
    $("#math-preview").textContent = expr || "Type an equation on the left...";
    $("#status-detail").textContent = "Math & Equation Studio";
  }

  function renderForms() {
    const schema = state.formsSchema || [];
    const records = state.formsRecords || [];
    const form = $("#forms-entry-form");
    form.innerHTML = schema.map((f) => `
      <label>${escapeHtml(f.name)}
        <input type="${f.type}" name="${escapeHtml(f.name)}" required>
      </label>
    `).join("") + `<button type="submit" class="rbtn primary">Add Record</button>`;
    form.onsubmit = (e) => {
      e.preventDefault();
      const rec = {};
      schema.forEach((f) => { rec[f.name] = form.elements[f.name].value; });
      if (!state.formsRecords) state.formsRecords = [];
      state.formsRecords.unshift(rec);
      renderForms();
      scheduleSave();
    };

    const tbl = $("#forms-data-table");
    const hdr = `<thead><tr>${schema.map((f) => `<th>${escapeHtml(f.name)}</th>`).join("")}<th>Action</th></tr></thead>`;
    const body = `<tbody>${records.map((r, idx) => `
      <tr>${schema.map((f) => `<td>${escapeHtml(r[f.name] || "")}</td>`).join("")}
      <td><button class="rbtn" data-fdel="${idx}">✕</button></td></tr>
    `).join("")}</tbody>`;
    tbl.innerHTML = hdr + body;
    $$("[data-fdel]").forEach((b) => b.addEventListener("click", () => {
      state.formsRecords.splice(Number(b.dataset.fdel), 1);
      renderForms();
      scheduleSave();
    }));
    $("#status-detail").textContent = `${records.length} database records`;
  }

  // Boot
  applyTheme();
  bindEvents();
  switchApp(state.activeApp || "drive");
  registerServiceWorker();
})();

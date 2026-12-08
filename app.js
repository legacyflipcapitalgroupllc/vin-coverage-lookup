/* ============================================================
   SUPABASE CONFIG — fill these two values in and the app reads
   live from the database. Until then it uses the identical
   sample dataset in sample-data.js.

   Where to find them: Supabase Dashboard → Settings → API
     url     = "Project URL"        e.g. https://abcdefgh.supabase.co
     anonKey = "anon" public key    (safe in front-end code;
               row-level security limits it to read-only SELECT)
   Never put the service_role key here.
   ============================================================ */
const SUPABASE_CONFIG = {
  url: "",      // <-- paste Project URL here
  anonKey: "",  // <-- paste anon public key here
};
/* ============================================================ */

const PRODUCT_DESCRIPTIONS = {
  "Tire & Wheel": "Road-hazard tire replacement and wheel repair, including cosmetic wheel damage.",
  "Service Contract": "Mechanical breakdown coverage beyond the factory warranty — parts and labor.",
  "GAP Coverage": "Pays the difference between the loan balance and the insurance settlement if the car is totaled.",
  "Dent & Ding": "Paintless dent repair for door dings and minor dents, no deductible per visit.",
  "Key Replacement": "Replacement and programming of a lost or damaged key fob.",
  "Appearance Protection": "Interior stains and tears plus exterior paint protection against fading and etching.",
  "Prepaid Maintenance": "Scheduled factory maintenance — oil, filters, inspections — already paid for.",
  "Windshield Protection": "Chip repair and full windshield replacement, including camera recalibration.",
};

const STATUS_LABEL = { active: "Active", expiring_soon: "Expiring soon", expired: "Expired" };
const QUICK_CHIP_VINS = [
  "W1KEG2BB7RA012847", // 2024 EQE 350+ SUV
  "W1NFB4KB8PA654321", // 2023 GLE 350 4MATIC
  "W1NFB5KB1SA287654", // 2025 GLE 450e 4MATIC
  "W1KZF8DB3MA765432", // 2021 E 350
];

let DB = { vehicles: [], coverages: [] };
let currentVin = null;
let currentFilter = "all";

/* ---------- data loading ---------- */

async function loadData() {
  if (SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey) {
    try {
      const headers = {
        apikey: SUPABASE_CONFIG.anonKey,
        Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
      };
      const base = SUPABASE_CONFIG.url.replace(/\/$/, "") + "/rest/v1";
      const [vRes, cRes] = await Promise.all([
        fetch(`${base}/vehicles?select=*&order=year.desc`, { headers }),
        fetch(`${base}/coverages?select=*&order=expiration_date.asc`, { headers }),
      ]);
      if (!vRes.ok || !cRes.ok) throw new Error(`Supabase ${vRes.status}/${cRes.status}`);
      const vehicles = await vRes.json();
      const coverages = await cRes.json();
      if (vehicles.length) return { vehicles, coverages, source: "supabase" };
    } catch (err) {
      console.warn("Supabase read failed, using sample data:", err);
    }
  }
  return { ...window.SAMPLE_DATA, source: "sample" };
}

/* ---------- helpers ---------- */

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function parseDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function fmtDate(iso) {
  return parseDate(iso).toLocaleDateString("en-US",
    { month: "short", day: "numeric", year: "numeric" });
}
function statusOf(cov) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const exp = parseDate(cov.expiration_date);
  if (exp < today) return "expired";
  if ((exp - today) / 86400000 <= 90) return "expiring_soon";
  return "active";
}
function daysLeft(cov) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((parseDate(cov.expiration_date) - today) / 86400000);
}
function coveragesFor(vin) {
  return DB.coverages
    .filter((c) => c.vin === vin)
    .map((c) => ({ ...c, liveStatus: statusOf(c) }))
    .sort((a, b) => a.expiration_date.localeCompare(b.expiration_date));
}
function vehicleName(v) { return `${v.year} ${v.make} ${v.model}`; }

/* ---------- rendering ---------- */

function renderChips() {
  $("#chips").innerHTML = QUICK_CHIP_VINS.map((vin) => {
    const v = DB.vehicles.find((x) => x.vin === vin);
    if (!v) return "";
    return `<button type="button" class="chip" data-vin="${v.vin}">${v.year} ${esc(v.model)}<span class="sfx">…${v.vin.slice(-6)}</span></button>`;
  }).join("");
}

function renderFleet() {
  $("#fleet").innerHTML = DB.vehicles.map((v) => {
    const covs = coveragesFor(v.vin);
    const inForce = covs.filter((c) => c.liveStatus !== "expired").length;
    const expiring = covs.filter((c) => c.liveStatus === "expiring_soon").length;
    const expired = covs.filter((c) => c.liveStatus === "expired").length;
    return `<button type="button" class="fleet-btn${v.vin === currentVin ? " selected" : ""}" data-vin="${v.vin}">
      <div class="fleet-name">${v.year} ${esc(v.model)}</div>
      <div class="fleet-vin">${v.vin}</div>
      <div class="fleet-pills">
        <span class="fleet-pill in-force">${inForce} in force</span>
        ${expiring ? `<span class="fleet-pill expiring">${expiring} expiring</span>` : ""}
        ${expired ? `<span class="fleet-pill expired">${expired} expired</span>` : ""}
      </div>
    </button>`;
  }).join("");
}

function coverageCard(c, i) {
  const days = daysLeft(c);
  const start = parseDate(c.start_date), exp = parseDate(c.expiration_date);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const pct = Math.min(100, Math.max(0,
    ((today - start) / (exp - start)) * 100));
  const note = c.liveStatus === "expired"
    ? `Expired ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago · purchased ${fmtDate(c.start_date)}`
    : days === 0
      ? `Expires today · purchased ${fmtDate(c.start_date)}`
      : `${days} days of coverage left · purchased ${fmtDate(c.start_date)}`;
  return `<article class="coverage-card" style="animation-delay:${i * 45}ms">
    <div class="card-top">
      <div>
        <h3>${esc(c.product_type)}</h3>
        <div class="issuer">${esc(c.issuer)}</div>
      </div>
      <span class="status-pill status-${c.liveStatus}">${STATUS_LABEL[c.liveStatus]}</span>
    </div>
    <p class="desc">${esc(PRODUCT_DESCRIPTIONS[c.product_type] || "")}</p>
    <dl class="facts">
      <div><dt>Expires</dt><dd>${fmtDate(c.expiration_date)}</dd></div>
      <div><dt>Mileage limit</dt><dd>${esc(c.mileage_limit || "—")}</dd></div>
      <div><dt>Deductible</dt><dd>${esc(c.deductible || "—")}</dd></div>
      <div><dt>Contract</dt><dd class="mono">${esc(c.contract_number)}</dd></div>
    </dl>
    <div class="term-bar"><div class="term-fill ${c.liveStatus}" style="width:${pct}%"></div></div>
    <p class="term-note">${note}</p>
  </article>`;
}

function renderResult(v, lookupMs) {
  currentVin = v.vin;
  const covs = coveragesFor(v.vin);
  const inForce = covs.filter((c) => c.liveStatus !== "expired");
  const expiring = covs.filter((c) => c.liveStatus === "expiring_soon");
  const expired = covs.filter((c) => c.liveStatus === "expired");
  const next = inForce[0];
  const issuers = new Set(covs.map((c) => c.issuer)).size;
  const shown = currentFilter === "all" ? covs
    : covs.filter((c) => c.liveStatus === currentFilter);

  const filterBtn = (key, label, n) =>
    `<button type="button" class="filter-btn${currentFilter === key ? " active" : ""}" data-filter="${key}">${label} (${n})</button>`;

  $("#result").innerHTML = `<div class="result-card">
    <div class="result-head">
      <div>
        <h2>${esc(vehicleName(v))}</h2>
        <div class="result-vin">VIN ${v.vin}</div>
      </div>
      <div class="lookup-time">
        <strong>${lookupMs.toFixed(1)} ms</strong>
        <span>lookup to full record</span>
      </div>
    </div>
    <p class="meta-line">
      Trim <strong>${esc(v.trim || "—")}</strong> · Color <strong>${esc(v.color || "—")}</strong> ·
      Odometer <strong>${v.odometer_miles != null ? v.odometer_miles.toLocaleString() + " mi" : "—"}</strong> ·
      Sold by <strong>${esc(v.sold_by || "—")}</strong> · ${esc(v.owner_name || "")}
    </p>
    <div class="source-pills">
      <span class="source-pill">✓ F&amp;I capture at sale</span>
      <span class="source-pill">✓ OEM vehicle record</span>
      <span class="source-pill">✓ ${issuers} issuers reconciled</span>
      <span class="source-pill">✓ Dealer-group record</span>
    </div>
    <div class="summary-stats">
      <div class="stat-card"><strong>${inForce.length}</strong><span>products in force</span></div>
      <div class="stat-card"><strong>${expiring.length}</strong><span>expiring within 90 days</span></div>
      <div class="stat-card"><strong>${expired.length}</strong><span>expired</span></div>
      <div class="stat-card next"><strong>${next ? fmtDate(next.expiration_date) : "—"}</strong>
        <span>next expiration${next ? " · " + esc(next.product_type) : ""}</span></div>
    </div>
    <div class="filters">
      <span class="show-label">Show:</span>
      ${filterBtn("all", "All products", covs.length)}
      ${filterBtn("active", "Active", covs.filter((c) => c.liveStatus === "active").length)}
      ${filterBtn("expiring_soon", "Expiring soon", expiring.length)}
      ${filterBtn("expired", "Expired", expired.length)}
      <button type="button" class="copy-btn" id="copy-btn">Copy coverage summary</button>
    </div>
    ${shown.length
      ? `<div class="coverage-grid">${shown.map(coverageCard).join("")}</div>`
      : `<p class="empty-note">No products in this group for this vehicle.</p>`}
  </div>`;

  document.querySelectorAll(".filter-btn").forEach((b) =>
    b.addEventListener("click", () => { currentFilter = b.dataset.filter; renderResult(v, lookupMs); }));
  $("#copy-btn").addEventListener("click", () => copySummary(v, covs));
  renderFleet();
}

function copySummary(v, covs) {
  const lines = [
    `${vehicleName(v)} — VIN ${v.vin}`,
    ...covs.map((c) =>
      `${c.product_type} (${c.issuer}): ${STATUS_LABEL[c.liveStatus]}, expires ${fmtDate(c.expiration_date)}, contract ${c.contract_number}`),
  ];
  navigator.clipboard.writeText(lines.join("\n")).then(() => {
    const toast = $("#toast");
    toast.hidden = false;
    setTimeout(() => { toast.hidden = true; }, 2200);
  });
}

/* ---------- lookup ---------- */

function showError(msg) {
  const el = $("#search-error");
  el.textContent = msg || "";
  el.hidden = !msg;
}

function lookup(rawQuery) {
  const q = (rawQuery || "").trim().toUpperCase();
  if (!q) return showError("Type a VIN first — or tap one of the sample vehicles below.");
  if (/[IOQ]/.test(q)) return showError("VINs never use the letters I, O, or Q — check for a 1 or 0 instead.");
  if (q.length < 6) return showError("Enter the full 17-character VIN, or at least its last 6 characters.");
  const t0 = performance.now();
  const v = DB.vehicles.find((x) => x.vin === q || x.vin.endsWith(q));
  if (!v) return showError(`No sample record for “${q}”. In production this VIN would resolve from its F&I capture; here, try one of the ${DB.vehicles.length} sample vehicles.`);
  showError("");
  currentFilter = "all";
  renderResult(v, Math.max(performance.now() - t0, 0.1));
  $("#result").scrollIntoView({ behavior: "smooth", block: "start" });
}

function lookupByVin(vin) {
  $("#vin-input").value = vin;
  updateCount();
  hideSuggestions();
  lookup(vin);
}

/* ---------- search input ---------- */

const input = $("#vin-input");
function updateCount() { $("#char-count").textContent = `${input.value.length}/17`; }
function hideSuggestions() { $("#suggestions").hidden = true; }

input.addEventListener("input", () => {
  input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  updateCount();
  showError("");
  const q = input.value;
  const box = $("#suggestions");
  if (q.length < 4) return hideSuggestions();
  const matches = DB.vehicles.filter((v) => v.vin.includes(q)).slice(0, 5);
  if (!matches.length) return hideSuggestions();
  box.innerHTML = matches.map((v) =>
    `<li data-vin="${v.vin}"><span>${v.year} ${esc(v.model)}</span><span class="sfx">…${v.vin.slice(-8)}</span></li>`).join("");
  box.hidden = false;
  box.querySelectorAll("li").forEach((li) =>
    li.addEventListener("click", () => lookupByVin(li.dataset.vin)));
});
input.addEventListener("keydown", (e) => { if (e.key === "Enter") lookup(input.value); });
document.addEventListener("click", (e) => {
  if (!e.target.closest(".input-wrap")) hideSuggestions();
});
$("#lookup-btn").addEventListener("click", () => lookup(input.value));
document.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip, .fleet-btn");
  if (chip) lookupByVin(chip.dataset.vin);
});

/* ---------- boot ---------- */

(async function init() {
  DB = await loadData();
  $("#stat-vehicles").textContent = DB.vehicles.length;
  renderChips();
  renderFleet();
  const first = DB.vehicles.find((v) => v.vin === QUICK_CHIP_VINS[0]) || DB.vehicles[0];
  if (first) {
    const t0 = performance.now();
    renderResult(first, Math.max(performance.now() - t0, 0.1));
  }
})();

// Purpose: Playground logic: runs the real india-pii-guard build in the browser and redraws the
//   masked text, vault and round trip on every keystroke.
import { DETECTOR_NAMES, mask, unmask } from "./india-pii-guard.js";

const LABELS = { aadhaar: "Aadhaar", gstin: "GSTIN", pan: "PAN", passport: "Passport", phone: "Mobile", email: "Email", ifsc: "IFSC" };

// Synthetic data only.
const PRESETS = {
  "Loan support ticket":
    "Hi, I'm Ravi. My loan application is stuck.\nPAN ABCPE1234F, Aadhaar 2345 6789 0124.\nPlease call +91 98765 43210 or mail ravi.kumar@example.com.\nSalary account branch: HDFC0001234.",
  "Hindi chat, Devanagari digits": "नमस्ते, मेरा आधार २३४५ ६७८९ ०१२४ है और फ़ोन ९८७६५ ४३२१०।\nPAN: abcpe1234f",
  "Invoice with GSTIN":
    "Invoice to: Ravi Traders, GSTIN 27ABCPE1234F1ZB\nPAN on record: ABCPE1234F\nRemit to IFSC SBIN0005943",
  "Copied from a PDF": "Applicant Aadhaar: 2345 6789 0124\nAlt. Aadhaar: 2345  6789  0124\nMobile: 0091 98765 43210",
  "Look-alikes left alone":
    "Order 2026-11-28, amount Rs. 6,00,000, pincode 400001.\nTxn 9234567890124 (13 digits), ref 234567890125 (bad checksum).\nCode ABCDE1234F (D is not a PAN holder type).",
};

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const TOKEN = /\[[A-Z]+_\d+\]/g;
let previous = new Set();
let lastAutoReply = "";
let vault = null;

$("detectors").insertAdjacentHTML(
  "beforeend",
  DETECTOR_NAMES.map(
    (n) => `<label class="chip"><input type="checkbox" id="d-${n}" value="${n}" checked>${LABELS[n] ?? n}</label>`,
  ).join(""),
);
$("preset").innerHTML =
  `<option value="">Load an example</option>` + Object.keys(PRESETS).map((k) => `<option>${esc(k)}</option>`).join("");
$("input").value = PRESETS["Loan support ticket"];

function sealed(text, fresh) {
  return esc(text).replace(TOKEN, (t) => `<mark class="${fresh.has(t) ? "new" : ""}">${t}</mark>`);
}

function sampleReply(masked) {
  const t = [...new Set(masked.match(TOKEN) ?? [])];
  if (!t.length) return "Nothing sensitive was found, so the model saw the text as written.";
  const pick = (p) => t.find((x) => x.startsWith(`[${p}_`));
  const parts = [
    pick("PAN") && `PAN ${pick("PAN")}`,
    pick("AADHAAR") && `Aadhaar ${pick("AADHAAR")}`,
    pick("GSTIN") && `GSTIN ${pick("GSTIN")}`,
  ].filter(Boolean);
  const contact = [pick("PHONE"), pick("EMAIL")].filter(Boolean).join(" or ");
  return (
    `Verified ${parts.join(", ") || t[0]}.` +
    (contact ? ` We will contact the customer on ${contact}.` : "") +
    (pick("IFSC") ? ` Payout to branch ${pick("IFSC")}.` : "")
  );
}

function render() {
  const only = DETECTOR_NAMES.filter((n) => $(`d-${n}`).checked);
  if (!only.length) {
    $("masked").innerHTML = `<span class="warn">Pick at least one identifier to mask.</span>`;
    $("vault").innerHTML = "";
    $("nFound").textContent = $("nTypes").textContent = "0";
    vault = null;
    renderUnmask();
    return;
  }
  const result = mask($("input").value, { only });
  vault = result.vault;
  const tokens = new Set(result.text.match(TOKEN) ?? []);
  const fresh = new Set([...tokens].filter((t) => !previous.has(t)));
  previous = tokens;

  $("masked").innerHTML = sealed(result.text, fresh) || `<span class="empty">Nothing to show yet.</span>`;
  const counts = Object.values(result.counts);
  $("nFound").textContent = counts.reduce((a, b) => a + b, 0);
  $("nTypes").textContent = counts.length;

  const rows = Object.entries(vault.toJSON());
  $("vault").innerHTML = rows.length
    ? `<table><thead><tr><th>Placeholder</th><th>Real value</th></tr></thead><tbody>${rows
        .map(([tok, val]) => `<tr><td><code class="tok">${esc(tok)}</code></td><td><code>${esc(val)}</code></td></tr>`)
        .join("")}</tbody></table>`
    : `<p class="empty">No identifiers found in this text.</p>`;

  const reply = $("reply");
  if (!reply.value || reply.value === lastAutoReply) reply.value = lastAutoReply = sampleReply(result.text);
  renderUnmask();
}

function renderUnmask() {
  const reply = $("reply").value;
  $("unmasked").textContent = vault ? unmask(reply, vault) : reply;
}

$("input").addEventListener("input", render);
$("reply").addEventListener("input", renderUnmask);
$("detectors").addEventListener("change", render);
$("preset").addEventListener("change", (e) => {
  if (!e.target.value) return;
  $("input").value = PRESETS[e.target.value];
  $("reply").value = "";
  e.target.value = "";
  render();
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("masked").textContent);
    $("copy").textContent = "Copied";
  } catch {
    $("copy").textContent = "Select and copy";
  }
  setTimeout(() => ($("copy").textContent = "Copy"), 1600);
});

render();

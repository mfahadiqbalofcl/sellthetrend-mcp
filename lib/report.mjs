// Builds the PDF and CSV reports.
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { toNumber } from "./parse.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const web = (url) => (/^https?:\/\//i.test(url || "") ? url : null);
const count = (v) => { const n = toNumber(v); return n === null ? "" : n.toLocaleString("en-US"); };
const sum = (products, key) => products.reduce((total, p) => total + (toNumber(p[key]) ?? 0), 0);
const link = (url, text) => (web(url) ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text));
const short = (url) => { const t = String(url).replace(/^https?:\/\/(www\.)?/, ""); return t.length > 62 ? `${t.slice(0, 60)}...` : t; };
/** Plain text in, with **bold** as the only formatting. */
const prose = (text) => esc(text).split(/\n{2,}/).map((p) => `<p>${p.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")}</p>`).join("");

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font:11.5px/1.5 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#16181a}
h1{font-size:30px;line-height:1.1;letter-spacing:-.02em}
h2{font-size:20px;line-height:1.2;letter-spacing:-.01em}
h3{font-size:12.5px;margin:18px 0 5px}
a{color:#0b5c8a;text-decoration:none}
.sub{color:#555b61;margin-top:6px}
.advice{margin-top:18px;padding:12px 14px;background:#eef3f6}.advice p+p{margin-top:8px}
table{width:100%;border-collapse:collapse;margin-top:6px}
thead{display:table-header-group}tr{break-inside:avoid}
th{text-align:left;font-weight:600;color:#555b61;padding:6px 10px 6px 0;border-bottom:1.5px solid #16181a}
td{padding:6px 10px 6px 0;border-bottom:1px solid #dfe3e6;vertical-align:top}
.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}th:last-child,td:last-child{padding-right:0}
.list{margin-top:22px}
.product{break-before:page}
.head{display:flex;gap:18px;align-items:center}
.head img{width:92px;height:92px;object-fit:cover;flex:none}
dl{display:grid;grid-template-columns:repeat(4,1fr);margin-top:18px;border-top:1.5px solid #16181a}
dl div{padding:9px 10px 9px 0;border-bottom:1px solid #dfe3e6}
dt{color:#555b61}dd{font-size:17px;font-weight:600;letter-spacing:-.01em}
ul{padding-left:16px}li{margin-top:2px}
.note{margin-top:24px;color:#555b61;font-size:10.5px}`;

function productPage(d) {
  const figures = [
    ["Product cost", d.cost], ["Selling price", d.price], ["Left per sale", d.profit],
    ["Margin", d.marginPercent == null ? null : `${d.marginPercent}%`],
    ["Break-even ROAS", d.breakEvenRoas], ["Orders", count(d.orders)], ["Total sales", d.sales], ["Competition", d.competition?.replace(/ \(.*/, "")],
  ].filter(([, v]) => v);
  const trend = [["30 days", d.trend?.d30], ["14 days", d.trend?.d14], ["7 days", d.trend?.d7]].filter(([, v]) => v);
  const t = d.targeting ?? {};
  const audience = [t.gender, t.age, t.occupation].filter(Boolean).join(", ");
  const image = /^https:\/\//.test(d.image || "") ? `<img src="${esc(d.image)}" alt="">` : "";
  return `<section class="product">
<div class="head">${image}<div><h2>${esc(d.name)}</h2>${d.competition ? `<p class="sub">${esc(d.competition.match(/\((.*)\)/)?.[1] ?? d.competition)}</p>` : ""}</div></div>
<dl>${figures.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
${trend.length ? `<h3>Orders lately</h3><p>${trend.map(([k, v]) => `${esc(v)} in ${k}`).join(", ")}</p>` : ""}
${d.insights?.length ? `<h3>What Sell The Trend says</h3><ul>${d.insights.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
${d.stores?.length ? `<h3>Stores selling it</h3><table><thead><tr><th>Store</th><th>Page</th><th class="n">Estimated revenue</th></tr></thead><tbody>${d.stores.map((s) => `<tr><td>${esc(s.name)}</td><td>${link(s.url, short(s.url))}</td><td class="n">${esc(s.revenue ?? "")}</td></tr>`).join("")}</tbody></table>` : ""}
${d.suppliers?.length ? `<h3>Suppliers on AliExpress</h3><ul>${d.suppliers.map((s) => `<li>${link(s.url, s.name || short(s.url))}</li>`).join("")}</ul>` : ""}
${web(d.adLibraryUrl) || t.interests?.length || audience ? `<h3>Ads</h3><ul>
${web(d.adLibraryUrl) ? `<li>${link(d.adLibraryUrl, "Live ads in the Facebook Ad Library")}</li>` : ""}
${t.interests?.length ? `<li>Interests to target: ${t.interests.map(esc).join(", ")}</li>` : ""}
${audience ? `<li>Audience: ${esc(audience)}</li>` : ""}</ul>` : ""}
</section>`;
}

export function reportHtml(keyword, products, { details = [], failed = [], recommendation = "", date = new Date(), sample = false } = {}) {
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const title = keyword.charAt(0).toUpperCase() + keyword.slice(1);
  const rows = products.map((p) => `<tr><td>${esc(p.name)}</td><td class="n">${esc(p.price)}</td><td class="n">${count(p.orders)}</td><td class="n">${esc(p.sales ?? "")}</td></tr>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}: product report</title><style>${CSS}</style></head><body>
<h1>${esc(title)}</h1>
<p class="sub">${products.length} ${products.length === 1 ? "product" : "products"}, ${sum(products, "orders").toLocaleString("en-US")} orders and $${Math.round(sum(products, "sales")).toLocaleString("en-US")} in tracked sales. ${sample ? "Invented sample data" : "Sell The Trend"}, ${day}.</p>
${recommendation ? `<div class="advice">${prose(recommendation)}</div>` : ""}
<table class="list"><thead><tr><th>Product</th><th class="n">Price</th><th class="n">Orders</th><th class="n">Tracked sales</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note">An empty cell means Sell The Trend shows no figure. Sales in other currencies are left out of the total. All figures are the platform's estimates. Margin and break-even ROAS are worked out from cost and price only, so shipping, fees and returns still come off.${failed.length ? ` Details could not be read for: ${failed.map((f) => esc(f.name)).join(", ")}.` : ""}</p>
${details.map(productPage).join("")}
</body></html>`;
}

/** Product names come from the open web, so a cell that a spreadsheet would run as a formula is made plain text. */
const cell = (v) => {
  const s = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function reportCsv(products, details = []) {
  const byName = new Map(details.map((d) => [d.name, d]));
  const head = ["name", "price", "orders", "sales", "cost", "margin_percent", "break_even_roas", "competition", "stores", "suppliers"];
  const rows = products.map((p) => {
    const d = byName.get(p.name);
    return [p.name, p.price, toNumber(p.orders), toNumber(p.sales), d?.cost, d?.marginPercent, d?.breakEvenRoas, d?.competition,
      d?.stores.map((s) => s.url).join(" "), d?.suppliers.map((s) => s.url).join(" ")];
  });
  return `\uFEFF${[head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}

export function reportPath(dir, keyword, ext, now = new Date()) {
  const slug = keyword.normalize("NFKD").replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60) || "report";
  const stamp = now.toISOString().slice(0, 19).replace(/:/g, "").replace("T", "-");
  return path.join(dir, `${slug}-${stamp}.${ext}`);
}

/** Prints in a separate, signed-out browser with scripts off. It may load product photos and nothing else. */
export async function writePdf(html, file) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
    await page.route("**/*", (r) => (r.request().resourceType() === "image" && r.request().url().startsWith("https://") ? r.continue() : r.abort()));
    await page.setContent(html, { waitUntil: "load", timeout: 20_000 }).catch((e) => { if (!/timeout/i.test(e.message)) throw e; });
    await page.pdf({
      path: file, format: "A4", printBackground: true, tagged: true,
      margin: { top: "16mm", right: "15mm", bottom: "18mm", left: "15mm" },
      displayHeaderFooter: true, headerTemplate: "<span></span>",
      footerTemplate: '<div style="width:100%;padding:0 15mm;font:8px Helvetica,Arial,sans-serif;color:#555b61;text-align:right"><span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    });
  } finally {
    await browser.close();
  }
}

export async function writeCsv(csv, file) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, csv);
}

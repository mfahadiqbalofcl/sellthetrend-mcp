import "./no-env.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseProductDetail, parseProducts, pickProducts, toNumber, unitEconomics } from "../lib/parse.mjs";
import { reportCsv, reportHtml, reportPath } from "../lib/report.mjs";
import { onSite, siteUrl } from "../lib/config.mjs";
import { detailOf, products } from "./data.mjs";

const grid = products.map((p) => [p.name, p.price, "Orders", p.orders, p.sales && "Sales", p.sales].filter(Boolean).join("\n")).join("\n");

test("reads every product in the grid once", () => {
  assert.deepEqual(parseProducts(`Menu\nSearch\n${grid}\n${grid}`), products);
  assert.deepEqual(parseProducts("Orders\nSales\nOrders"), []);
});

test("sorts highest first and filters by orders", () => {
  assert.deepEqual(pickProducts(products, { sortBy: "orders", minOrders: 500 }).map((p) => p.name), ["Cable Comb Set", "Folding Desk Riser", "Clip-On Monitor Shelf"]);
  assert.equal(pickProducts(products).at(-1).name, "Magnetic Pen Rest");
  assert.equal(pickProducts(products, { limit: 2 }).length, 2);
});

test("reads numbers, and says null when there is none", () => {
  assert.equal(toNumber("$75,862"), 75862);
  assert.equal(toNumber("$2.75"), 2.75);
  assert.equal(toNumber("Non-USD"), null);
});

test("works out margin and break-even ROAS only from real dollar amounts", () => {
  assert.deepEqual(unitEconomics("$34.00", "$11.00"), { marginPercent: 68, breakEvenRoas: 1.48 });
  for (const [price, cost] of [["Non-USD", "$2"], ["$10", null], ["$5", "$9"]]) assert.equal(unitEconomics(price, cost), null);
});

test("reads a detail window", () => {
  const raw = detailOf("Folding Desk Riser", "$11.00", "$34.00", "$23.00");
  const d = parseProductDetail("Folding Desk Riser", raw.text, raw.links);
  assert.equal(d.cost, "$11.00");
  assert.equal(d.competition, "14% (Low competition)");
  assert.deepEqual(d.trend, { d30: "88", d14: "41", d7: "19" });
  assert.deepEqual(d.stores.map((s) => s.revenue), ["$2,300/m", "$910/m"]);
  assert.deepEqual(d.targeting.interests, ["Home office", "Stationery"]);
  assert.equal(d.insights.length, 2);
  // One store too many: better no revenue than the wrong store's revenue.
  const extra = parseProductDetail("x", raw.text, [...raw.links, { t: "c", h: "https://c.example/products/x" }]);
  assert.ok(extra.stores.every((s) => !s.revenue));
});

test("text from the web cannot add markup, links or formulas to a report", () => {
  const bad = { name: '<img src=x onerror="a">', price: "$1", orders: "1", sales: "$1" };
  const out = reportHtml('"><script>1</script>', [bad], {
    recommendation: "**Good** <b>x</b>",
    details: [{ name: "a", image: 'https://x.example/a.jpg" onload="1', stores: [{ name: "s", url: "javascript:alert(1)" }] }],
  });
  assert.doesNotMatch(out, /<script|<img src=x|href="javascript|" onload="/);
  assert.match(out, /<b>Good<\/b> &#60;b&#62;/);
  const csv = reportCsv([{ ...bad, name: '=HYPERLINK("http://x")' }]);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/x""\)"/);
});

test("report names are safe for any keyword", () => {
  const at = new Date("2027-01-02T03:04:05Z");
  assert.equal(reportPath("/r", "../../Cat Toys!", "pdf", at), "/r/cat-toys-2027-01-02-030405.pdf");
  assert.equal(reportPath("/r", "بلی", "csv", at), "/r/report-2027-01-02-030405.csv");
});

test("only Sell The Trend addresses are allowed", () => {
  assert.equal(siteUrl("/dashboard/desk"), "https://www.sellthetrend.com/dashboard/desk");
  assert.ok(onSite("https://app.sellthetrend.com/x"));
  for (const u of ["https://example.com", "//example.com/x", "http://www.sellthetrend.com", "https://sellthetrend.com.example.com", "https://notsellthetrend.com", "file:///etc/passwd", "javascript:alert(1)"]) assert.throws(() => siteUrl(u), u);
});

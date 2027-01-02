import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, test } from "node:test";
import { setUp } from "./setup.mjs";

let t;
before(async () => { t = await setUp(); await t.connect(); await t.signIn(); });
after(() => t.tearDown());

test("never mixes up two products, and names the one it could not read", { timeout: 60_000 }, async () => {
  const r = await t.call("stt_product_details", { keyword: "desk" });
  assert.deepEqual(r.details.map((d) => [d.name, d.cost]), [["Folding Desk Riser", "$11.00"], ["Cable Comb Set", "$2.00"]]);
  assert.deepEqual(r.failed.map((f) => f.name), ["Clip-On Monitor Shelf"]);
  const one = await t.call("stt_product_details", { keyword: "desk", names: ["No Such Product"] });
  assert.match(one.failed[0].reason, /not on the results page/);
});

test("writes a PDF and a CSV", { timeout: 60_000 }, async () => {
  const pdf = await t.call("stt_research_report", { keyword: "desk", deepCount: 2, recommendation: "Start with the **riser**." });
  assert.equal(pdf.detailPages, 2);
  assert.equal(fs.readFileSync(pdf.file).subarray(0, 5).toString(), "%PDF-");
  const csv = await t.call("stt_research_report", { keyword: "desk", deepCount: 1, format: "csv" });
  assert.match(fs.readFileSync(csv.file, "utf8"), /Folding Desk Riser,\$34\.00,1204,40936,\$11\.00,68,1\.48/);
});

test("explains an empty result", { timeout: 30_000 }, async () => {
  assert.match((await t.call("stt_research", { keyword: "nothing here" })).error, /No products could be read/);
});

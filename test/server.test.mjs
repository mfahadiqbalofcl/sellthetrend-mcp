import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setUp } from "./setup.mjs";

let t;
before(async () => { t = await setUp(); await t.connect(); });
after(() => t.tearDown());

test("lists its tools, and JavaScript is off unless it is asked for", async () => {
  const { tools } = await t.client.listTools();
  assert.equal(tools.length, 11);
  assert.ok(!tools.some((x) => x.name === "stt_evaluate"));
  assert.ok(tools.every((x) => x.annotations.title && x.description));
  assert.equal(tools.find((x) => x.name === "stt_click").annotations.readOnlyHint, false);
});

test("says so when nobody is signed in", async () => {
  assert.match((await t.call("stt_snapshot")).error, /stt_navigate/);
  assert.equal((await t.call("stt_status")).signedIn, false);
  assert.match((await t.call("stt_research", { keyword: "desk" })).error, /Call stt_login/);
  assert.match((await t.call("stt_login")).error, /visible window/);
});

test("signs in and reads a page", async () => {
  await t.signIn();
  assert.equal((await t.call("stt_status")).signedIn, true);
  const desk = await t.call("stt_navigate", { pathOrUrl: "/dashboard/desk" });
  assert.deepEqual(desk.buttons, ["Press me"]);
  await t.call("stt_click", { text: "Press me" });
  assert.deepEqual(await t.call("stt_extract", { selector: "button" }), ["Pressed"]);
  assert.equal((await t.call("stt_screenshot")).mimeType, "image/jpeg");
});

test("refuses other websites, missing pages and human checks", async () => {
  assert.match((await t.call("stt_navigate", { pathOrUrl: "https://example.com" })).error, /only opens pages/);
  assert.match((await t.call("stt_navigate", { pathOrUrl: "/dashboard/gone" })).error, /404/);
  assert.match((await t.call("stt_navigate", { pathOrUrl: "/dashboard/check" })).error, /human check/);
});

test("does not read another website that a page leads to", async () => {
  assert.match((await t.call("stt_navigate", { pathOrUrl: "/dashboard/away" })).error, /another website/);
  assert.match((await t.call("stt_snapshot")).error, /No Sell The Trend page/);
  assert.equal((await t.call("stt_navigate", { pathOrUrl: "/dashboard/away-later" })).text, "Here");
  await new Promise((r) => setTimeout(r, 2000));
  for (const [name, args] of [["stt_snapshot"], ["stt_extract", { selector: "h1" }], ["stt_screenshot"], ["stt_fill", { selector: "[name=email]", value: "x" }]]) {
    assert.match((await t.call(name, args)).error, /No Sell The Trend page/, name);
  }
});

test("waits for the whole grid, then sorts", async () => {
  const r = await t.call("stt_research", { keyword: "desk", sortBy: "orders", limit: 3 });
  assert.equal(r.found, 6);
  assert.deepEqual(r.products.map((p) => p.name), ["Cable Comb Set", "Folding Desk Riser", "Clip-On Monitor Shelf"]);
  assert.match((await t.call("stt_research", { keyword: "desk", minOrders: 9999 })).error, /none has 9999/);
});

test("calls made together take turns", async () => {
  const [a, b] = await Promise.all([t.call("stt_research", { keyword: "desk" }), t.call("stt_navigate", { pathOrUrl: "/dashboard/desk" })]);
  assert.equal(a.found, 6);
  assert.equal(b.text.includes("Desk"), true);
});

test("closes with the client and is still signed in next time", { timeout: 30_000 }, async () => {
  await t.client.close();
  await t.connect({ STT_ALLOW_EVALUATE: "true" });
  assert.equal((await t.call("stt_status")).signedIn, true);
  assert.equal(await t.call("stt_evaluate", { script: "1 + 1" }), 2);
});

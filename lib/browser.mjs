// The one browser window this server drives, and everything that depends on being signed in.
import fs from "node:fs";
import { chromium } from "playwright";
import { config, onSite, searchUrl, siteUrl } from "./config.mjs";
import { hasDetail, parseProductDetail, parseProducts } from "./parse.mjs";

const SIGN_IN = "Not signed in to Sell The Trend. Call stt_login, sign in by hand in the window that opens, then try again.";
const HUMAN_CHECK = "Sell The Trend is asking for a human check. Call stt_login and complete it by hand in the window, then try again.";
const LEFT_SITE = "That page leads to another website, so it was not read.";

let context = null;
let current = null;

export async function openPage() {
  if (!context) {
    fs.mkdirSync(config.profileDir, { recursive: true, mode: 0o700 });
    try {
      context = await chromium.launchPersistentContext(config.profileDir, {
        headless: config.headless,
        viewport: { width: 1366, height: 900 },
        proxy: config.proxy,
      });
    } catch (e) {
      throw new Error(launchHelp(String(e?.message ?? e)));
    }
    context.setDefaultTimeout(20_000);
    context.once("close", () => { context = null; current = null; });
  }
  if (!current || current.isClosed()) current = context.pages()[0] ?? (await context.newPage());
  return current;
}

function launchHelp(message) {
  if (/Executable doesn't exist/i.test(message)) return "The browser is not installed. In the sellthetrend-mcp folder run: npx playwright install chromium";
  if (/ProcessSingleton|already in use|existing browser session|profile.*in use/i.test(message)) return "Another copy of this server has the browser profile open. Close the other AI session, or set STT_DATA_DIR to a different folder for this one.";
  if (/Missing X server|\$DISPLAY/i.test(message)) return "There is no screen to open a window on. Sign-in needs a window, so run this on a computer with a desktop.";
  return `The browser did not start: ${message.split("\n")[0]}`;
}

/** Closing properly is what writes the session to disk, so the next start is still signed in. */
export async function closeBrowser() {
  await context?.close().catch(() => {});
}

const asksHuman = (page) => page.getByText(/verify (that )?you are human/i).first().isVisible().catch(() => false);
const onLogin = async (page) => /\/(login|sign-?in)\b/i.test(new URL(page.url()).pathname) || (await page.locator('input[type="password"]').count()) > 0;

async function signedIn(page) {
  return onSite(page.url()) && !(await onLogin(page)) && !(await asksHuman(page));
}

export async function goTo(page, url) {
  const res = await page.goto(url, { waitUntil: "domcontentloaded" }).catch((e) => {
    throw new Error(`Could not open ${url}: ${String(e.message).split("\n")[0]}`);
  });
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  if (!onSite(page.url())) {
    await page.goto("about:blank").catch(() => {});
    throw new Error(LEFT_SITE);
  }
  if (await onLogin(page)) throw new Error(SIGN_IN);
  if (await asksHuman(page)) throw new Error(HUMAN_CHECK);
  if (res && res.status() >= 400) throw new Error(`Sell The Trend answered ${res.status()} for ${url}.`);
  return page;
}

/** A page for tools that act on what is open now. They never touch other websites. */
export async function openSitePage() {
  const page = await openPage();
  if (!onSite(page.url())) throw new Error("No Sell The Trend page is open. Call stt_navigate first.");
  return page;
}

/** Reads from the open page, and throws the result away if the page moved to another website meanwhile. */
export async function readSite(read) {
  const page = await openSitePage();
  const result = await read(page);
  if (!onSite(page.url())) throw new Error(LEFT_SITE);
  return result;
}

/** Opens a page, unless the person is in the middle of signing in. */
export async function visit(pathOrUrl) {
  const url = siteUrl(pathOrUrl);
  const page = await openPage();
  if (onSite(page.url()) && (await onLogin(page))) throw new Error(SIGN_IN);
  return goTo(page, url);
}

export async function status() {
  const page = await openPage();
  if (!onSite(page.url())) await page.goto(config.dashboardUrl, { waitUntil: "domcontentloaded" }).catch(() => {});
  return { signedIn: await signedIn(page), currentUrl: page.url(), visibleWindow: !config.headless };
}

/** Never types a saved detail into another website: the field is tied to the page that was checked, so filling fails if that page is replaced. */
async function fillOnSite(page, selector, value) {
  const field = await page.locator(selector).first().elementHandle({ timeout: 5_000 });
  if (onSite(await field.evaluate((el) => el.ownerDocument.location.href))) await field.fill(value, { timeout: 5_000 });
}

/** Opens the sign-in page with the saved details filled in. A person completes it. */
export async function login({ hidden = false } = {}) {
  if (config.headless && !hidden) throw new Error("Sign-in needs a visible window. Remove STT_HEADLESS=true from your settings and restart the server.");
  const page = await openPage();
  if (!onSite(page.url()) || !(await onLogin(page))) {
    await page.goto(config.loginUrl, { waitUntil: "domcontentloaded" });
    if (onSite(page.url()) && (await onLogin(page))) {
      for (const [selector, value] of [['input[type="email"], input[name="email"]', config.email], ['input[type="password"]', config.password]]) {
        if (value) await fillOnSite(page, selector, value).catch(() => {});
      }
    }
  }
  await page.bringToFront().catch(() => {});
  const end = Date.now() + config.loginWaitMs;
  while (Date.now() < end) {
    if (page.isClosed()) throw new Error("The window was closed before sign-in finished.");
    if (await signedIn(page).catch(() => false)) return true;
    await page.waitForTimeout(1_000).catch(() => {});
  }
  return false;
}

export const snapshot = () => readSite((page) => page.evaluate(() => {
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  return {
    title: document.title,
    url: location.href,
    text: (document.body?.innerText ?? "").replace(/\n{3,}/g, "\n\n").slice(0, 6000),
    links: [...document.querySelectorAll("a[href]")].map((a) => ({ text: clean(a.innerText), href: a.href })).filter((x) => x.text).slice(0, 60),
    buttons: [...document.querySelectorAll("button,[role=button]")].map((b) => clean(b.innerText)).filter(Boolean).slice(0, 50),
  };
}));

/** Searches NEXUS and waits for the results to stop growing, for up to 15 seconds. */
export async function research(keyword) {
  await visit(searchUrl(keyword));
  let products = [], same = 0;
  for (const end = Date.now() + 15_000; Date.now() < end && same < 2; ) {
    await new Promise((r) => setTimeout(r, 700));
    const now = parseProducts(await readSite((page) => page.evaluate(() => document.body.innerText)));
    same = now.length && now.length === products.length ? same + 1 : 0;
    products = now;
  }
  return products;
}

const MODAL = "#modal-for-product";

/** Opens each product's detail window on the results page that research() left open. */
export async function productDetails(names) {
  const page = await openSitePage();
  const details = [], failed = [];
  for (const name of names) {
    try {
      details.push(await oneDetail(page, name));
    } catch (e) {
      failed.push({ name, reason: String(e.message).split("\n")[0] });
    }
    await closeDetail(page);
  }
  return { details, failed };
}

async function oneDetail(page, name) {
  const modal = page.locator(MODAL);
  // The same window is reused for every product, so wait for its text to change before reading it.
  const before = await modal.textContent({ timeout: 1_000 }).catch(() => "");
  const opened = await page.evaluate((wanted) => {
    const has = (card) => card.innerText.split("\n").some((l) => l.trim().toLowerCase() === wanted);
    for (const a of document.querySelectorAll('a.nexusResearch, a[data-track="product research"]')) {
      const card = a.closest("[class*=product]");
      if (card && has(card)) { a.click(); return true; }
    }
    return false;
  }, name.toLowerCase());
  if (!opened) throw new Error("It is not on the results page.");

  let last = "";
  for (const end = Date.now() + 10_000; ; ) {
    await page.waitForTimeout(400);
    const now = await modal.textContent({ timeout: 1_000 }).catch(() => "");
    if (now !== before && now === last && /Product cost|Selling price/.test(now)) break;
    last = now;
    if (Date.now() > end) throw new Error("Its detail window did not load.");
  }
  const raw = await modal.evaluate((m) => ({
    text: m.innerText,
    images: [...m.querySelectorAll("img")].map((i) => i.src).filter((s) => s.startsWith("https://")),
    links: [...m.querySelectorAll("a[href]")].map((a) => ({ t: a.textContent.replace(/\s+/g, " ").trim(), h: a.href })).filter((x) => /^https?:/.test(x.h)),
  }));
  const detail = parseProductDetail(name, raw.text, raw.links, raw.images);
  if (!hasDetail(detail)) throw new Error("Its detail window had no figures that could be read.");
  return detail;
}

async function closeDetail(page) {
  await page.evaluate((sel) => {
    const m = document.querySelector(sel);
    if (!m) return;
    (m.querySelector('[data-dismiss="modal"]') || m.querySelector(".close"))?.click();
    m.classList.remove("show");
    m.style.display = "none";
    document.querySelectorAll(".modal-backdrop").forEach((b) => b.remove());
  }, MODAL).catch(() => {});
  await page.waitForTimeout(300);
}

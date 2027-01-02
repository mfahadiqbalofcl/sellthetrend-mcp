// Turns the text of a NEXUS page into data. No browser in here, so it can be tested on its own.

/** "$75,862" becomes 75862. Anything without a number becomes null. */
export function toNumber(value) {
  const m = String(value ?? "").replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

const money = (s) => (/^\$\s?\d/.test(s || "") ? s : null);
const lines = (text) => String(text ?? "").split("\n").map((s) => s.trim());

/** The results grid: each card reads name, price, "Orders", a count, "Sales", an amount. */
export function parseProducts(text) {
  const L = lines(text).filter(Boolean);
  const out = new Map();
  for (let i = 2; i < L.length; i++) {
    if (L[i] !== "Orders") continue;
    const price = L[i - 1], name = L[i - 2];
    if (name.length < 3 || name.length > 160 || !(money(price) || price === "Non-USD")) continue;
    let j = i + 1, orders = null, sales = null;
    if (/^[\d,]+$/.test(L[j] || "")) orders = L[j++];
    if (L[j] === "Sales") sales = money(L[j + 1]);
    const key = name.toLowerCase();
    if (!out.has(key)) out.set(key, { name, price, orders, sales });
  }
  return [...out.values()];
}

const by = {
  sales: (p) => toNumber(p.sales) ?? -1,
  orders: (p) => toNumber(p.orders) ?? -1,
  price: (p) => toNumber(p.price) ?? -1,
};

/** Highest first. Products with no figure go last. */
export function pickProducts(products, { sortBy = "sales", minOrders = 0, limit } = {}) {
  return products
    .filter((p) => (toNumber(p.orders) ?? 0) >= minOrders)
    .sort((a, b) => by[sortBy](b) - by[sortBy](a) || by.orders(b) - by.orders(a))
    .slice(0, limit);
}

/** What is left of a sale after the product itself. Shipping, fees and ads still come out of it. */
export function unitEconomics(price, cost) {
  const p = toNumber(price), c = toNumber(cost);
  if (!p || c === null || !money(price) || !money(cost) || c >= p) return null;
  return { marginPercent: Math.round(((p - c) / p) * 100), breakEvenRoas: Math.round((p / (p - c)) * 100) / 100 };
}

const INSIGHT = /^(Low competition|Medium competition|High competition|In a popular niche|Losing interest|Gaining interest|Tight profit margin|Healthy profit margin|Not a new product|New product):/;
const NOT_INTEREST = /Magazines|Jobs|Societies|Public Figures/;

/** One product's detail window. Figures sit above their label, audience details sit below theirs. */
export function parseProductDetail(name, text, links = [], images = []) {
  const L = lines(text).filter(Boolean);
  const above = (label) => { const i = L.indexOf(label); return i > 0 ? L[i - 1] : null; };
  const below = (label) => { const i = L.indexOf(label); return i >= 0 ? L[i + 1] ?? null : null; };

  const c = L.findIndex((l) => /^(Low|Medium|High) competition$/.test(l));
  const from = L.indexOf("Interest"), to = L.indexOf("Audience Details");
  const revenues = L.filter((l) => /\$[\d,]+\/m/.test(l));
  const stores = links
    .filter((x) => /\/products\//.test(x.h) && !/sellthetrend|aliexpress/.test(x.h))
    .map((x) => ({ name: x.t, url: x.h }));
  // The page lists revenue apart from the links. Pair them only when the counts agree.
  if (revenues.length === stores.length) stores.forEach((s, i) => { s.revenue = revenues[i]; });

  const cost = above("Product cost"), price = above("Selling price");
  return {
    name,
    image: images.find((s) => /cdn\.shopify|\.(webp|jpe?g|png)/.test(s) && !/flags|rating|assets\/images|ali\.png/.test(s)) ?? null,
    cost,
    price,
    profit: above("Profit margin"),
    ...(unitEconomics(price, cost) ?? { marginPercent: null, breakEvenRoas: null }),
    orders: above("Orders"),
    sales: above("Total sales"),
    suppliersCount: above("# of suppliers"),
    storesCount: above("# stores selling"),
    competition: c > 0 ? `${L[c - 1]} (${L[c]})` : null,
    insights: L.filter((l) => INSIGHT.test(l)),
    trend: { d30: below("Total last 30 days"), d14: below("Total last 14 days"), d7: below("Total last 7 days") },
    stores,
    suppliers: links.filter((x) => /aliexpress\.com\/item/.test(x.h)).map((x) => ({ name: x.t, url: x.h })),
    adLibraryUrl: links.find((x) => /facebook\.com\/ads\/library/.test(x.h))?.h ?? null,
    targeting: {
      interests: from >= 0 && to > from ? L.slice(from + 1, to).filter((x) => x.length < 30 && !NOT_INTEREST.test(x)).slice(0, 12) : [],
      gender: below("Gender"), age: below("Age"), occupation: below("Occupation"),
    },
  };
}

/** False when the window opened but none of its figures could be read. */
export const hasDetail = (d) => Boolean(d.cost || d.price || d.orders || d.stores.length || d.suppliers.length);

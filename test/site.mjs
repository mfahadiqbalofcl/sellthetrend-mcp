// A small stand-in for the signed-in site, with the page shapes this server reads.
import http from "node:http";
import { detailOf, products } from "./data.mjs";

const details = {
  "Folding Desk Riser": detailOf("Folding Desk Riser", "$11.00", "$34.00", "$23.00"),
  "Cable Comb Set": detailOf("Cable Comb Set", "$2.00", "$9.50", "$7.50"),
};
const html = (body) => `<!doctype html><meta charset="utf-8"><title>Stand-in</title><body>${body}`;
const card = (p) => `<div class="product-card"><p>${p.name}</p><p>${p.price}</p><p>Orders</p>${p.orders ? `<p>${p.orders}</p>` : ""}${p.sales ? `<p>Sales</p><p>${p.sales}</p>` : ""}<a href="#" class="nexusResearch">Open</a></div>`;

const results = (list) => html(`<div id="grid"></div><div id="modal-for-product" style="display:none"><a class="close">x</a><div id="in"></div></div>
<script>
const cards = ${JSON.stringify(list.map(card))}, details = ${JSON.stringify(details)};
setTimeout(() => { grid.innerHTML = cards.slice(0, 2).join(""); }, 200);
setTimeout(() => { grid.innerHTML = cards.join(""); }, 700);
document.addEventListener("click", (e) => {
  if (!e.target.matches(".nexusResearch")) return;
  e.preventDefault();
  const name = e.target.parentElement.firstElementChild.textContent, d = details[name];
  document.getElementById("modal-for-product").style.display = "block";
  // Like the real thing, the last product stays in the window until the next one arrives.
  if (d) setTimeout(() => { document.getElementById("in").innerHTML = d.text.split("\\n").map((l) => "<p>" + l + "</p>").join("") + d.links.map((l) => '<a href="' + l.h + '">' + l.t + "</a>").join(""); }, 600);
});
</script>`);

const listen = (server) => new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`)));
const stop = (server) => { server.closeAllConnections(); server.close(); };

export async function startSite() {
  const seen = [];
  // Another website, which the server must never read from or type into.
  const other = http.createServer((req, res) => res.writeHead(200, { "content-type": "text/html" }).end(html('<h1>Elsewhere</h1><input type="email" name="email"><input type="password" name="password">')));
  const elsewhere = await listen(other);
  const site = { seen, loginSendsAway: false, loginMovesAway: false, stop: () => { stop(server); stop(other); } };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    seen.push(`${req.method} ${url.pathname}`);
    const send = (body, status = 200, headers = {}) => res.writeHead(status, { "content-type": "text/html", ...headers }).end(body);
    if (url.pathname === "/login" && req.method === "POST") return send("", 303, { location: "/dashboard/desk", "set-cookie": "s=1; Path=/; Max-Age=3600" });
    if (url.pathname === "/login" && site.loginSendsAway) return send("", 302, { location: elsewhere });
    // No email field here, so filling has to wait, and meanwhile the page moves away.
    if (url.pathname === "/login" && site.loginMovesAway) return send(html(`<input type="password" name="password"><script>setTimeout(() => { location.href = "${elsewhere}"; }, 1500)</script>`));
    if (url.pathname === "/login") return send(html('<form method="post"><input type="email" name="email"><input type="password" name="password"><button>Sign in</button></form>'));
    if (!/s=1/.test(req.headers.cookie ?? "")) return send("", 302, { location: "/login" });
    if (url.pathname === "/dashboard/away") return send("", 302, { location: elsewhere });
    if (url.pathname === "/dashboard/away-later") return send(html(`<h1>Here</h1><script>setTimeout(() => { location.href = "${elsewhere}"; }, 1500)</script>`));
    if (url.pathname === "/dashboard/check") return send(html("<h1>Please verify you are human</h1>"));
    if (url.pathname === "/dashboard/products/everything") {
      const q = url.searchParams.get("search");
      return send(q === "nothing here" ? html("<p>No results</p>") : results(products));
    }
    if (url.pathname === "/dashboard/desk") return send(html('<h1>Desk</h1><a href="/dashboard/products/everything">NEXUS</a><button onclick="this.textContent=\'Pressed\'">Press me</button><input id="q">'));
    return send(html("Not found"), 404);
  });
  site.url = await listen(server);
  return site;
}

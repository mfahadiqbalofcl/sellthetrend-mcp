// Writes a sample report from invented data: npm run sample
import "./no-env.mjs";
import { parseProductDetail } from "../lib/parse.mjs";
import { reportHtml, writePdf } from "../lib/report.mjs";
import { detailOf, products } from "./data.mjs";

const raw = detailOf("Folding Desk Riser", "$11.00", "$34.00", "$23.00");
const details = [parseProductDetail("Folding Desk Riser", raw.text, raw.links)];
const file = process.argv[2] || "reports/sample.pdf";
await writePdf(reportHtml("desk accessories", products, {
  details, sample: true,
  recommendation: "Start with the **Folding Desk Riser**. It has the highest sales here and keeps $23 per sale before shipping and ads.",
}), file);
console.log(`Saved ${file}`);

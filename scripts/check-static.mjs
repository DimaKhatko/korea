// Checks the built page before a live deploy (see .github/workflows/deploy-live.yml).
// Run after `bun run build`. Exits with 1 and a list of problems when something is off.
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

// Prices, dates and the launch switch come from src/lib/korea.ts, so the check never holds a copy.
const source = read("src/lib/korea.ts");
const constant = (name) =>
  source.match(new RegExp(`export const ${name}(?::[^=]+)? = "?([^";]+)"?;`))?.[1];
const price = constant("PRICE_EUR");
const dates = constant("TRIP_DATES");
const start = constant("START_ISO");
const end = constant("END_ISO");
const launched = constant("LAUNCHED");

const html = read("dist/client/index.html");
const sitemap = read("dist/client/sitemap.xml");
const jsonLdPrice = html.match(/"@type":"Offer","price":"(\d+)"/)?.[1];
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Kyiv",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const checks = {
  "price, dates and launch switch read from src/lib/korea.ts": Boolean(
    price && dates && start && end && launched,
  ),
  [`JSON-LD price is ${price} (got ${jsonLdPrice})`]: jsonLdPrice === price,
  [`price ${price} € is in the page`]: html.includes(`>${price} €<`),
  [`dates ${dates} are in the page`]: html.includes(dates),
  [`JSON-LD dates are ${start} and ${end}`]:
    html.includes(`"startDate":"${start}`) && html.includes(`"endDate":"${end}`),
  "lead form is in the HTML": html.includes('id="lead-phone"'),
  "contract and personal data links":
    new Set(html.match(/drive\.google\.com\/file\/d\/[\w-]+/g)).size >= 2,
  "GTM container": html.includes("GTM-PGJNFD95"),
  "Bing verification meta": html.includes("BF4250F50D78E77F8D1A4C8F71BA2B54"),
  "FAQ markup": html.includes('"@type":"FAQPage"'),
  "page is open for search": launched === "true" && !/content="[^"]*noindex/.test(html),
  [`sitemap has the page with today's date ${today}`]:
    sitemap.includes("<loc>https://korea.pointcamp.com.ua/</loc>") &&
    sitemap.includes(`<lastmod>${today}</lastmod>`),
};

const failed = Object.entries(checks).filter(([, ok]) => !ok);
for (const [name, ok] of Object.entries(checks)) console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
if (failed.length > 0) process.exit(1);
console.log(`static page is ready, Kyiv date ${today}, price ${price}`);

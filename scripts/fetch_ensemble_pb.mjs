// MOBILE SUIT ENSEMBLE Premium Bandai products (EX01 …, option sets) from archived p-bandai.jp
// item pages → data/ensemble/premium-bandai.json, which import_bandai_collectibles.mjs
// (importEnsembleShopLists) reads for the name, price, shipping month and picture.
//
//   node scripts/fetch_ensemble_pb.mjs            (npm run fetch:ensemble-pb)
//
// Run by hand, not daily. The gashapon.jp list (/ensemble/items/pb/) names most EX products by
// number only ("EX46") and p-bandai.jp is geo-blocked (scripts/import_pbandai_wayback.mjs).
// That importer reads the latest capture, which for these pages is often Akamai's bot-check
// wrapper, so it cannot fill them; this script walks each page's captures, newest first, and keeps
// the first one with the product on it. Only links not in the file yet are read; one archive.org
// request at a time, 4 s apart; a 429 waits a minute, three in a row end the run (what was read
// is saved, the next run goes on from there).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseEnsembleShopList, parsePbItemSnapshot } from "./lib/ensemble-shop.mjs";

const OUT_PATH = "data/ensemble/premium-bandai.json";
const LIST_URL = "https://gashapon.jp/ensemble/items/pb/";
const UA = "HobbyAtlasDataBot/1.0 (+https://github.com/mdefitko777/Gunpula)";
const GAP_MS = 4000;
const RATE_LIMIT_WAIT_MS = 60000;
// Compressed capture sizes: the geo-block page is ~2 KB, the bot-check wrapper ~140 KB.
const MIN_CAPTURE = 15000;
const MAX_CAPTURE = 100000;
const MAX_TRIES = 4;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let last = 0;
class RateLimited extends Error {}
async function get(url) {
  for (let attempt = 1; ; attempt += 1) {
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const response = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow", signal: AbortSignal.timeout(60000) });
    if (response.status === 429) {
      if (attempt >= 3) throw new RateLimited(`archive.org answered 429 three times (${url})`);
      await sleep(RATE_LIMIT_WAIT_MS);
      continue;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    return response;
  }
}

async function captures(itemUrl) {
  const query = new URLSearchParams({ url: itemUrl.replace(/^https:\/\//, ""), fl: "timestamp,length", filter: "statuscode:200" });
  const text = await (await get(`https://web.archive.org/cdx/search/cdx?${query}`)).text();
  return text
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter(([timestamp, length]) => timestamp && Number(length) >= MIN_CAPTURE && Number(length) <= MAX_CAPTURE)
    .map(([timestamp]) => timestamp)
    .sort()
    .reverse();
}

async function readItem(itemUrl) {
  const stamps = await captures(itemUrl);
  for (const timestamp of stamps.slice(0, MAX_TRIES)) {
    const response = await get(`https://web.archive.org/web/${timestamp}id_/${itemUrl}`);
    const html = new TextDecoder("shift_jis").decode(Buffer.from(await response.arrayBuffer()));
    const product = parsePbItemSnapshot(html);
    if (product) return { ...product, snapshot: `https://web.archive.org/web/${timestamp}/${itemUrl}` };
  }
  return null;
}

const existing = JSON.parse(await readFile(OUT_PATH, "utf8").catch(() => "null")) || {
  note:
    "MOBILE SUIT ENSEMBLE Premium Bandai products read from archived p-bandai.jp item pages (snapshot = the capture each entry came from). Written by scripts/fetch_ensemble_pb.mjs; import_bandai_collectibles.mjs joins them to the gashapon.jp /ensemble/items/pb/ list by item_url.",
  products: {},
};
const listHtml = await (await get(LIST_URL)).text();
const items = parseEnsembleShopList(listHtml, LIST_URL).filter((item) => /p-bandai\.jp\/item\//.test(item.url));
console.log(`${items.length} Premium Bandai items on ${LIST_URL}; ${Object.keys(existing.products).length} already read.`);
let read = 0;
const missed = [];
for (const item of items) {
  if (existing.products[item.url]) continue;
  try {
    const product = await readItem(item.url);
    if (product) {
      existing.products[item.url] = product;
      read += 1;
      console.log(`  ${item.key}: ${product.name} | ${product.price_jpy ?? "-"} | ${product.release_date ?? "-"}`);
    } else missed.push(item.key);
  } catch (error) {
    missed.push(`${item.key} (${error.message})`);
    if (error instanceof RateLimited) break;
  }
}
existing.products = Object.fromEntries(Object.entries(existing.products).sort(([a], [b]) => a.localeCompare(b)));
await mkdir("data/ensemble", { recursive: true });
await writeFile(OUT_PATH, `${JSON.stringify(existing, null, 2)}\n`, "utf8");
console.log(`read ${read}; no usable capture: ${missed.length ? missed.join(", ") : "none"}`);

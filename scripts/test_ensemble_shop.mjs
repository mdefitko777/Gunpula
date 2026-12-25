// lib/ensemble-shop.mjs and ensembleShopRecords (import_bandai_collectibles.mjs): the gashapon.jp
// Premium Bandai / ガシャポンオンライン lists of MOBILE SUIT ENSEMBLE, one record per product.
//   node scripts/test_ensemble_shop.mjs
import assert from "node:assert/strict";
import { ensembleLine, ensembleTitle, japaneseDate, parseEnsembleShopList, parsePbItemSnapshot } from "./lib/ensemble-shop.mjs";
import { ensembleShopRecords } from "./import_bandai_collectibles.mjs";

const card = (shop, href, thumb, name, period, icons = "") => `<li class="${shop}"><div class="thum"><a href="${href}" target="_blank"><div class="icoCol">${icons}</div>
  <img loading="lazy" src="../../images/items/item_thum_${thumb}.jpg?d=1761012363"></a></div>
  <p class="name">${name}</p><p class="period">${period}</p></li>`;
const pbUrl = "https://gashapon.jp/ensemble/items/pb/";
const onlineUrl = "https://gashapon.jp/ensemble/items/online/";
const pbHtml = `<li class="active"><a href="../../items/pb">pb</a></li><ul>
${card("pb", "https://p-bandai.jp/item/item-1000239348/", "ex56", "機動戦士ガンダム<br>MOBILE SUIT ENSEMBLE EX56<br>ゼウスシルエット", "2025年10月23日より予約開始")}
${card("pb", "https://p-bandai.jp/item/item-1000190847/", "ex46", "機動戦士ガンダム<br>MOBILE SUIT ENSEMBLE EX46", "2023年3月27日より予約開始")}
${card("pb", "https://p-bandai.jp/item/item-1000111111/", "ex06A", "【再販】機動戦士ガンダム<br>MOBILE SUIT ENSEMBLE EX06A", "2020年12月より予約開始")}
${card("pb", "https://p-bandai.jp/item/item-1000222222/", "lwset", "機動戦士ガンダム<br>MOBILE SUIT ENSEMBLE<br>運命&amp;自由 光の翼セット", "2023年10月12日より予約開始")}
</ul>`;
const onlineHtml = `<ul>
${card("gasha", "https://parks2.bandainamco-am.co.jp/item/PRE_4549660588337.html", "gol17", "【再販】機動戦士ガンダム MOBILE SUIT ENSEMBLE 17", "2026年12月24日より予約開始")}
${card("gasha", "https://parks2.bandainamco-am.co.jp/item/PRE_4582770122640.html", "gol23_5", "機動戦士ガンダム<br>MOBILE SUIT ENSEMBLE 23.5", "2026年10月15日より予約開始")}
${card("gasha", "https://parks2.bandainamco-am.co.jp/item/PRE_4582769846588.html", "golmecha2", "機動戦士ガンダム<br>MOBILE SUIT ENSEMBLE<br>ガンダムメカⅡ", "2026年6月25日より予約開始")}
${card("gasha", "https://parks2.bandainamco-am.co.jp/item/PRE_4549660000000.html", "miku", "機動戦士ガンダム<br>MOBILE SUIT ENSEMBLE<br>～初音ミク color Ver.～", "2025年4月25日より予約開始")}
${card("gasha", "https://parks2.bandainamco-am.co.jp/item/PRE_4582770000000.html", "gol_hololive_vol1", "機動戦士ガンダム<br>MOBILE SUIT ENSEMBLE ホロライブプロダクションコラボVol.1", "2026年10月27日より予約開始")}
</ul>`;

assert.equal(japaneseDate("2025年10月23日より予約開始"), "2025-10-23");
assert.equal(japaneseDate("2020年12月より予約開始"), "2020-12");
assert.equal(ensembleLine("MOBILE SUIT ENSEMBLE EX06A"), "MOBILE SUIT ENSEMBLE EX06A");
assert.equal(ensembleLine("MOBILE SUIT ENSEMBLE 31 SPECIAL"), "MOBILE SUIT ENSEMBLE 31 SPECIAL");
assert.equal(ensembleLine("MOBILE SUIT ENSEMBLE 運命&自由 光の翼セット"), null);

const pbCards = parseEnsembleShopList(pbHtml, pbUrl);
assert.equal(pbCards.length, 4, "the menu items are not cards");
assert.deepEqual(pbCards[0], {
  key: "ex56",
  shop: "premium_bandai",
  url: "https://p-bandai.jp/item/item-1000239348/",
  name: "機動戦士ガンダム MOBILE SUIT ENSEMBLE EX56 ゼウスシルエット",
  image_url: "https://gashapon.jp/ensemble/images/items/item_thum_ex56.jpg",
  order_opens_at: "2025-10-23",
  reissue: false,
});
assert.equal(pbCards[2].reissue, true);
assert.equal(pbCards[2].name, "機動戦士ガンダム MOBILE SUIT ENSEMBLE EX06A");
assert.equal(ensembleTitle(pbCards[3].name), "MOBILE SUIT ENSEMBLE 運命&自由 光の翼セット");
// p-bandai page titles carry shop tags and sometimes no space after the number
assert.equal(ensembleTitle("機動戦士ガンダム MOBILE SUIT ENSEMBLE EX33 デスティニーガンダム【再販2024年2月お届け】"), "MOBILE SUIT ENSEMBLE EX33 デスティニーガンダム");
assert.equal(ensembleTitle("【早期購入特典付】MOBILE SUIT ENSEMBLE EX05 ザンネック"), "MOBILE SUIT ENSEMBLE EX05 ザンネック");
assert.equal(ensembleTitle("MOBILE SUIT ENSEMBLE EX07ガンダムDX＆Gファルコンセット"), "MOBILE SUIT ENSEMBLE EX07 ガンダムDX＆Gファルコンセット");
assert.equal(ensembleLine(ensembleTitle("機動戦士ガンダム MOBILE SUIT ENSEMBLE EX31ストライクフリーダムガンダム")), "MOBILE SUIT ENSEMBLE EX31");

// An archived p-bandai.jp page fills the EX set the list names by number only.
const snapshot = `<html><head><title>機動戦士ガンダム MOBILE SUIT ENSEMBLE　EX46　GNアームズ TYPE-E | ガンダムシリーズ | プレミアムバンダイ</title>
<meta property="og:image" content="https://bandai-a.akamaihd.net/bc/img/model/b/1000190847_1.jpg"></head><body>
<p>8,250円（税込）</p><dl><dt>予約受付終了</dt><dd>：2023年5月21日 23時</dd><dt>お届け日</dt><dd>：2023年8月21日発送</dd></dl></body></html>`;
const detail = parsePbItemSnapshot(snapshot);
assert.deepEqual(detail, {
  name: "機動戦士ガンダム MOBILE SUIT ENSEMBLE EX46 GNアームズ TYPE-E",
  price_jpy: 8250,
  release_date: "2023-08",
  image: "https://bandai-a.akamaihd.net/bc/img/model/b/1000190847_1.jpg",
  order_closes_at: "2023-05-21",
});
assert.equal(parsePbItemSnapshot("<title>アクセス制限</title>"), null);
assert.equal(parsePbItemSnapshot("<title>HG 1/144 ガンダム | プレミアムバンダイ</title>"), null, "not an ENSEMBLE page");

const archive = (subline) => ({ kit_id: `mse-x-${subline}`, grade_code: "MSE", subline, source_urls: ["https://gashapon.jp/ensemble/items/detail.php?p=17"] });
const existingKits = [
  archive("MOBILE SUIT ENSEMBLE 17"),
  archive("MOBILE SUIT ENSEMBLE HATSUNEMIKU"),
  { kit_id: "gundam-merch-4582769846588000", grade_code: "MSE", subline: "Gundam Gashapon Merchandise", source_urls: [] },
];
const pb = ensembleShopRecords(pbCards, {
  existingKits,
  pbDetails: { "https://p-bandai.jp/item/item-1000190847/": { ...detail, snapshot: "https://web.archive.org/web/20250720084523/x" } },
  listUrl: pbUrl,
  idPrefix: "mse-pb",
});
assert.deepEqual(pb.map((kit) => kit.kit_id), ["mse-pb-ex56", "mse-pb-ex46", "mse-pb-ex06a", "mse-pb-lwset"]);
const ex46 = pb[1];
assert.equal(ex46.names.ja, "MOBILE SUIT ENSEMBLE EX46 GNアームズ TYPE-E");
assert.equal(ex46.subline, "MOBILE SUIT ENSEMBLE EX46");
assert.equal(ex46.price_jpy, 8250);
assert.equal(ex46.release_date, "2023-08");
assert.equal(ex46.images.box_art_url, "https://bandai-a.akamaihd.net/bc/img/model/b/1000190847_1.jpg");
assert.equal(ex46.is_limited, true);
assert.equal(ex46.is_premium_bandai, true);
assert.equal(ex46.premium_bandai.order_opens_at, "2023-03-27");
assert.equal(pb[0].names.ja, "MOBILE SUIT ENSEMBLE EX56 ゼウスシルエット", "no archived page: the card's name");
assert.equal(pb[0].images.box_art_url, "https://gashapon.jp/ensemble/images/items/item_thum_ex56.jpg");
assert.equal(pb[3].subline, "MOBILE SUIT ENSEMBLE EX", "an option set without a number");

const online = ensembleShopRecords(parseEnsembleShopList(onlineHtml, onlineUrl), { existingKits, listUrl: onlineUrl, idPrefix: "mse-online" });
// 17 and 初音ミク are archive waves; ガンダムメカⅡ is in the catalog by JAN.
assert.deepEqual(online.map((kit) => kit.kit_id), ["mse-online-gol23-5", "mse-online-gol-hololive-vol1"]);
assert.equal(online[0].subline, "MOBILE SUIT ENSEMBLE 23.5");
assert.equal(online[0].jan, "4582770122640");
assert.equal(online[1].subline, "MOBILE SUIT ENSEMBLE ホロライブプロダクションコラボVol.1");
assert.equal(online[1].is_premium_bandai, undefined);

console.log("test_ensemble_shop: ok");

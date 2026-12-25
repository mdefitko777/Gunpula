// MOBILE SUIT ENSEMBLE products sold outside the capsule machines, as gashapon.jp lists them next
// to the archive of numbered waves: /ensemble/items/pb/ (Premium Bandai: EX01 …, option sets)
// and /ensemble/items/online/ (ガシャポンオンライン: PREMIUM 01, 31 SPECIAL, collaborations …).
// Each list card is one product (a set in one box), unlike the archive, which gives one record
// per figure. Also the parser of archived p-bandai.jp item pages (scripts/fetch_ensemble_pb.mjs).

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const decode = (text) =>
  String(text ?? "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name) => ENTITIES[name])
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
const plain = (html) =>
  decode(String(html ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/[\s\u3000]+/g, " ")
    .trim();

/** "2025年10月23日より予約開始" → "2025-10-23"; "2020年12月より" → "2020-12". */
export function japaneseDate(text) {
  const match = /(\d{4})年\s*(\d{1,2})月(?:\s*(\d{1,2})日)?/.exec(String(text ?? ""));
  if (!match) return null;
  const month = `${match[1]}-${match[2].padStart(2, "0")}`;
  return match[3] ? `${month}-${match[3].padStart(2, "0")}` : month;
}

/**
 * The cards of a gashapon.jp /ensemble/items/<shop>/ list:
 * [{ key, shop, url, name, image_url, order_opens_at, reissue }]. key is the thumbnail's name
 * (item_thum_ex56.jpg → "ex56"), the one id every card has.
 */
export function parseEnsembleShopList(html, pageUrl) {
  const cards = [];
  for (const match of String(html).matchAll(/<li class="(pb|gasha)">([\s\S]*?)<\/li>/g)) {
    const block = match[2];
    const thumb = /<img[^>]+src="([^"]*item_thum_([^."?]+)\.\w+)[^"]*"/.exec(block);
    const rawName = /<p class="name">([\s\S]*?)<\/p>/.exec(block)?.[1];
    if (!thumb || !rawName) continue;
    const name = plain(rawName);
    cards.push({
      key: thumb[2].toLowerCase(),
      shop: match[1] === "pb" ? "premium_bandai" : "gashapon_online",
      url: /<a href="(https?:\/\/[^"]+)"/.exec(block)?.[1] || null,
      name: name.replace(/^【再販】\s*/, ""),
      image_url: new URL(thumb[1], pageUrl).href.replace(/\?.*$/, ""),
      order_opens_at: japaneseDate(/<p class="period">([\s\S]*?)<\/p>/.exec(block)?.[1]),
      reissue: /^【再販】/.test(name),
    });
  }
  return cards;
}

/** "機動戦士ガンダム MOBILE SUIT ENSEMBLE EX46 GNアームズ TYPE-E" → "MOBILE SUIT ENSEMBLE EX46 GNアームズ TYPE-E". */
export function ensembleTitle(name) {
  return plain(name)
    // Shop tags are not part of the name: 【再販2024年2月お届け】, 【早期購入特典付】 (the reissue is
    // the card's own flag, the month is release_date)
    .replace(/【[^】]*(?:再販|お届け|発送|特典|予約|受注)[^】]*】/g, " ")
    .replace(/^\s*機動戦士ガンダム\s*/, "")
    .replace(/MOBILE SUIT ENSEMBLE\s*/i, "MOBILE SUIT ENSEMBLE ")
    // "EX07ガンダムDX" → "EX07 ガンダムDX", so the number reads (and ensembleLine finds it)
    .replace(/(MOBILE SUIT ENSEMBLE EX\d+[A-Z]?)(?=[^\sA-Z\d])/, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The line part of a title: "MOBILE SUIT ENSEMBLE EX46 …" → "MOBILE SUIT ENSEMBLE EX46"; a set without a number → "MOBILE SUIT ENSEMBLE EX". */
export function ensembleLine(title) {
  const number = /MOBILE SUIT ENSEMBLE (EX\s*\d+[A-Z]?|PREMIUM\s*\d+|\d+(?:\.\d+)?(?:\s*SPECIAL)?)(?=\s|$)/i.exec(title)?.[1];
  return number ? `MOBILE SUIT ENSEMBLE ${number.replace(/\s+/g, " ").toUpperCase()}` : null;
}

/** An archived p-bandai.jp item page → { name, price_jpy, release_date, image, order_closes_at } or null. */
export function parsePbItemSnapshot(html) {
  if (/アクセス制限|global_newpc/.test(html)) return null;
  const title = plain(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]).split(/\s+\|\s+/)[0];
  if (!/ENSEMBLE|アンサンブル/i.test(title)) return null;
  const text = plain(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " "));
  const price = /([\d,]+)円\s*[（(]税込[）)]/.exec(text)?.[1];
  const image =
    /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] || /(https:\/\/bandai-a\.akamaihd\.net\/bc\/img\/model\/b\/\d+_1\.jpg)/.exec(html)?.[1] || null;
  const ship = /お届け日\s*[：:]\s*([^\s]+)/.exec(text)?.[1];
  return {
    name: title,
    price_jpy: price ? Number(price.replace(/,/g, "")) : null,
    release_date: ship ? japaneseDate(ship)?.slice(0, 7) ?? null : null,
    image,
    order_closes_at: japaneseDate(/予約受付終了\s*[：:]\s*([^\s]+)/.exec(text)?.[1]),
  };
}

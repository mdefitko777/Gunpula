// Korean and Simplified Chinese titles for data/announcements.json (names.ko / names.zh).
//
// Announcement titles are short and built from a few sentence shapes ("「A」「B」ほかの追加予約が
// 本日12月18日11時スタート！", "ＨＧ 1/144 X【再販】【２次：２０２７年５月発送】"), and the products in
// them are mostly in the catalog already. So a title is translated from three parts: product names
// from data/kits.json (names.ko / names.zh, curated there), a word list (data/i18n/announcement-words.json)
// and the sentence shapes below. All or nothing: a title with kana left stays null, so the app never
// shows a half-translated line; those go to the to-do list (scripts/apply_announcement_titles.mjs).
//
// Only the first sentence is translated: what follows ("!上着はクリア成型を使用し…") describes the
// product and is on the page the title opens. 本日 is dropped or replaced by the posting date,
// because a stored title is read days later.

import { TERM_DICT } from "./kana_ko_dict.mjs";
import { loadGlossary, normKey, translateName } from "./zh-names.mjs";

const KANA = /[぀-ヿㇰ-ㇿｦ-ﾟ]/;
const KANJI = /[㐀-䶿一-鿿]/;
const KATAKANA_ONLY = /^[゠-ヿㇰ-ㇿ]+$/;
const HANGUL = /[가-힣]/;
// Brand names written with kanji in Korean too (as in apply_ko_names.mjs)
const BRAND = /ROBOT魂|超合金魂|魂/g;
// Kanji of this data that Simplified Chinese writes differently: one left means the part was not translated
const JAPANESE_KANJI = /[機動戦闘発売販変軍対応黒総剣竜撃専単仮伝鉄閃営業開関連実現様決録語説読書車東楽気図殺駆頭将飛鳥軽陸備讐識残傷]/;

const LINE = /^(?:PG UNLEASHED|PG|MGEX|MGSD|MG|RG|HGUC|HGCE|HGBD:R|HGBF|HG|RE\/100|FULL MECHANICS|ENTRY GRADE|EG|BB戦士(?: LEGENDBB)?|SDガンダム BB戦士)?\s*(?:1\/\d+\s*)?/;

/** Half-width, with "1 / 144" closed up; 「」『』【】 stay. */
export function plain(text) {
  return String(text || "").normalize("NFKC").replace(/(\d)\s*\/\s*(\d)/g, "$1/$2").replace(/\s+/g, " ").trim();
}

/** The same product written by the news site, the shop and the catalog: no scale, spaces, dots or bracket shapes. */
export function productKey(text) {
  return normKey(plain(text).replace(/(^|\s)1\/\d+(?=\s|$)/g, " "))
    .replace(/[〔[［(（〈<＜]/g, "(").replace(/[〕\]］)）〉>＞]/g, ")")
    .replace(/[-‐‑–—−]/g, "").replace(/ⅰ/g, "i").replace(/ver\.?/g, "ver");
}

const clean = { ko: (s) => !KANA.test(s.replace(/[・･]/g, "")) && !KANJI.test(s.replace(BRAND, "")), zh: (s) => !KANA.test(s.replace(/[・･]/g, "")) && !HANGUL.test(s) && !JAPANESE_KANJI.test(s.replace(BRAND, "")) };

/** { full, core }: productKey → catalog name, per language. `core` is the name without its line ("HG"). */
export function productNames(kits, lang) {
  const full = new Map();
  const core = new Map();
  for (const kit of kits) {
    const ja = plain(kit.names?.ja);
    const name = plain(kit.names?.[lang]);
    if (!ja || !name || !KANA.test(ja) && !KANJI.test(ja) || !clean[lang](name) || name === ja) continue;
    const key = productKey(ja);
    if (!full.has(key)) full.set(key, name);
    const jaCore = ja.replace(LINE, "");
    const nameCore = name.replace(LINE, "");
    if (jaCore === ja && nameCore !== name) continue;
    const coreKey = productKey(jaCore);
    if (coreKey.length >= 3 && nameCore && !core.has(coreKey)) core.set(coreKey, nameCore);
  }
  return { full, core };
}

/** The word list, the kana dictionary (ko) or the Chinese glossary (zh) in the shape translateName reads. */
export function titleGlossary(franchise, lang, words) {
  const base = lang === "zh" ? loadGlossary(franchise) : { kata: new Map(), other: new Map(), aliases: new Map(), ownAliases: new Map(), maxKata: 0, maxOther: 0 };
  const put = (ja, value, over) => {
    const key = normKey(ja);
    if (!key || !value) return;
    const map = KATAKANA_ONLY.test(key) ? base.kata : base.other;
    if (over || !map.has(key)) map.set(key, value);
  };
  if (lang === "ko") for (const [ja, ko] of Object.entries(TERM_DICT)) put(ja, ko, false);
  for (const [ja, ko, zh] of words) put(ja, lang === "ko" ? ko : zh, true);
  base.maxKata = Math.max(0, ...[...base.kata.keys()].map((k) => k.length));
  base.maxOther = Math.max(0, ...[...base.other.keys()].map((k) => k.length));
  return base;
}

/** A translator for one franchise and language: product(text) and words(text) return null when anything is left. */
export function makeTranslator({ kits, franchise, lang, words }) {
  const names = productNames(kits, lang);
  const glossary = titleGlossary(franchise, lang, words);
  const spaced = (s) => s.replace(/\s{2,}/g, " ").replace(/\s+([)\]」』】!,])/g, "$1").trim();
  const byWords = (text) => {
    if (!text.trim()) return "";
    const dated = text.replace(new RegExp(DAY, "g"), (...m) => (lang === "ko" && m[2] ? dayText(lang, m) : m[0]));
    const out = spaced(translateName(dated, glossary).zh);
    return clean[lang](out) ? out : null;
  };
  const product = (text) => {
    const name = plain(text);
    const exact = names.full.get(productKey(name));
    if (exact) return /(^|\s)1\/\d+/.test(name) ? exact : exact.replace(/(^|\s)1\/\d+(?=\s|$)/, "$1").replace(/\s{2,}/g, " ").trim();
    const line = LINE.exec(name)[0];
    const core = names.core.get(productKey(name.slice(line.length)));
    if (core) return `${line.trim()} ${core}`.trim();
    return byWords(name);
  };
  // The shortest known word that starts with the last katakana of a cut title
  const known = [...glossary.kata.keys(), ...names.core.keys()].filter((key) => KATAKANA_ONLY.test(key)).sort((a, b) => a.length - b.length);
  const complete = (text) => {
    const tail = normKey(/[゠-ヿ]*$/.exec(text)[0]);
    if (tail.length < 3 || glossary.kata.has(tail)) return text;
    const word = known.find((key) => key.startsWith(tail));
    return word ? text + word.slice(tail.length) : text;
  };
  return { lang, product, words: byWords, complete };
}

// ── dates ────────────────────────────────────────────────────────────────────
const TEN = { 上旬: ["초", "上旬"], 中旬: ["중순", "中旬"], 下旬: ["말", "下旬"] };
const DAY = String.raw`(?:(?:(\d{4})年)?(\d{1,2})月(?:(\d{1,2})日(?:\([月火水木金土日]\))?|(上旬|中旬|下旬))?|(\d{1,2})\/(\d{1,2}))`;
const HOUR = String.raw`(?:\s*(\d{1,2})時)`;

function dayText(lang, m) {
  const [, year, month, day, ten, month2, day2] = m;
  const mm = month || month2;
  const dd = day || day2;
  const k = lang === "ko" ? 0 : 1;
  const y = year ? (k ? `${year}年` : `${year}년 `) : "";
  const tail = ten ? (k ? TEN[ten][1] : ` ${TEN[ten][0]}`) : dd ? (k ? `${dd}日` : ` ${dd}일`) : "";
  return `${y}${mm}${k ? "月" : "월"}${tail}`;
}

function whenText(lang, text, postedAt) {
  const day = new RegExp(DAY).exec(text);
  const hour = new RegExp(HOUR).exec(text);
  const posted = /^(\d{4})-(\d{2})-(\d{2})/.exec(postedAt || "");
  const parts = [];
  if (day) parts.push(dayText(lang, day));
  else if (/本日/.test(text) && posted) parts.push(dayText(lang, [null, null, String(Number(posted[2])), String(Number(posted[3]))]));
  if (hour) parts.push(lang === "ko" ? `${Number(hour[1])}시` : `${Number(hour[1])}点`);
  return parts.join(lang === "ko" ? " " : "");
}

// ── sentence shapes ──────────────────────────────────────────────────────────
const WHEN = String.raw`(?:本日)?\s*(?:${DAY})?${HOUR}?`.replace(/\((?!\?)/g, "(?:");
// [pattern with (subject)(when)…, ko, zh] — tried in order on the title with its quotes taken out
const SHAPES = [
  [new RegExp(String.raw`^(.+?)の?追加予約(?:受付)?が(${WHEN})(?:より)?スタート$`), (s, w) => `${s} 추가 예약, ${w} 시작`, (s, w) => `${s}追加预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)追加予約が(${WHEN})(?:より)?スタート$`), (s, w) => `${s} 추가 예약, ${w} 시작`, (s, w) => `${s}追加预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)の追加予約が(${WHEN})(?:より)?スタート$`), (s, w) => `${s} 추가 예약, ${w} 시작`, (s, w) => `${s}追加预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)(${WHEN})より追加予約(?:受付)?スタート$`), (s, w) => `${s} 추가 예약, ${w} 시작`, (s, w) => `${s}追加预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)(${WHEN})より(?:再販)(?:予約)(?:受付)?(?:開始|スタート)$`), (s, w) => `${s} 재판 예약, ${w} 시작`, (s, w) => `${s}再贩预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)(${WHEN})(?:より)?受注生産予約(?:受付)?(?:開始|スタート)$`), (s, w) => `${s} 주문 생산 예약, ${w} 시작`, (s, w) => `${s}接单生产预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)(${WHEN})(?:より)?2次予約(?:受付)?(?:開始|スタート)$`), (s, w) => `${s} 2차 예약, ${w} 시작`, (s, w) => `${s}第2次预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)(?:が|は)?(${WHEN})(?:より)?(?:取り?扱い?店舗(?:にて|での))?予約(?:受付)?(?:開始|スタート)$`), (s, w) => `${s} 예약, ${w} 시작`, (s, w) => `${s}预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)(${WHEN})\s*お?申し?込み受付(?:開始|スタート)$`), (s, w) => `${s} 예약, ${w} 시작`, (s, w) => `${s}预约，${w}开始`],
  [new RegExp(String.raw`^(.+?)が?、?(${WHEN})に?より?(?:順次)?再(?:販|発売)(?:が)?決定$`), (s, w) => `${s} ${w ? `${w} ` : ""}재판 결정`, (s, w) => `${s}确定${w ? `${w}` : ""}再贩`],
  [new RegExp(String.raw`^(.+?)、?(${WHEN})(?:より)?再(?:販売|販|発売)(?:スタート)?$`), (s, w) => `${s} ${w} 재판`, (s, w) => `${s}${w}再贩`],
  [new RegExp(String.raw`^(.+?)が?、?(${WHEN})(?:より)?発売(?:が)?決定$`), (s, w) => `${s} ${w ? `${w} ` : ""}발매 결정`, (s, w) => `${s}确定${w ? `${w}` : ""}发售`],
  [new RegExp(String.raw`^(.+?)が?、?(${WHEN})(?:より)?順次登場$`), (s, w) => `${s} ${w}부터 차례로 나와요`, (s, w) => `${s}${w}起陆续登场`],
  [new RegExp(String.raw`^(.+?)が?、?(${WHEN})(?:より)?(?:順次)?発売$`), (s, w) => `${s} ${w} 발매`, (s, w) => `${s}${w}发售`],
  [new RegExp(String.raw`^(.+?)より(.+?)が(?:登場|商品化決定)$`), null, null],
  [/^(.+?)が(.+?)(?:に|より)(?:登場|商品化決定)$/, null, null],
  [/^(.+?)が(?:登場|商品化決定)$/, (s) => `${s} 등장`, (s) => `${s}登场`],
];

// Titles that come back every month: the whole sentence, with its numbers
const MONTHS = String.raw`(\d{4})年\s*(\d{1,2})(?:月)?(?:\s*[-~〜]\s*(?:\d{4}年)?(\d{1,2}))?月`;
const SEASONS = { 春: ["봄", "春"], 夏: ["여름", "夏"], 秋: ["가을", "秋"], 冬: ["겨울", "冬"] };
const span = (m, k) => k ? `${m[1]}年${m[2]}${m[3] ? `~${m[3]}` : ""}月` : `${m[1]}년 ${m[2]}${m[3] ? `~${m[3]}` : ""}월`;
const WHOLE = [
  [new RegExp(`^${MONTHS}発売の最新「ガンプラ」ラインナップ$`), (m) => `${span(m, 0)}에 나오는 건프라`, (m) => `${span(m, 1)}发售的最新高达模型`],
  [new RegExp(`^(?:ガンプラ )?${MONTHS}一般店頭発売アイテム$`), (m) => `${span(m, 0)} 일반 매장 발매 상품`, (m) => `${span(m, 1)} 一般店铺发售商品`],
  [new RegExp(`^ガンプラ 一般店頭 ${MONTHS}発売アイテム$`), (m) => `건프라 ${span(m, 0)} 일반 매장 발매 상품`, (m) => `高达模型 ${span(m, 1)} 一般店铺发售商品`],
  [new RegExp(`^${MONTHS}(?:に発売される|発売予定の).*新商品(?:情報)?を掲載$`), (m) => `${span(m, 0)} 발매 예정 신상품`, (m) => `${span(m, 1)}发售预定的新商品`],
  [/^ビルダーズノートにて「ガンプラ再販会議 (\d{4})([春夏秋冬])シーズン 第(\d)回選抜選挙」投票受付中$/,
    (m) => `건프라 재판 회의 ${m[1]} ${SEASONS[m[2]][0]} 제${m[3]}회 선발 투표 진행 중`, (m) => `高达模型再贩会议 ${m[1]}${SEASONS[m[2]][1]} 第${m[3]}次选拔投票进行中`],
];

const TAG_WORDS = {
  再販: ["재판", "再贩"],
  受注生産: ["주문 생산", "接单生产"],
  予約開始: ["예약 시작", "开始预约"],
  明日予約開始: ["내일 예약 시작", "明天开始预约"],
  近日予約開始: ["곧 예약 시작", "近日开始预约"],
  原型公開: ["원형 공개", "原型公开"],
  PB限定: ["PB 한정", "PB限定"],
};

function tagText(lang, tag, t) {
  const k = lang === "ko" ? 0 : 1;
  const ship = /^(?:(\d+)次:)?(\d{4})年(\d{1,2})月発送(?:分)?$/.exec(tag);
  if (ship) {
    const [, round, year, month] = ship;
    return k ? `${round ? `第${round}次 · ` : ""}${year}年${month}月发货` : `${round ? `${round}차 · ` : ""}${year}년 ${month}월 발송`;
  }
  const updated = /^(\d{1,2}\/\d{1,2})更新$/.exec(tag);
  if (updated) return k ? tag : `${updated[1]} 업데이트`;
  const known = TAG_WORDS[tag];
  return known ? known[k] : t.words(tag);
}

/**
 * The title in `t.lang`, or null when a part of it is not covered.
 * @param {string} title names.ja
 * @param {{lang: string, product: Function, words: Function}} t makeTranslator()
 * @param {string} postedAt announced_at, for 「本日」
 */
export function translateTitle(title, t, postedAt = "") {
  // NFKC writes "…" as "..."
  let text = plain(title).replace(/。$/, "!");
  const cut = /\.\.\.$/.test(text);
  if (cut) {
    // The shop's list cut the name after some 15 letters. The last word is completed from the known
    // names ("ウイングガンダムゼ" is ゼロ) or dropped whole: half a word is another product's name.
    let body = text.replace(/\.\.\.$/, "").replace(/【[^】]*$/, "");
    if (/[A-Za-z0-9][….]/.test(plain(title)) && /[^\x00-\x7f][A-Za-z0-9]{1,2}$/.test(body)) body = body.replace(/[A-Za-z0-9]+$/, "");
    const whole = t.complete(body.trim());
    for (const start of whole === body.trim() ? [whole] : [whole, body.trim()]) {
      for (let rest = start; rest.length >= 4; rest = rest.replace(/(?:[゠-ヿ]+|[぀-ゟ]+|[㐀-鿿]+|[A-Za-z0-9]+|.)\s*$/u, "").trim()) {
        const out = translateTitle(rest, t, postedAt);
        if (out) return `${out.replace(/[\s(\[·、,&~]+$/, "")} …`;
        if (start !== body.trim()) break;
      }
    }
    return null;
  }
  // tags: 【再販】 before or after the name
  const tags = [];
  let lead = "";
  text = text.replace(/【([^】]*)】/g, (all, tag, at) => {
    const out = tagText(t.lang, tag.trim(), t);
    if (out === null) return all;
    if (at === 0) lead = `【${out}】`;
    else tags.push(`【${out}】`);
    return " ";
  }).trim();
  if (/【/.test(text)) return null;
  const join = (body) => body && `${lead}${lead && t.lang === "ko" ? " " : ""}${body}${tags.length ? ` ${tags.join("")}` : ""}`.trim();

  const sentence = text.split("!")[0].trim();
  for (const [shape, ko, zh] of WHOLE) {
    const m = shape.exec(sentence);
    if (m) return join((t.lang === "ko" ? ko : zh)(m));
  }
  if (!/[「『!]/.test(text)) {
    const name = t.product(text);
    if (name) return join(name);
  }
  // quotes out, so that a "!" or 「が」 inside a product name is not read as the sentence
  const quotes = [];
  let failed = false;
  const framed = text.replace(/「([^「」]*(?:「[^」]*」[^「」]*)*)」|『([^』]*)』/g, (all, one, two) => {
    const name = one !== undefined ? t.product(one.replace(/[『』]/g, "")) : t.words(two);
    if (name === null) failed = true;
    quotes.push(one !== undefined ? `「${name}」` : `『${name}』`);
    return `\u0001${quotes.length - 1}\u0002`;
  });
  if (failed && !/!/.test(framed)) return null;
  const first = framed.split("!")[0].trim();
  const fill = (s) => s.replace(/\u0001(\d+)\u0002/g, (all, i) => quotes[Number(i)]);
  const part = (s) => {
    // words between the quotes, quotes untouched
    const out = [];
    for (const piece of s.split(/(\u0001\d+\u0002)/)) {
      if (!piece) continue;
      if (piece.startsWith("\u0001")) { out.push(piece); continue; }
      const done = t.words(piece.replace(/^[、,]\s*/, ", "));
      if (done === null) return null;
      out.push(t.lang === "ko" ? ` ${done} ` : done);
    }
    return fill(out.join("")).replace(/외(?=[가-힣])/g, "외 ").replace(/\s{2,}/g, " ").replace(/\s+,/g, ",").replace(/」\s+「/g, "」「").trim();
  };
  const done = (s) => (s && !/null/.test(s) ? join(s) : null);
  for (const [shape, ko, zh] of SHAPES) {
    const m = shape.exec(first);
    if (!m) continue;
    const subject = part(m[1]);
    if (subject === null) continue;
    if (!ko) {
      const second = part(m[2]);
      if (second === null) continue;
      const [line, thing] = shape.source.includes("より(.+?)が") ? [subject, second] : [second, subject];
      const out = done(t.lang === "ko" ? `${thing}, ${line}에 등장` : `${thing}加入 ${line}`);
      if (out) return out;
      continue;
    }
    const when = whenText(t.lang, m[2] || "", postedAt);
    const out = done((t.lang === "ko" ? ko : zh)(subject, when).replace(/,\s*시작$/, " 시작").replace(/，开始$/, "开始").replace(/\s{2,}/g, " "));
    if (out) return out;
  }
  const whole = part(first);
  return whole ? done(whole) : null;
}

/** Hand-written titles (data/i18n/announcement-titles.json, {id: {src, ko, zh}}) stand while the Japanese is unchanged. */
export function fillTitles(records, { kits, words, curated }) {
  const cache = new Map();
  const translator = (franchise, lang) => {
    const key = `${franchise} ${lang}`;
    if (!cache.has(key)) cache.set(key, makeTranslator({ kits: kits.filter((kit) => kit.franchise === franchise), franchise, lang, words }));
    return cache.get(key);
  };
  const pending = {};
  const filled = records.map((record) => {
    const ja = record.names?.ja;
    if (!ja || !KANA.test(ja) && !KANJI.test(ja) || HANGUL.test(ja)) return record;
    const hand = curated[record.id]?.src === ja ? curated[record.id] : null;
    const names = { ...record.names };
    for (const lang of ["ko", "zh"]) {
      const made = hand?.[lang] ?? translateTitle(ja, translator(record.franchise, lang), record.announced_at);
      // A title that could be translated before and can not now (a product left the catalog) keeps what it had
      names[lang] = made ?? names[lang] ?? null;
    }
    if (!names.ko || !names.zh) pending[record.id] = { src: ja, ko: names.ko ?? null, zh: names.zh ?? null };
    return { ...record, names };
  });
  return { records: filled, pending };
}

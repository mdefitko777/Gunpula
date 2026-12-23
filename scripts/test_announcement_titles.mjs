import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fillTitles } from "./lib/announcement-titles.mjs";

const words = JSON.parse(readFileSync("data/i18n/announcement-words.json", "utf8")).words;
const curated = JSON.parse(readFileSync("data/i18n/announcement-titles.json", "utf8"));
const kit = (ja, ko, zh) => ({ franchise: "gundam", names: { ja, ko, zh } });
const kits = [
  kit("ＨＧ 1 / 144 トーリスリッター", "HG 1/144 토리스 리터", "HG 1 / 144 托里斯骑士"),
  kit("ＨＧ 1 / 144 イフリート(ダグ・シュナイド機)", "HG 1/144 이프리트(더그 슈나이드기)", "HG 1 / 144 伊弗利特(达格·施奈德机)"),
  kit("ＨＧ 1 / 144 ウイングガンダムゼロ", "HG 1/144 윙 건담 제로", "HG 1 / 144 飞翼零式高达"),
];
const run = (ja, extra = {}) => {
  const { records, pending } = fillTitles([{ id: "a", franchise: "gundam", announced_at: "2026-12-18", names: { ja, ko: null, zh: null }, ...extra }], { kits, words, curated: extra.curated ?? {} });
  return { ...records[0].names, pending: Object.keys(pending).length };
};

// News sentence: products from the catalog without the scale, 本日 replaced by the date, only the first sentence
let t = run("ガンプラ「HG トーリスリッター」「HG イフリート（ダグ・シュナイド機）」ほかの追加予約が本日12月18日11時スタート！上着はクリア成型");
assert.equal(t.ko, "건프라 「HG 토리스 리터」「HG 이프리트(더그 슈나이드기)」 외 추가 예약, 12월 18일 11시 시작");
assert.equal(t.zh, "高达模型「HG 托里斯骑士」「HG 伊弗利特(达格·施奈德机)」等追加预约，12月18日11点开始");
assert.equal(run("「HG トーリスリッター」の追加予約が本日11時よりスタート！").zh, "「HG 托里斯骑士」追加预约，12月18日11点开始");

// Shop title with tags
t = run("ＨＧ 1/144 トーリスリッター【再販】【２次：２０２７年５月発送】");
assert.equal(t.ko, "HG 1/144 토리스 리터 【재판】【2차 · 2027년 5월 발송】");
assert.equal(t.zh.replace(/ \/ /g, "/"), "HG 1/144 托里斯骑士 【再贩】【第2次 · 2027年5月发货】");

// A cut name is completed or dropped, never another product's name
t = run("ＲＧ 1/144 ウイングガンダムゼ…");
assert.match(t.ko, /제로 …$/);
assert.match(t.zh, /零式高达 …$/);

// Every month the same sentence
assert.equal(run("2027年2月発売の最新「ガンプラ」ラインナップ！").ko, "2027년 2월에 나오는 건프라");

// Not covered: the Japanese stays and the title goes to the to-do list
t = run("ナゾノコトバがトウジョウ！");
assert.deepEqual([t.ko, t.zh, t.pending], [null, null, 1]);

// Hand-written: while the Japanese is the same
const hand = { a: { src: "あいう", ko: "가", zh: "甲" } };
assert.equal(run("あいう", { curated: hand }).ko, "가");
assert.equal(run("あいうえ", { curated: hand }).ko, null);
// A Korean title is left alone
assert.equal(run("포켓몬 소식", { names: { ja: "포켓몬 소식", ko: "포켓몬 소식", zh: null } }).pending, 0);

// The files: no kana left, no Hangul in Chinese
for (const [id, { src, ko, zh }] of Object.entries(curated)) {
  assert.ok(src && ko && zh, id);
  assert.doesNotMatch((ko + zh).replace(/・/g, ""), /[぀-ヿ]/, id);
  assert.doesNotMatch(zh, /[가-힣]/, id);
}
console.log("announcement titles ok");

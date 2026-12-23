// Fills names.ko / names.zh of data/announcements.json and lists what is left in
// data/announcements-titles-pending.json. fetch_bandai_announcements.mjs does the same on every
// run; this script is for a change to the word list or to the hand-written titles:
//   data/i18n/announcement-titles.json  {id: {src, ko, zh}}  hand-written, stands while src is unchanged
//   data/i18n/announcement-words.json   [ja, ko, zh]         words for the automatic titles
import { readFile, writeFile } from "node:fs/promises";
import { fillTitles } from "./lib/announcement-titles.mjs";
import { readTitleSources, writePendingTitles } from "./lib/announcement-title-files.mjs";

const PATH = "data/announcements.json";
const data = JSON.parse(await readFile(PATH, "utf8"));
const { records, pending } = fillTitles(data.announcements, await readTitleSources());
await writeFile(PATH, `${JSON.stringify({ ...data, announcements: records }, null, 2)}\n`);
await writePendingTitles(pending);
console.log(`${records.length} titles, ${Object.keys(pending).length} left to translate by hand.`);

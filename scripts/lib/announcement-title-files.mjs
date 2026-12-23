// Files of the announcement titles (the translation itself is announcement-titles.mjs).
import { readFile, writeFile } from "node:fs/promises";

// Named like the other announcement files, so refresh-announcements.yml commits it.
export const PENDING_PATH = "data/announcements-titles-pending.json";
const read = async (path) => JSON.parse(await readFile(path, "utf8"));

export async function readTitleSources() {
  const [catalog, words, curated] = await Promise.all([
    read("data/kits.json"), read("data/i18n/announcement-words.json"), read("data/i18n/announcement-titles.json"),
  ]);
  return { kits: catalog.kits, words: words.words, curated };
}

export const writePendingTitles = (pending) => writeFile(PENDING_PATH, `${JSON.stringify(pending, null, 1)}\n`);

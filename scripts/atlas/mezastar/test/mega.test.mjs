import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { levelOf, megaOf, statsAt } from "../lib/mega.mjs";

const pidgeot = { hp: 83, atk: 80, def: 75, spa: 70, spd: 70, spe: 101 };
const megaPidgeot = { hp: 83, atk: 80, def: 80, spa: 135, spd: 80, spe: 121 };
const printed = { hp: 127, atk: 75, def: 71, spa: 66, spd: 66, spe: 93, energy: 100 };

test("the printed stats give the level", () => {
  assert.equal(levelOf(printed, pidgeot), 44);
  assert.equal(levelOf({ ...printed, atk: 76 }, pidgeot), null);
  assert.equal(statsAt(pidgeot, 44).hp, 127);
});

test("Mega stats follow the main series, HP stays, energy matches the machine (100 -> 118)", () => {
  const m = megaOf({ printed, base: pidgeot, mega: megaPidgeot, types: ["Normal", "Flying"], wheel: [10, 20, 60] });
  assert.deepEqual(m, {
    types: ["Normal", "Flying"],
    stats: { hp: 127, atk: 75, def: 75, spa: 123, spd: 75, spe: 111, energy: 118 },
    wheel: [10, 20, 60],
  });
  assert.equal(megaOf({ printed: { ...printed, atk: 76 }, base: pidgeot, mega: megaPidgeot, types: [] }), null);
});

test("the published data carries a Mega form for every Mega tag and the wheels read off the machine", () => {
  const { tags } = JSON.parse(readFileSync(new URL("../../../../data/atlas/mezastar-intl.json", import.meta.url), "utf8"));
  const by = new Map(tags.map((t) => [t.serial, t]));
  for (const t of tags) if (t.gimmick === "Mega Evolution") assert.ok(t.mega?.stats.energy > t.stats.energy, t.id);
  assert.deepEqual(by.get("1-1-006").wheel, [10, 20, 50]);
  // energy read on the machine after evolving: 144, 118, 144
  assert.deepEqual(["1-1-009", "1-1-015", "1-1-010"].map((s) => by.get(s).mega.stats.energy), [144, 118, 144]);
  assert.deepEqual(by.get("1-1-009").mega.types, ["Fire", "Dragon"]);
});

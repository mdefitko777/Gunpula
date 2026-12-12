import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { setLogo } from "../lib/logo.mjs";

test("a set links its cut-out logo, a set without one has no field", () => {
  assert.equal(setLogo("mz-intl:stardust-1"), "app/assets/atlas/mezastar/stardust-1.png");
  assert.equal(setLogo("mz-intl:promo"), undefined);
});

test("the published data carries the same logos the next build writes", () => {
  const { sets } = JSON.parse(readFileSync(new URL("../../../../data/atlas/mezastar-intl.json", import.meta.url), "utf8"));
  for (const s of sets) assert.equal(s.logo, setLogo(s.id), s.id);
});

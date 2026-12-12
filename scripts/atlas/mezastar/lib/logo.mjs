// Set logos for the app's set buttons. The KR site prints each logo only inside its poster, so they are cut out by
// hand (2026-12-13, pokemontagstar.co.kr): drop <set id without "mz-intl:">.png into app/assets/atlas/mezastar/
// and the next build links it. A set without a file has no logo, and the app writes its name instead.
import { existsSync } from "node:fs";

const DIR = "app/assets/atlas/mezastar/";
const ROOT = new URL("../../../../", import.meta.url);

/** Repo path of the set's logo (GitHub Pages serves the same path), or undefined when there is none. */
export function setLogo(id) {
  const file = `${DIR}${id.replace(/^mz-intl:/, "")}.png`;
  return existsSync(new URL(file, ROOT)) ? file : undefined;
}

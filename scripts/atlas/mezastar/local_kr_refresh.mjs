// Rebuilds data/atlas/mezastar-intl.json on the owner's PC (in Korea) and pushes it.
// Why: pokemontagstar.co.kr does not answer GitHub's runners (since 2026-12-14 every Actions run
// logged "KR: <select name=cate> not found" and kept the previous KR printings), so new 탄 and
// tags on the Korean site never arrived. The weekly Actions build still runs; it keeps the KR
// printings this script commits (overlayPrevious).
//
// Run it from a worktree that nothing else uses (it resets that worktree to origin/main):
//   git worktree add --detach C:\Users\Windows11\ha-work\gp-kr origin/main
//   cd C:\Users\Windows11\ha-work\gp-kr && node scripts/atlas/mezastar/local_kr_refresh.mjs
// Windows Task Scheduler runs it twice a week (task "Gunpula KR tagstar"). Log: tmp/kr-refresh.log
// Nothing is pushed when the KR site could not be read here either, or when nothing changed.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const LOG = path.join(root, "tmp", "kr-refresh.log");
const REPORT = path.join(root, "tmp", "kr-refresh-report.json");
const FILE = "data/atlas/mezastar-intl.json";
mkdirSync(path.dirname(LOG), { recursive: true });

const log = (s) => {
  const line = `${new Date().toISOString()} ${s}`;
  console.log(line);
  appendFileSync(LOG, line + "\n");
};
const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 << 20, ...opts });
const git = (...args) => run("git", args).trim();

try {
  if (git("rev-parse", "--show-toplevel").replace(/\\/g, "/").toLowerCase() !== root.replace(/\\/g, "/").toLowerCase())
    throw new Error(`run it from the worktree root (${root})`);
  git("fetch", "-q", "origin", "main");
  git("checkout", "-q", "-f", "--detach", "origin/main");
  log(`at ${git("rev-parse", "--short", "HEAD")}`);

  run(process.execPath, ["scripts/atlas/mezastar/build.mjs", "--edition=intl", "--kr-popups=new", `--report=${REPORT}`], {
    env: { ...process.env, ATLAS_CACHE_DIR: path.join(root, "tmp", "atlas-cache", "mezastar") },
  });
  const report = existsSync(REPORT) ? JSON.parse(readFileSync(REPORT, "utf8")) : null;
  // report.editions.intl.sources = { TC: "ok", EN: "ok", KR: "failed: …", CN: "ok" }
  const sources = report?.editions?.intl?.sources ?? {};
  log(`sources ${JSON.stringify(sources).slice(0, 400)}`);
  if (!String(sources.KR || "").startsWith("ok")) {
    log(`KR not read here either (${sources.KR || "no report"}); nothing pushed`);
    git("checkout", "-q", "-f", "--", FILE);
    process.exit(0);
  }

  run(process.execPath, ["scripts/atlas/mezastar/check.mjs", FILE, "--against=HEAD"]);
  if (!git("status", "--porcelain", "--", FILE)) {
    log("no change");
    process.exit(0);
  }
  git("add", "--", FILE);
  git("commit", "-q", "-m", "Update Atlas MEZASTAR data (KR read from Korea)");
  for (let attempt = 1; attempt <= 5; attempt++) {
    git("fetch", "-q", "origin", "main");
    try {
      git("rebase", "-q", "-X", "theirs", "origin/main");
      git("push", "-q", "origin", "HEAD:main");
      log(`pushed ${git("rev-parse", "--short", "HEAD")} (attempt ${attempt})`);
      process.exit(0);
    } catch (e) {
      try { git("rebase", "--abort"); } catch { /* not rebasing */ }
      log(`push attempt ${attempt} failed: ${String(e.stderr || e.message).split("\n")[0]}`);
    }
  }
  throw new Error("could not push after 5 attempts");
} catch (e) {
  log(`FAILED: ${String(e.stderr || e.message).split("\n").slice(0, 3).join(" | ")}`);
  process.exit(1);
}

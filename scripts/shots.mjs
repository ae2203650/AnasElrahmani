#!/usr/bin/env node
/**
 * Visual QA screenshots.
 *
 * Scrolls through the page at each viewport and saves one screenshot per
 * step, so pinned / scrubbed sections are captured mid-animation too.
 *
 *   node scripts/shots.mjs --out qa/shots/phase-1 [--url http://localhost:3100]
 *        [--viewports 375x812,768x1024,1440x900,1920x1080] [--reduced] [--theme dark]
 *        [--path /work/fake-news-detection] [--browser chromium|webkit|firefox]
 *
 * Run it against a production build (`npm run build && npx next start -p 3100`).
 * Output folders under qa/ are gitignored.
 */
import { chromium, webkit, firefox } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (!a.startsWith("--")) return acc;
    const next = all[i + 1];
    acc.push([a.slice(2), next && !next.startsWith("--") ? next : true]);
    return acc;
  }, [])
);

const url = (args.url || "http://localhost:3100") + (args.path || "");
const out = args.out || "qa/shots/latest";
const viewports = (args.viewports || "375x812,768x1024,1440x900,1920x1080")
  .split(",")
  .map((v) => v.split("x").map(Number));
const reduced = Boolean(args.reduced);
const theme = args.theme || null;
const engine = { chromium, webkit, firefox }[args.browser || "chromium"];
const STEP = 0.85; // fraction of the viewport height per screenshot
const SETTLE_MS = 1300; // lets scrubbed (scrub: 1) timelines catch up

const launchOpts = engine === chromium ? { channel: process.env.PW_CHANNEL || "chrome" } : {};
const browser = await engine.launch(launchOpts).catch(() => engine.launch());
const problems = [];

for (const [w, h] of viewports) {
  const label = `${w}x${h}${reduced ? "-reduced" : ""}${theme ? `-${theme}` : ""}`;
  const dir = join(out, label);
  await mkdir(dir, { recursive: true });

  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 1,
    reducedMotion: reduced ? "reduce" : "no-preference",
    colorScheme: theme === "dark" ? "dark" : "light",
    hasTouch: w < 1025,
    isMobile: w < 768 && engine !== firefox,
  });
  if (theme) {
    await ctx.addInitScript((t) => {
      try { localStorage.setItem("theme", t); } catch {}
    }, theme);
  }
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) problems.push(`[${label}] console.${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`[${label}] pageerror: ${e.message}`));

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(4500); // intro / preloader

  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflowX > 0) problems.push(`[${label}] horizontal overflow: ${overflowX}px`);

  let i = 0;
  for (let y = 0; y < total; y += Math.round(h * STEP)) {
    await page.evaluate((top) => {
      const l = window.__lenis;
      if (l && typeof l.scrollTo === "function") l.scrollTo(top, { immediate: true, force: true });
      else window.scrollTo(0, top);
    }, y);
    await page.waitForTimeout(SETTLE_MS);
    const section = await page.evaluate(() => {
      const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      const sec = el?.closest("section, footer, .marquee-wrap");
      return sec?.id || sec?.className?.toString().split(" ")[0] || "page";
    });
    await page.screenshot({ path: join(dir, `${String(i).padStart(2, "0")}-${section}.png`) });
    i++;
  }
  console.log(`${label}: ${i} shots, page height ${total}px`);
  await ctx.close();
}

await browser.close();
if (problems.length) {
  console.log("\nProblems:");
  for (const p of [...new Set(problems)]) console.log("  " + p);
} else {
  console.log("\nNo console errors, page errors or horizontal overflow.");
}

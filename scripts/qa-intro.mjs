#!/usr/bin/env node
/**
 * Measures the intro: every animation frame from navigation start it records
 * when the loader leaves, when the name starts and finishes revealing, and
 * when the hero buttons settle.
 *
 *   node scripts/qa-intro.mjs [--url http://localhost:3100] [--runs 3]
 *        [--slow]          # throttled network (~1.6 Mbps, 150 ms RTT) + 4x CPU
 *        [--repeat]        # second visit in the same session (sessionStorage)
 *        [--reduced]       # prefers-reduced-motion
 *        [--skip-at 800]   # click at this many ms to test "any input skips"
 */
import { chromium } from "@playwright/test";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true); };
const url = arg("url", "http://localhost:3100");
const runs = Number(arg("runs", 3));
const slow = Boolean(arg("slow", false));
const repeat = Boolean(arg("repeat", false));
const reduced = Boolean(arg("reduced", false));
const skipAt = arg("skip-at", null);

const sampler = () => {
  const log = { nameHiddenSeen: false, linksHiddenSeen: false, loaderGone: null, counter100: null, nameStart: null, nameDone: null, heroDone: null, maxCounter: 0, counterBeforeReady: null };
  window.__intro = log;
  const ty = (el) => {
    const t = getComputedStyle(el).transform;
    if (!t || t === "none") return 0;
    const m = t.match(/matrix(3d)?\((.+)\)/);
    if (!m) return 0;
    const v = m[2].split(",").map(Number);
    return m[1] ? v[13] : v[5];
  };
  const loaderVisible = () => {
    const ld = document.querySelector(".loader");
    if (!ld) return false;
    const cs = getComputedStyle(ld);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return false;
    return ld.getBoundingClientRect().bottom > 1;
  };
  const tick = () => {
    const now = performance.now();
    const counter = document.querySelector(".loader-counter");
    if (counter) {
      const n = parseInt(counter.textContent, 10) || 0;
      log.maxCounter = Math.max(log.maxCounter, n);
      if (n >= 100 && log.counter100 === null) {
        log.counter100 = now;
        log.counterBeforeReady = document.readyState !== "complete";
      }
    }
    const gone = !loaderVisible();
    if (gone && log.loaderGone === null) log.loaderGone = now;
    const parts = [...document.querySelectorAll(".hn-char")];
    const units = parts.length ? parts : [...document.querySelectorAll("#hn1, #hn2")];
    if (units.length) {
      const h = units[0].getBoundingClientRect().height || 1;
      const offs = units.map((u) => Math.abs(ty(u)));
      const opac = units.map((u) => Number(getComputedStyle(u).opacity));
      // Only count a reveal after the name has actually been seen hidden
      // (offset out of its mask or transparent).
      if (offs.some((o, i) => o >= h * 0.9 || opac[i] < 0.05)) log.nameHiddenSeen = true;
      if (log.nameHiddenSeen) {
        if (log.nameStart === null && offs.some((o, i) => o < h * 0.9 && opac[i] > 0.05)) log.nameStart = now;
        if (log.nameDone === null && offs.every((o) => o < 0.5) && opac.every((o) => o > 0.99)) log.nameDone = now;
      }
    }
    const links = document.querySelector("#hlinks");
    if (links) {
      const lt = Math.abs(ty(links)), lo = Number(getComputedStyle(links).opacity);
      if (lt > 0.5 || lo < 0.99) log.linksHiddenSeen = true;
      if (log.nameDone !== null && log.linksHiddenSeen && log.heroDone === null && lt < 0.5 && lo > 0.99) log.heroDone = now;
    }
    if (log.heroDone === null || log.loaderGone === null) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const results = [];
for (let r = 0; r < runs; r++) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  if (slow) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200 * 1024, uploadThroughput: 90 * 1024 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  if (repeat) {
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(5000);
  }
  await page.addInitScript(sampler);
  await page.goto(url, { waitUntil: "commit" });
  if (skipAt) {
    await page.waitForTimeout(Number(skipAt));
    await page.mouse.click(700, 450);
  }
  await page.waitForFunction(() => window.__intro && window.__intro.heroDone !== null && window.__intro.loaderGone !== null, null, { timeout: 30000 }).catch(() => {});
  const log = await page.evaluate(() => window.__intro);
  const timing = await page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0];
    return { domContentLoaded: n?.domContentLoadedEventEnd, load: n?.loadEventEnd };
  });
  results.push({ ...log, ...timing });
  await ctx.close();
}
await browser.close();

const f = (v) => (v === null || v === undefined ? "  n/a" : `${Math.round(v)}`.padStart(5));
console.log(`intro timings in ms from navigation start (${slow ? "slow network + 4x CPU" : "fast"}${repeat ? ", repeat visit" : ""}${reduced ? ", reduced motion" : ""}${skipAt ? `, click at ${skipAt}ms` : ""})`);
console.log("run | DOMContentLoaded |  load | counter=100 | loader gone | name starts | name done | hero settled");
results.forEach((x, i) =>
  console.log(`${String(i + 1).padStart(3)} |            ${f(x.domContentLoaded)} | ${f(x.load)} |       ${f(x.counter100)} |       ${f(x.loaderGone)} |       ${f(x.nameStart)} |     ${f(x.nameDone)} |        ${f(x.heroDone)}`)
);
const early = results.filter((x) => x.counterBeforeReady);
if (early.length) console.log(`WARNING: counter reached 100 before the page finished loading in ${early.length} run(s)`);

#!/usr/bin/env node
/**
 * Interaction QA for the project cards and the About stats.
 *
 *   node scripts/qa-cards.mjs [--url http://localhost:3100] [--out qa/cards]
 *
 * For each desktop viewport: opens every card by mouse click, checks the logo
 * and title never overlap, then checks Enter / Space / Escape and focus
 * return. Also checks the stats land on their final values. Exits 1 on failure.
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const url = arg("url", "http://localhost:3100");
const out = arg("out", "qa/cards");
await mkdir(out, { recursive: true });

const viewports = [[1025, 640], [1280, 720], [1440, 900], [1920, 1080]];
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const failures = [];
const fail = (m) => { failures.push(m); console.log("  ✗ " + m); };
const ok = (m) => console.log("  ✓ " + m);

const scrollTo = (page, y) => page.evaluate((top) => {
  const l = window.__lenis;
  if (l) l.scrollTo(top, { immediate: true, force: true }); else window.scrollTo(0, top);
}, y);

for (const [w, h] of viewports) {
  console.log(`\n${w}x${h}`);
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(4500);

  // Stats: final values after scrolling into view
  const statsY = await page.evaluate(() => document.querySelector(".stats-grid").getBoundingClientRect().top + scrollY);
  await scrollTo(page, statsY - h / 2);
  await page.waitForTimeout(1600);
  const stats = await page.$$eval(".count-up", (els) => els.map((e) => e.textContent));
  const want = ["99.1%", "40k+", "8 wks"];
  if (JSON.stringify(stats) === JSON.stringify(want)) ok(`stats ${stats.join(" / ")}`);
  else fail(`${w}x${h} stats ${stats.join(" / ")}`);

  // Scroll to the end of the pinned card spread
  const spreadEnd = await page.evaluate(() => {
    const sv = document.querySelector(".spread-viewport");
    const spacer = sv.parentElement.classList.contains("pin-spacer") ? sv.parentElement : sv;
    return spacer.getBoundingClientRect().top + scrollY + spacer.offsetHeight - innerHeight;
  });
  await scrollTo(page, spreadEnd);
  await page.waitForTimeout(1500);

  const n = await page.locator(".card-collapsed").count();
  for (let i = 0; i < n; i++) {
    await page.locator(".card-collapsed").nth(i).click();
    await page.waitForTimeout(1800);
    const r = await page.evaluate((idx) => {
      const card = document.querySelectorAll(".spread-card")[idx];
      const box = (sel) => card.querySelector(sel).getBoundingClientRect();
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const c = card.getBoundingClientRect();
      const logo = box(".identity-logo"), title = box(".card-title"), metrics = box(".metrics-sec");
      const text = card.querySelector(".expanded-content-bottom");
      const tr = text.getBoundingClientRect();
      return {
        open: card.classList.contains("is-open"),
        openCount: document.querySelectorAll(".spread-card.is-open").length,
        logoH: Math.round(logo.height),
        logoInside: logo.top >= c.top && logo.bottom <= c.bottom,
        logoHits: hit(logo, title) || hit(logo, metrics),
        textInside: tr.top >= box(".card-top").bottom - 0.5 && tr.bottom <= c.bottom + 0.5 && tr.right <= c.right + 0.5,
        closeInside: (() => { const b = box(".card-close"); return b.right <= c.right + 0.5 && b.top >= c.top; })(),
        textScrolls: text.scrollHeight > text.clientHeight + 1,
      };
    }, i);
    const label = `card ${i + 1}`;
    if (!r.open || r.openCount !== 1) fail(`${w}x${h} ${label} not the single open card`);
    else if (r.logoH < 60 || !r.logoInside || r.logoHits) fail(`${w}x${h} ${label} logo problem ${JSON.stringify(r)}`);
    else if (!r.textInside) fail(`${w}x${h} ${label} text area spills outside the card`);
    else if (!r.closeInside) fail(`${w}x${h} ${label} Close button clipped by the card edge`);
    else ok(`${label} opens; logo ${r.logoH}px, no overlap; text ${r.textScrolls ? "fits after scrolling (scrollable)" : "fits"}`);
    await page.screenshot({ path: `${out}/${w}x${h}-card${i + 1}.png` });
  }

  // Keyboard: Escape closes and returns focus; Enter and Space open
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const afterEsc = await page.evaluate(() => ({
    open: document.querySelectorAll(".spread-card.is-open").length,
    focus: document.activeElement?.getAttribute("aria-controls"),
  }));
  if (afterEsc.open === 0 && afterEsc.focus === `project-0${n}`) ok("Escape closes, focus returns to the card button");
  else fail(`${w}x${h} Escape: open=${afterEsc.open} focus=${afterEsc.focus}`);

  for (const key of ["Enter", " "]) {
    await page.locator(".card-collapsed").nth(1).focus();
    await page.keyboard.press(key);
    await page.waitForTimeout(400);
    const s = await page.evaluate(() => ({
      expanded: document.querySelectorAll(".card-collapsed")[1].getAttribute("aria-expanded"),
      focusClass: document.activeElement?.className,
      inertOthers: [...document.querySelectorAll(".card-expanded")].filter((e) => e.hasAttribute("inert")).length,
    }));
    if (s.expanded === "true" && s.focusClass === "card-close" && s.inertOthers === n - 1) {
      ok(`${key === " " ? "Space" : "Enter"} opens card 2, focus moves to Close, other panels inert`);
    } else {
      fail(`${w}x${h} key ${JSON.stringify(key)}: ${JSON.stringify(s)}`);
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }
  await ctx.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} failure(s)` : "\nAll card checks passed.");
process.exit(failures.length ? 1 : 0);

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

  // Enter / Space on a focused, closed card open it. (Focusing a card with the
  // keyboard already opens it, so: focus → Esc → the card is closed with focus
  // on its button → press the key.)
  for (const key of ["Enter", " "]) {
    await page.keyboard.press("Shift");
    await page.locator(".card-collapsed").nth(1).focus();
    await page.waitForTimeout(300);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => document.querySelectorAll(".card-collapsed")[1].getAttribute("aria-expanded"));
    await page.keyboard.press(key);
    await page.waitForTimeout(400);
    const s = await page.evaluate(() => ({
      expanded: document.querySelectorAll(".card-collapsed")[1].getAttribute("aria-expanded"),
      focusClass: document.activeElement?.className,
      inertOthers: [...document.querySelectorAll(".card-expanded")].filter((e) => e.hasAttribute("inert")).length,
    }));
    if (before === "false" && s.expanded === "true" && s.focusClass === "card-close" && s.inertOthers === n - 1) {
      ok(`${key === " " ? "Space" : "Enter"} opens card 2, focus moves to Close, other panels inert`);
    } else {
      fail(`${w}x${h} key ${JSON.stringify(key)}: before=${before} ${JSON.stringify(s)}`);
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }
  await ctx.close();
}

/* ---------------- Hover / pin / keyboard / touch behaviour ---------------- */
const openToSpreadEnd = async (page) => {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(3800);
  const y = await page.evaluate(() => {
    const sv = document.querySelector(".spread-viewport");
    const sp = sv.parentElement.classList.contains("pin-spacer") ? sv.parentElement : sv;
    return sp.getBoundingClientRect().top + scrollY + sp.offsetHeight - innerHeight;
  });
  await scrollTo(page, y);
  await page.waitForTimeout(1500);
};
const cardCenter = (page, i) => page.evaluate((i) => {
  const r = document.querySelectorAll(".spread-card")[i].getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top };
}, i);
const openIndex = (page) => page.evaluate(() =>
  [...document.querySelectorAll(".spread-card")].findIndex((c) => c.classList.contains("is-open")));
const startFrameLog = (page) => page.evaluate(() => {
  window.__frames = [];
  const t0 = performance.now();
  const tick = () => {
    const cards = [...document.querySelectorAll(".spread-card")];
    window.__frames.push({
      w: cards.map((c) => c.getBoundingClientRect().width),
      open: cards.map((c) => c.classList.contains("is-open")),
    });
    if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

{
  console.log("\nbehaviour @ 1440x900 (mouse)");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await openToSpreadEnd(page);
  const outside = async () => { const c = await cardCenter(page, 0); await page.mouse.move(c.x, Math.max(2, c.top - 70)); };
  await outside();
  await page.waitForTimeout(400);

  // Hover intent: not open after 60ms, open after ~130ms + Flip start
  const c0 = await cardCenter(page, 0);
  await page.mouse.move(c0.x, c0.y);
  await page.waitForTimeout(60);
  const early = await openIndex(page);
  await page.waitForTimeout(250);
  const later = await openIndex(page);
  if (early === -1 && later === 0) ok("hover intent: closed at 60ms, open after the rest delay");
  else fail(`hover intent: at 60ms open=${early}, at 310ms open=${later}`);
  await page.waitForTimeout(900);

  // Passing over a card quickly does not open it
  await page.evaluate(() => { window.__opened = new Set(); new MutationObserver(() => document.querySelectorAll(".spread-card.is-open").forEach((c) => window.__opened.add([...c.parentElement.children].indexOf(c)))).observe(document.querySelector(".spread-viewport"), { subtree: true, attributes: true, attributeFilter: ["class"] }); });
  const c1 = await cardCenter(page, 1), c2 = await cardCenter(page, 2);
  await page.mouse.move(c1.x, c1.y, { steps: 2 });
  await page.waitForTimeout(40);
  await page.mouse.move(c2.x, c2.y, { steps: 2 });
  await page.waitForTimeout(1200);
  const opened = await page.evaluate(() => [...window.__opened]);
  if (!opened.includes(1) && (await openIndex(page)) === 2) ok("passing over card 2 quickly does not open it; card 3 opens");
  else fail(`pass-over: opened=${JSON.stringify(opened)} open=${await openIndex(page)}`);

  // Switch without flicker: always exactly one open card, never an all-collapsed frame
  await startFrameLog(page);
  const c3 = await cardCenter(page, 3);
  await page.mouse.move(c3.x, c3.y, { steps: 5 });
  await page.waitForTimeout(1700);
  const frames = await page.evaluate(() => window.__frames);
  const collapsed = Math.min(...frames.flatMap((f) => f.w));
  const worst = Math.min(...frames.map((f) => Math.max(...f.w)));
  const badOpen = frames.filter((f) => f.open.filter(Boolean).length !== 1).length;
  const tweened = frames.filter((f) => f.w.some((x) => x > collapsed + 20 && x < Math.max(...frames[0].w) - 20)).length;
  if (badOpen === 0 && worst > collapsed * 1.5 && tweened > 5 && (await openIndex(page)) === 3) {
    ok(`hover switch 3 → 4: ${frames.length} frames, always 1 open, widest card never below ${Math.round(worst)}px (collapsed ${Math.round(collapsed)}px), ${tweened} in-between frames`);
  } else {
    fail(`hover switch: badOpen=${badOpen} worst=${Math.round(worst)} collapsed=${Math.round(collapsed)} tweened=${tweened} open=${await openIndex(page)}`);
  }

  // Cursor labels
  await page.mouse.move(c0.x, c0.y);
  await page.waitForTimeout(60);
  const labelClosed = await page.evaluate(() => document.querySelector(".cur-label")?.textContent);
  await page.waitForTimeout(1100);
  const o = await cardCenter(page, 0);
  await page.mouse.move(o.x + 30, o.y + 40);
  await page.waitForTimeout(100);
  const labelOpen = await page.evaluate(() => document.querySelector(".cur-label")?.textContent);
  if (labelClosed === "View" && labelOpen === "Explore") ok('cursor label: "View" on a closed card, "Explore" on the open card');
  else fail(`cursor labels: closed="${labelClosed}" open="${labelOpen}"`);

  // Leaving the row closes after the grace delay; a quick return keeps it open
  await outside();
  await page.waitForTimeout(100);
  const duringGrace = await openIndex(page);
  await page.mouse.move(o.x, o.y);
  await page.waitForTimeout(400);
  const afterReturn = await openIndex(page);
  if (duringGrace === 0 && afterReturn === 0) ok("leaving the row and returning within the grace delay keeps the card open");
  else fail(`grace return: during=${duringGrace} after=${afterReturn}`);
  await outside();
  await page.waitForTimeout(450);
  if ((await openIndex(page)) === -1) ok("leaving the card row closes the card (after ~200ms)");
  else fail("row leave did not close");
  await page.waitForTimeout(800);

  // Gaps between cards do not close anything
  const g0 = await cardCenter(page, 1);
  await page.mouse.move(g0.x, g0.y);
  await page.waitForTimeout(1100);
  const gapX = await page.evaluate(() => { const a = document.querySelectorAll(".spread-card")[1].getBoundingClientRect(); return a.right + 5; });
  await page.mouse.move(gapX, g0.y);
  await page.waitForTimeout(450);
  if ((await openIndex(page)) === 1) ok("pointer in the gap between cards keeps the card open");
  else fail(`gap: open=${await openIndex(page)}`);

  // Click pins: hovering another card does not switch until the row is left
  const p0 = await cardCenter(page, 0);
  await page.mouse.click(p0.x, p0.y);
  await page.waitForTimeout(1000);
  const p2 = await cardCenter(page, 2);
  await page.mouse.move(p2.x, p2.y, { steps: 4 });
  await page.waitForTimeout(600);
  const pinnedStays = await openIndex(page);
  await outside();
  await page.waitForTimeout(500);
  const afterLeave = await openIndex(page);
  if (pinnedStays === 0 && afterLeave === -1) ok("click pins the card; hover does not switch; leaving the row closes and unpins");
  else fail(`pin: while hovering card 3 open=${pinnedStays}, after leaving=${afterLeave}`);
  await page.waitForTimeout(800);

  // Keyboard: focus (Tab) opens + moves focus to Close; Esc closes, returns focus, does not reopen
  await page.keyboard.press("Shift");
  await page.locator(".card-collapsed").nth(2).focus();
  await page.waitForTimeout(900);
  const kb = await page.evaluate(() => ({ open: [...document.querySelectorAll(".spread-card")].findIndex((c) => c.classList.contains("is-open")), focus: document.activeElement?.className }));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  const kb2 = await page.evaluate(() => ({ open: [...document.querySelectorAll(".spread-card")].findIndex((c) => c.classList.contains("is-open")), focus: document.activeElement?.getAttribute("aria-controls") }));
  if (kb.open === 2 && kb.focus === "card-close" && kb2.open === -1 && kb2.focus === "project-03") ok("keyboard focus opens card 3 (focus to Close); Esc closes, focus returns, no re-open");
  else fail(`keyboard focus: ${JSON.stringify(kb)} → ${JSON.stringify(kb2)}`);
  await ctx.close();
}

{
  console.log("\nbehaviour @ 1280x800 (touch)");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  const page = await ctx.newPage();
  await openToSpreadEnd(page);
  const t0 = await cardCenter(page, 0);
  await page.touchscreen.tap(t0.x, t0.y);
  await page.waitForTimeout(1000);
  const a = await openIndex(page);
  const t2 = await cardCenter(page, 2);
  await page.touchscreen.tap(t2.x, t2.y);
  await page.waitForTimeout(1000);
  const b = await openIndex(page);
  await page.touchscreen.tap(20, Math.max(5, t0.top - 40));
  await page.waitForTimeout(1000);
  const c = await openIndex(page);
  const t1 = await cardCenter(page, 1);
  await page.touchscreen.tap(t1.x, t1.y);
  await page.waitForTimeout(1000);
  const close = await page.evaluate(() => { const b = document.querySelector(".spread-card.is-open .card-close").getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  await page.touchscreen.tap(close.x, close.y);
  await page.waitForTimeout(1000);
  const d = await openIndex(page);
  if (a === 0 && b === 2 && c === -1 && d === -1) ok("tap opens, tap another switches, tap outside closes, Close closes");
  else fail(`touch: tap1=${a} tap3=${b} outside=${c} close=${d}`);
  await ctx.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} failure(s)` : "\nAll card checks passed.");
process.exit(failures.length ? 1 : 0);

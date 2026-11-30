import gsap from "gsap";

/**
 * The intro.
 *
 * First visit in a session ("full", ~2.5s):
 *   cream screen + Bebas counter 000 → 100 → hold 0.3s → counter slides up
 *   and away → "ANAS / ELRAHMANI" reveal letter by letter from line masks
 *   → tagline, meta, links and the Scroll cue follow.
 * Repeat visits and in-site navigation ("short"): no loader, ~0.8s name reveal.
 * Reduced motion: no intro; CSS fades the hero in (see globals.css).
 *
 * The counter starts at first paint, before any JS: a CSS @property
 * animation runs 000 → 090 (globals.css). When this script takes over it
 * continues from wherever the CSS counter got to, and only goes past 90 once
 * fonts and the page have loaded. So the intro never waits on the network,
 * and a slow page never shows 100 before it is ready.
 *
 * Any click, key press, wheel or touch skips straight to the final state.
 *
 * The initial hidden states come from an inline script in app/layout.tsx that
 * sets <html data-intro="full|short|reduced"> before first paint, so nothing
 * flashes. CSS failsafes (3.2s) reveal everything if this bundle never runs.
 */

export const INTRO_SEEN_KEY = "ae-intro-seen";

/** Past this point the CSS failsafes have already revealed the page. */
const LATE_MS = 3100;

const T = {
  counter100: 1.15, // seconds from navigation start when the counter hits 100 (if JS is early)
  counterMinTail: 0.25, // if JS arrives late, still animate the last stretch for this long
  hold: 0.3,
  out: 0.45,
  charStagger: 0.04,
  charDur: 0.8,
  line2Offset: 0.06,
  shortStagger: 0.025,
  shortDur: 0.55,
};

const mark = (name: string) => {
  try { performance.mark(name); } catch { /* unsupported */ }
};

export function runIntro(onDone: () => void): () => void {
  const root = document.documentElement;
  const loader = document.querySelector<HTMLElement>(".loader");
  const counterEl = document.querySelector<HTMLElement>(".loader-counter");
  const fillEl = document.querySelector<HTMLElement>(".loader-bar-fill");
  const line1 = gsap.utils.toArray<HTMLElement>("#hn1 .hn-char");
  const line2 = gsap.utils.toArray<HTMLElement>("#hn2 .hn-char");
  const chars = [...line1, ...line2];
  const reveal = gsap.utils.toArray<HTMLElement>(".hero [data-reveal]");
  const elapsed = performance.now();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let seen = false;
  try { seen = sessionStorage.getItem(INTRO_SEEN_KEY) === "1"; } catch { /* storage blocked */ }

  const anims: gsap.core.Animation[] = [];
  let finished = false;
  let escape = 0;

  const skipEvents = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
  const removeSkip = () => skipEvents.forEach((e) => window.removeEventListener(e, finish));

  function finish() {
    if (finished) return;
    finished = true;
    removeSkip();
    window.clearTimeout(escape);
    anims.forEach((a) => a.kill());
    // Final state: clear every inline style the intro set.
    gsap.set([...chars, ...reveal], { clearProps: "transform,opacity,visibility" });
    if (loader) {
      gsap.set(loader, { autoAlpha: 0 });
      loader.style.pointerEvents = "none";
    }
    root.dataset.intro = "done";
    try { sessionStorage.setItem(INTRO_SEEN_KEY, "1"); } catch { /* storage blocked */ }
    mark("intro:done");
    onDone();
  }

  // Reduced motion, or the JS arrived after the CSS failsafes already showed
  // the page: no animation.
  if (reduced || elapsed > LATE_MS || !chars.length) {
    finish();
    return () => {};
  }

  const mode: "full" | "short" = seen || !loader ? "short" : "full";

  // Take over from the CSS. Switch the CSS hidden states and failsafes off
  // first (otherwise GSAP reads the CSS translateY as an extra offset), then
  // set the same hidden states inline. Same frame, so nothing flashes.
  if (mode === "short" && loader) loader.style.display = "none"; // CSS hid it via data-intro="short"
  root.dataset.intro = "running";
  if (mode === "full" && loader) loader.classList.add("is-running");
  gsap.set(chars, { yPercent: 110, y: 0 });
  gsap.set(reveal, { autoAlpha: 0, y: 16 });

  skipEvents.forEach((e) => window.addEventListener(e, finish, { passive: true }));
  escape = window.setTimeout(finish, 8000); // never leave anyone behind an intro

  const nameAndRest = (short: boolean) => {
    const tl = gsap.timeline();
    const dur = short ? T.shortDur : T.charDur;
    const stagger = short ? T.shortStagger : T.charStagger;
    tl.to(line1, { yPercent: 0, duration: dur, stagger, ease: "expo.out" }, 0)
      .to(line2, { yPercent: 0, duration: dur, stagger, ease: "expo.out" }, short ? 0.05 : T.line2Offset)
      .call(() => mark("intro:name-done"))
      .to(reveal, { autoAlpha: 1, y: 0, duration: short ? 0.5 : 0.7, stagger: short ? 0.05 : 0.08, ease: "power3.out" },
        short ? 0.3 : 0.6);
    return tl;
  };

  if (mode === "short") {
    const tl = nameAndRest(true);
    tl.eventCallback("onComplete", finish);
    anims.push(tl);
    return cleanup;
  }

  /* ---- Full intro ---- */
  // Continue from wherever the CSS counter reached, then stop the CSS one.
  const cssValue = counterEl ? parseFloat(getComputedStyle(counterEl).getPropertyValue("--p")) || 0 : 0;
  counterEl?.classList.add("js");
  const counter = { v: cssValue };
  const render = () => {
    if (counterEl) counterEl.textContent = String(Math.round(counter.v)).padStart(3, "0");
    if (fillEl) fillEl.style.transform = `scaleX(${counter.v / 100})`;
  };
  render();

  // Page ready = fonts loaded + window load (capped so a stuck request can
  // never hold the intro forever).
  let ready = false;
  const loaded = document.readyState === "complete"
    ? Promise.resolve()
    : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true }));
  Promise.race([
    Promise.all([document.fonts?.ready, loaded]),
    new Promise((r) => setTimeout(r, 4000)),
  ]).then(() => { ready = true; });

  // Land on 100 at a fixed moment (~1.15s) when JS is early; if it is late,
  // just animate the remaining stretch briefly.
  const now = elapsed / 1000;
  const counterDur = Math.max(T.counter100, now + T.counterMinTail) - now;

  const outro = () => {
    mark("intro:counter-100");
    const tl = gsap.timeline({ onComplete: finish });
    tl.to(counterEl, { yPercent: -110, duration: T.out, ease: "power3.in" }, T.hold)
      .to([".loader-label", ".loader-bar"], { autoAlpha: 0, duration: 0.3 }, T.hold)
      .to(loader, { autoAlpha: 0, duration: 0.45, ease: "power2.out", onComplete: () => mark("intro:loader-out") }, T.hold + 0.2)
      .add(nameAndRest(false), T.hold + 0.25);
    anims.push(tl);
  };

  const count = gsap.to(counter, {
    v: 100,
    duration: counterDur,
    ease: "power2.out", // fast start, slower near 100
    onUpdate() {
      if (!ready && counter.v >= 90) {
        // Hold just under 100 until the page is actually ready.
        count.pause();
        counter.v = Math.min(counter.v, 99);
        render();
        const wait = () => {
          if (finished) return;
          if (ready) count.resume(); else window.setTimeout(wait, 50);
        };
        wait();
        return;
      }
      render();
    },
    onComplete: () => { counter.v = 100; render(); outro(); },
  });
  anims.push(count);

  return cleanup;

  function cleanup() {
    // Unmount (or React strict-mode re-run): stop without marking the intro seen.
    finished = true;
    removeSkip();
    window.clearTimeout(escape);
    anims.forEach((a) => a.kill());
  }
}

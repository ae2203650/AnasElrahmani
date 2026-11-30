# Portfolio Upgrade Plan

Branch: `portfolio-upgrade` · Brief: the upgrade brief (sections 1–17) · Status: **approved 2026-11-30; Phases 0–1 done**

---

## 1. Audit: what exists today

### Files

| File | What it holds |
|---|---|
| `app/layout.tsx` | Root layout. Metadata is title, description and keywords only. Fonts come from a Google Fonts `<link>` in `<head>` (render-blocking). No OG, Twitter, icons or `themeColor`. No `<main>`. |
| `app/page.tsx` (712 lines, `"use client"`) | **The whole site in one client component.** Content arrays (`MQ`, `CERTIFICATES`, `PROJECTS`, `SKILL_CATS`) are at the top. Then cursor, loader, hero intro, every ScrollTrigger, nav hide/show, Lenis setup and all section JSX. |
| `app/components/ChatWidget.tsx` | The "Ask me anything" section (`.chat-sec#chat`). Plain `fetch` to `/api/chat`, with no streaming and no persistence. |
| `app/api/chat/route.ts` | Gemini `gemini-2.5-flash-lite` through the REST `generateContent` endpoint. The key is in `GEMINI_API_KEY` (`.env.local`, gitignored) and sent as a `?key=` query param. The system prompt is a hard-coded string, sent as the **first user turn** (not `systemInstruction`). |
| `app/globals.css` (1,826 lines) | Every style. Tokens live on `:root` (`--bg #F5F2EB`, `--ink #111`, `--ink-mid #333`, `--ink-light #555`, `--surface`, `--rule`, …) and font vars `--serif / --sans / --display`. Breakpoints are 1024px and 640px. |
| `public/images/*` | Project logos (QCRI, QU, Samsung, portfolio) and 3 certificate PNGs. |
| `public/resume.pdf` | Current CV (updated 2026-11-30). |

There is no `next.config`, ESLint config, test setup, favicon or `content/` layer.

### How the moving parts work

- **Lenis:** created in `initLenis()` with `duration: 1.2` and a custom easing (not `lerp`). It is driven by `gsap.ticker.add(t => l.raf(t*1000))`, and `lenis.on('scroll', ScrollTrigger.update)` is wired correctly. Problems:
  - The instance is only in a React ref, never exposed. That is why `window.lenis.scrollTo` fails on the live site.
  - The ticker callback is **never removed** on cleanup. In dev StrictMode this leaves a second callback driving a destroyed instance.
  - Nav anchors (`href="#about"`) bypass Lenis completely and jump natively, with no header offset.
  - Touch scrolling is native, which is good.
- **GSAP:** only ScrollTrigger is registered. `initScroll()` runs from a **`setTimeout(…, 2600)`**, so no scroll animation exists for the first 2.6s. A visitor who scrolls early sees elements pop in late. There is one `gsap.matchMedia()` for desktop/mobile but no reduced-motion branch. Most reveals use `gsap.from()`, so content starts hidden only after JS runs (fine for no-JS).
- **Loader:** a black overlay with "ANAS." and a GSAP timeline. A CSS keyframe failsafe takes it down at 3.2s if JS never runs (added in `fe9a0c8`, keep the idea). It is not session-aware and plays on every visit.
- **Cursor:** a dot and a ring moved by a `requestAnimationFrame` loop that is never cancelled. `.expanded` hover listeners are attached **once, 3.2s after mount**, via `querySelectorAll`. Anything rendered later (chat messages, chips) never gets them. `body { cursor: none }` applies globally, including over inputs on touch-and-mouse hybrids.
- **Count-up stats:** they start at `top 85%` with `duration: 2.5` and `delay: 0.3`, and the HTML ships `0`. That is why the reviewer saw "81.7% / 33K+ / 7 WKS".
- **Project cards:** a pinned horizontal "spread" (`+=200%` scrub). **Correction to the brief:** cards expand on **CSS `:hover`** (`flex: 3.5`), not on click. They are not buttons, not keyboard-reachable, and `pointer-events: none` until the spread finishes. The `z-index` rules cover exactly 4 cards.
  - **Logo overlap bug:** the logo is a full-area `background-image` (`.expanded-right .card-bg`, `background-size: 55%`, position `center 15%`). The title is absolutely laid out at the bottom of the same box, so on shorter viewports they collide.
- **Skills:** a pinned "deal-to-grid" (`+=150%`) that animates **`top` / `left`** (layout properties). It has hard-coded positions for exactly 4 cards.
- **Certificates:** `.cert-item.active` is toggled by ScrollTrigger at the viewport centre. The preview is a plain `<img>` with **no lazy loading**. `Samsung Innovation Campus.png` is **2.8 MB**.
- **Chat widget:**
  - The starter-chip handler duplicates the whole fetch logic and wipes any existing conversation.
  - A `wheel` + `stopPropagation` hack keeps Lenis from scrolling the page (`data-lenis-prevent` is the supported way).
  - The API has no input-length limit, rate limit or injection handling.
- **Analytics:** `@vercel/analytics` is installed but never mounted.
- **Lint:** `npm run lint` is **broken**. Next 16 removed `next lint` (it now reads "lint" as a directory). There is no ESLint installed.
- **Domain:** Vercel already redirects `anaselrahmani.dev → www.anaselrahmani.dev`, but with a **307** (temporary). The canonical will be `https://www.anaselrahmani.dev`. Switch the redirect to 308/permanent in the Vercel dashboard; it can't be done from the repo. Adding a redirect in `next.config` too would risk a loop, so I won't.
- **Dependencies:** about 40 unused v0-template packages (Radix, recharts, cmdk, vaul, embla, …). They are not shipped because nothing imports them, but they slow installs. GSAP 3.15 already includes SplitText, Flip and Observer, so those are no new installs.

---

## 2. Target architecture (built in Phase 2, used by every later phase)

```
content/
  profile.ts        single source of truth: bio, experience, contact, availability line
  projects.ts       4 projects (slug, org, title, summary, desc, tags, metrics, team/solo, visuals, case-study sections)
  skills.ts         categories + skill → project mapping (from existing tags only)
lib/
  gsap.ts           registers ScrollTrigger, SplitText, Flip, Observer once (client)
  motion.ts         easings, durations, staggers, distances (the tokens from brief §5.2)
  scroll.ts         Lenis singleton, scrollToSection(id, {offset, duration}), stop/start
app/
  providers/SmoothScrollProvider.tsx   useLenis(), reduced-motion → native scroll
  components/motion/  RevealText, Reveal, Magnetic, Parallax, useScrollVelocity
  components/sections/ Hero, Ticker, Chat, About, Experience, Work, Skills, Certificates, Contact, Footer
  components/ui/      Cursor, Nav, MobileMenu, CommandPalette (dynamic), Toast, Lightbox (dynamic), ThemeToggle
  work/[slug]/page.tsx + opengraph-image.tsx
  opengraph-image.tsx, icon.svg, apple-icon.png, favicon.ico, sitemap.ts, robots.ts, not-found.tsx
  api/chat/route.ts   streaming + tool calls + limits
```

`page.tsx` becomes a **server component** that composes the sections. Only interactive pieces are client components. This shrinks first-load JS and means every word and final metric is in the server HTML, which covers the no-JS, screen-reader and reduced-motion requirements. The chat system prompt is generated from `content/*`, so the site and the agent can never drift apart again.

---

## 3. Phases (one commit each; build + lint + Playwright screenshots at 375/768/1440/1920 + a reduced-motion pass after each)

| # | Phase | Main files | Notes / risks |
|---|---|---|---|
| 0 | **Tooling** | `eslint.config.mjs`, `package.json`, `playwright.config.ts`, `scripts/shots.ts` | ESLint flat config with `eslint-config-next`, plus `"lint": "eslint ."`. Playwright and a screenshot script covering every section × 4 viewports × light/dark × reduced motion. Dev-only dependencies, nothing shipped. |
| 1 | **Bug fixes** | `layout.tsx`, `opengraph-image.tsx`, icons, `page.tsx`, `globals.css` | Logo gets its own area (left identity column), checked on all 4 cards. Hover lift and "View" cursor on closed cards. Full Metadata API plus dynamic OG image and "AE" monogram icons. Count-ups: final value in HTML, trigger at 25% visible, ~1.1s `power3.out`, run once. `next/font` with only the used weights. Lenis ticker leak fixed and instance exposed. Console and hydration warnings fixed. Mobile hero, mobile nav and Skills height are logged for Phases 10 and 7. |
| 2 | **Motion foundation + content layer** | `lib/*`, `content/*`, provider, primitives; split `page.tsx` into sections | Intended to be a refactor with no visual change. Lenis switches to `lerp: 0.1`, `autoRaf: false`, `syncTouch: false`. The 2.6s `setTimeout` is removed and animations register immediately with `useGSAP`. `data-lenis-prevent` replaces the chat wheel hack. **Risk:** largest refactor. Before/after screenshots must match. |
| 3 | **Hero** | `Hero.tsx`, `Preloader.tsx`, `HeroGrid.tsx` (dynamic canvas), `StatusLine.tsx` | Cream preloader with a 000→100 counter, ≤1.6s, once per session, skipped for reduced motion. The CSS failsafe is kept. SplitText char intro. Name → "AE" nav logo with Flip/scrub, simplified on mobile. Cursor-reactive 2D canvas grid (rAF, paused off-screen or when the tab is hidden, DPR ≤ 2, static on touch and reduced motion). Live Doha time and availability line. Self-drawing scroll cue that scrolls to chat. |
| 4 | **ABI agent** | `api/chat/route.ts`, `lib/agent/*`, `Chat.tsx`, `CommandPalette.tsx`, `AskLauncher.tsx` | Gemini **native function calling** with 5 whitelisted tools, validated with zod; anything else is dropped; max 2 per reply. Streaming via `streamGenerateContent?alt=sse` proxied as a `ReadableStream`. Real `systemInstruction` built from `content/profile.ts`. Key moved to an `x-goog-api-key` header. Limits: 500 chars per message, 20 turns, 20 msgs / 10 min per IP, and a prompt-injection refusal. Follow-up chips, new starters, the 30-second tour (Esc / scroll / button stops it), the ⌘K palette (dynamic import, focus trap, Lenis stopped), the floating launcher and `sessionStorage` persistence. **Risk:** the in-memory rate limit is per serverless instance, so it is best-effort (see decision D4). |
| 5 | **Selected Work + case studies** | `Work.tsx`, `ProjectCard.tsx`, `visuals/*`, `work/[slug]/*`, `FakeNewsDemo.tsx` | Cards become real `<button aria-expanded>` with **click** to expand (the brief's intent), a GSAP Flip accordion and one open at a time. Visuals: 01 a CSS/SVG headline → REAL/FAKE loop that uses only 99.1% and 40k+. 02 a bounding-box + typed-caption illustration labelled "Illustration" (TODO). 03 a skeleton browser UI (TODO recording). 04 a live mini-map and stack list. Static `/work/[slug]` pages with Problem / Approach / Result / Learned, per-page metadata, OG image, reading progress and a "Next project" link. The fake-news demo gets full UI and a **disabled "Demo coming soon"** state until model files exist, with no predictions of any kind. Mobile becomes a vertical list with no pin. |
| 6 | **Experience timeline** | `Experience.tsx`, `content/profile.ts` | Inserted between About and Work. An SVG line draws on scroll and dots fill as it passes them. Entries use only CV and site facts: QCRI · HBKU (May–Jul 2025, 8 weeks), Samsung Innovation Campus (2023–2024, team project), Qatar University (BSc, expected 2027; segmentation research; course platform, team project), AWS Certified AI Practitioner (2026). Logo follows the cursor on hover. |
| 7 | **Skills ↔ projects map** | `Skills.tsx`, `content/skills.ts` | Replaces the 2,650px pinned stack with a section ≤ 1.3 viewport heights. Pills on the left, project cards on the right, SVG connectors drawn with `stroke-dashoffset`, everything else dimmed to 30%. Mappings come only from existing tags. `highlightSkill()` shares this state. Mobile: tap to filter, list below. |
| 8 | **Ticker, certificates, contact, footer** | the 4 section files, `Toast.tsx`, `Lightbox.tsx`, `ResumeModal.tsx` | Velocity-reactive ticker (`quickTo`, skew ±6°, pause on hover, ✦ separators). Certificate preview follows the cursor with lerp, rotates with velocity and clip-reveals; directional row wipe; lightbox. Certificate images converted to `next/image` (AVIF/WebP) and lazy-loaded, fixing the 2.8 MB PNG. Contact: scrubbed outline "CONTACT", magnetic copy-email with a toast and a `mailto:` fallback, status line, resume preview modal. Footer: curtain reveal, Back to top, credit. |
| 9 | **Global polish** | `Cursor.tsx`, `Nav.tsx`, `ProgressRail.tsx`, `ThemeToggle.tsx`, `not-found.tsx`, `globals.css` | Context cursor (View / Open / Drag) with `mix-blend-mode: difference`, native cursor over inputs and during keyboard use, delegated listeners (fixes the 3.2s binding bug). Nav: active-section underline, text-roll hover, ⌘K hint. Progress rail. Velocity skew ≤3°. **Dark mode** via `[data-theme="dark"]` tokens, a View Transitions circular wipe, a no-flash inline head script and a `localStorage` choice in try/catch. Toasts, 404, console easter egg, hidden-tab title, focus rings. The optional cream→black "gallery" shift is tested and kept only if it holds AA contrast. |
| 10 | **Mobile** | Hero, `MobileMenu.tsx`, CSS | Name fills the width with `clamp()`. Tagline, meta, status and buttons fit in the first 812px. `svh`/`dvh` units. Hamburger → X morph with a full-screen cream menu. No pins longer than one screen, no hover-only info, tap targets ≥ 44px, no overflow at 320px. |
| 11 | **Performance, a11y, SEO** | everywhere, `sitemap.ts`, `robots.ts`, JSON-LD | Dynamic imports for the palette, lightbox, canvas grid, demo and case-study transitions. Transform/opacity only (removes the `top/left` and `flex` layout animations). Landmarks, a single `h1`, skip link, SplitText aria handling, AA contrast in both themes. `Person` JSON-LD, sitemap including `/work/*`, robots, canonical www. Vercel Analytics mounted with the 7 cookieless custom events. |
| 12 | **Final QA + report** | `UPGRADE_REPORT.md` | The full brief §15 checklist: no-JS run, slow-3G + 4× CPU, WebKit and Firefox through Playwright, resize and refresh, Lighthouse mobile + desktop (local Chrome via `npx lighthouse`) with the real numbers, every `TODO(anas)`, and the 3 next steps. |

---

## 4. Dependencies

| Package | Kind | Size | Needs your OK? |
|---|---|---|---|
| `@gsap/react` | runtime | ~1 kB gz | No (under the 30 kB rule) |
| `eslint`, `eslint-config-next` | dev only | not shipped | Asking anyway (D1) |
| `@playwright/test` + browsers | dev only | not shipped, ~400 MB of browsers on disk | Asking anyway (D1) |
| `lighthouse` | run with `npx`, not installed | not shipped | No |
| `@tensorflow/tfjs` | runtime, lazy-loaded | **~300 kB+ gz** | **Yes, later.** Only once you provide the model (Phase 5 ships the disabled state until then) |

`zod`, `gsap` (SplitText, Flip, Observer) and `@vercel/analytics` are already installed.

---

## 5. Decisions (answered 2026-11-30)

- **D1 Dev tooling:** yes. ESLint and Playwright installed as devDependencies.
- **D2 Unused packages:** yes, removed in a separate commit at the end of Phase 0 after `npm run build` passed (the list is in the commit message).
- **D3 Case-study placeholders:** `TODO(anas)` sections render only in development and preview builds. Each case study gets a `published` flag; in production the "Read case study" button is hidden for unpublished ones.
- **D4 Rate limiting:** simple in-memory limiter behind `lib/rateLimit.ts` → `limit(ip)`, swappable for Upstash later. Also in Phase 4: instructions move to Gemini `systemInstruction`, max output tokens capped, 500-character input limit, prompt-injection refusal. (Anas sets the spending cap on the key.)
- **D5 Deploys:** push `portfolio-upgrade` after every phase for a Vercel preview. Never merge to `main` without Anas's OK. Reminder: `GEMINI_API_KEY` must be present in the Vercel **Preview** environment, or the chat on preview URLs answers "Chat is currently unavailable".

Extra rules from Anas:
- Before the Phase 2 split, take baseline screenshots at 375 / 768 / 1440. After the split, compare and report any difference before adding features.
- Project cards open on click / Enter / Space, not hover. Desktop hover is only a preview (lift, video, "View" cursor).
- Cursor hover uses one delegated listener (`closest('a, button, [data-cursor]')`).
- No domain redirect in code; Anas switches the Vercel redirect to 308.

## 6. What I need from you (tracked as `TODO(anas)`, not blocking)

1. Course Management Platform screen recording (MP4, 15–25s).
2. A shareable visual from the multimodal LLM research, if allowed.
3. The trained fake-news LSTM (`.h5` / `.keras`) and its tokenizer, for the TF.js demo.
4. Case-study text (Problem / Approach / Result / What I learned) for each project.
5. Availability line wording (placeholder: "Available for internships").
6. In the Vercel dashboard: change the apex → www redirect from 307 to 308 (permanent).

---

## 7. Known corrections to the brief

- Project cards expand on **hover**, not click. Phase 5 makes them click and keyboard accordions as the brief intends.
- There is one Lenis instance in production; it was just never exposed. The double instance only happens in dev StrictMode because of the missing ticker cleanup.
- `npm run lint` does not work at all today (Next 16), so Phase 0 is added before Phase 1.

---

## 8. Progress log

### Phase 0 (tooling): done
- ESLint 9 flat config (`eslint.config.mjs`, core-web-vitals + typescript); `npm run lint` = `eslint .`.
- Playwright + `scripts/shots.mjs` (scroll-through screenshots per viewport, reduced motion, dark theme, console/overflow report) and `scripts/qa-cards.mjs` (card/stat interaction checks). Output goes to `qa/` (gitignored).
- Removed 44 unused dependencies + 4 unused devDependencies (Tailwind toolchain was never wired up).
- Security: Next.js moved to ^16.4.6 (critical advisory on <= 16.4.4); zod moved to v4 (high advisory, nothing imported it yet). `npm audit --omit=dev`: 0 vulnerabilities.

### Phase 1 (bug fixes): done
1. **Logo/title overlap:** the logo moved out of the full-area background into a fixed 96×64 tile in the "Project identity" column. Also fixed a related pre-existing bug: on 1025–1439px desktops the open card's two columns were wider than the card, clipping Close and the description. The description now scrolls inside the card on short viewports. `qa-cards.mjs` verifies all 4 cards at 1025×640, 1280×720, 1440×900 and 1920×1080.
2. **Cards:** they open on click / Enter / Space (real `<button aria-expanded>`), one at a time, with a Close button and Esc. Focus moves to Close on open and back to the card on close. Closed panels are `inert`. Desktop hover is a lift plus a "View" cursor label.
3. **SEO/link previews:** Metadata API (`metadataBase`, title template, description, canonical, Open Graph, Twitter `summary_large_image`), `themeColor` via `viewport`, dynamic `opengraph-image` / `twitter-image` (`lib/og.tsx`, reusable for case studies), AE monogram `favicon.ico` / `icon.svg` / `apple-icon.png` (`scripts/gen-icons.py`).
4. **Count-ups:** final values are in the server HTML. They animate once at 25% visible, 1.1s `power3.out`, and are skipped with reduced motion.
5. **Fonts:** `next/font/google` (Bebas Neue 400; Cormorant Garamond and DM Sans as variable fonts), `display: swap`, CSS vars `--font-display / --font-serif / --font-sans`. 4 preloaded files, no request to Google.
6–8. **Logged for later phases:** mobile hero (Phase 10), mobile nav (Phase 10), Skills height (Phase 7).
9. **Lenis:** there was only ever one instance. `window.lenis` is Lenis's own *metadata* object (`{ version, … }`), which is why `window.lenis.scrollTo` "wasn't a function" on the live site. The instance is now exposed as `window.__lenis`. Fixed a real leak: the GSAP ticker callback was never removed, so after unmount it kept driving a destroyed instance.
10. **Console:** the favicon 404 is gone; no console errors in production and no hydration or console warnings in dev (strict mode).
- **Cursor:** delegated hover handling replaces listeners bound once at 3.2s, so new elements work. Native text cursor over inputs/textareas, rAF loop cancelled on unmount.
- **Lint:** all 17 pre-existing problems fixed; `npm run lint` is clean.
- **Certificates:** now `next/image` (lazy, AVIF/WebP, sized for a 440px preview). The 2.8 MB Samsung PNG is no longer downloaded as-is.

Known, deferred: the contact section's scale-in scrub still runs with reduced motion (every effect gets a reduced-motion path in Phase 11).

### Round 2, Step A: hotfix for the live site (PR #1 to `main`)
- `hotfix/security-chat` from `main`: Next.js 16.4.6 + zod v4; chat API with Gemini `systemInstruction`, `maxOutputTokens` 600, 500-char input limit (server + UI), 20-message conversations, 64 KB bodies, `lib/rateLimit.ts` `limit(ip)` (20 / 10 min), prompt-injection pre-filter + output leak guard, key in a header, upstream errors never forwarded.
- Follow-up on the same PR: the output guard blocks only 60+ character verbatim runs of the *instruction* text (never facts); `lib/chatPrompt.ts` + `lib/chatGuard.ts`; `npm run test:chat` (31 offline checks + 5 live fact questions).
- Found during testing: the Gemini key is on the **free tier, 20 requests/day per model**. Production chat stops for the day after 20 messages total, whatever the per-IP limit says.
- Still to do after Anas merges: merge `main` back into `portfolio-upgrade` (regenerate `package-lock.json`), re-run build + lint + qa-cards, then mark these Phase 4 items done.

### Round 2, Step B: intro: done
Before (local production build, 1440×900; `scripts/qa-intro.mjs`):

| | loader gone | name reveal | hero settled |
|---|---|---|---|
| Fast | 2.50s (black "ANAS." card) | 2.67 → 3.74s | 4.57s |
| Slow network + 4× CPU | 3.87s | 4.60 → 5.69s | 6.51s |
| Repeat visit | same as first visit | | |

On the real preview the JS arrives later, and the CSS failsafe (3.2s) cut the GSAP loader off mid-animation, which is why it felt like a flash.

After:

| | counter = 100 | loader gone | name reveal | hero settled |
|---|---|---|---|---|
| Fast, first visit | 0.98s | 1.96s | 1.75 → 2.69s (0.93s) | 3.05s |
| Slow network + 4× CPU | 2.23s (page `load` at 2.03s) | 3.11s | 2.89 → 3.83s | 4.19s |
| Repeat visit (sessionStorage) | n/a | n/a | 0.08 → 0.71s | 0.87s |
| Reduced motion | no intro, 0.5s CSS fade | | | |
| Click at 0.7s | skipped to the final state at 0.77s | | | |

- Cream screen, Bebas counter 000 → 100 (fast start, slower near 100), 0.3s hold, counter slides up and away, name reveals letter by letter from line masks (stagger 0.04, `expo.out`), then tagline, meta, links, Scroll cue.
- The counter starts at first paint in pure CSS (`@property`), so the intro never waits on JS. JS continues from the CSS value and only passes 90 once fonts and `load` are done (capped at 4s).
- `app/layout.tsx` inline script sets `<html data-intro>` before paint (full / short / reduced), so there is no flash on repeat visits. CSS failsafes at 3.2s still reveal everything if the bundle never runs; an 8s JS escape covers a stalled timeline.
- Click, key, wheel or touch skips the intro. Scroll animations now start after the intro finishes, so the hero's scrubbed exit captures settled values (before, it could capture mid-fade opacity).
- The name is now the page's `<h1>` (it had none), with the plain text for screen readers.

### Round 2, Step C: hover-to-expand project cards: done
- **Desktop** (`(hover: hover) and (pointer: fine)`): a card opens after the pointer rests on it for 130ms; passing over a card does not open it. Moving to another card switches in **one GSAP Flip** (0.7s `expo.out`, real widths rather than scale so text never stretches, cards taken out of the flex flow while animating). Exactly one card is open on every frame (no collapse-then-open). The open card closes only when the pointer leaves the whole card row (the area covered by the cards, since the pinned viewport is full screen), after a 200ms grace; the gaps between cards don't count as leaving. Click pins a card (hover stops switching) until the pointer leaves the row.
- **Cursor:** "View" on a closed card, "Explore" on the open one.
- **Keyboard:** Tab focus opens the card and moves focus to Close; Enter/Space also open; Esc closes and returns focus to the card without re-opening it. Keyboard-opened cards are pinned so a resting mouse can't switch them.
- **Touch:** tap opens, tap another switches, tap outside or Close closes.
- Phase 1 fixes kept (logo, no clipping 1025–1920, one open at a time). The CSS `flex` transition is gone; Flip does it, with duration 0 for reduced motion.
- `scripts/qa-cards.mjs` adds: hover intent, fast pass-over, a per-frame no-flicker check (always one open; widest card never below 1.5× the collapsed width), cursor labels, row-leave close, grace return, gaps, click pin, keyboard focus/Esc, and touch at 1280×800. All pass.
- QA note: screenshots of the same build differ run to run by up to ~6% of pixels in a few mobile frames (scroll-reveal timing). Before re-taking the baseline in Step D, `scripts/shots.mjs` must freeze looping animations and wait out reveals, or the "pixel-identical" Phase 2 check is meaningless.

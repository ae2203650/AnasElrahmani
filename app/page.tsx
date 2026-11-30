"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import ChatSection from "./components/ChatWidget";

gsap.registerPlugin(ScrollTrigger);

declare global {
  interface Window {
    /** The single Lenis instance, exposed for debugging and QA scripts.
        (`window.lenis` is Lenis's own version/feature metadata object, not the instance.) */
    __lenis?: Lenis;
  }
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const MQ = [
  "MACHINE LEARNING", "COMPUTER VISION", "MULTIMODAL LLMs",
  "FULL-STACK DEVELOPER", "AWS CERTIFIED",
  "QCRI", "SAMSUNG", "QATAR UNIVERSITY",
];

const CERTIFICATES = [
  {
    num: "01",
    title: "AWS AI Practitioner Challenge",
    org: "Amazon Web Services",
    image: "/images/AWS Al Practitioner Challenge.png",
    width: 960, height: 671,
  },
  {
    num: "02",
    title: "Neural Networks and Deep Learning",
    org: "DeepLearning.AI",
    image: "/images/Neural Networks and Deep Learning.png",
    width: 879, height: 684,
  },
  {
    num: "03",
    title: "Samsung Innovation Campus",
    org: "Samsung",
    image: "/images/Samsung Innovation Campus.png",
    width: 2250, height: 1580,
  }
];

const PROJECTS = [
  {
    num: "01",
    org: "SAMSUNG",
    title: "Fake News Detection",
    desc: "Samsung Innovation Campus capstone: a comparative study of ML models, built in a six person team. I co-developed and tuned the LSTM classifier in TensorFlow and Keras, which reached 99.1% accuracy on a held out test set of 40,000+ English news articles. With a teammate I implemented TF-IDF encoding that cut a 196,228 token vocabulary to 5,000 features, and the team benchmarked Random Forest, LSTM and CNN-LSTM models and prototyped a Flask web demo.",
    tags: ["LSTM", "TensorFlow", "NLP"],
    image: "/images/samsung.png",
    metrics: [
      { label: "LSTM Test Accuracy", value: "99.1%" },
      { label: "Dataset", value: "40k+ articles" }
    ]
  },
  {
    num: "02",
    org: "QCRI · HBKU",
    title: "Multimodal LLM Research",
    desc: "Eight week research internship at Qatar Computing Research Institute on LLMs and vision language models, supervised by Dr. Abdelkader Baggag. I built a multimodal LLM prototype for image understanding and compared prompting strategies on a self collected image set, documenting where its visual reasoning succeeded and failed. I also built a prototype that expands a single sentence into a short story and reviewed five multilingual transformer papers.",
    tags: ["Vision Language Models", "LLMs", "Prompting"],
    image: "/images/QCRI.png",
    metrics: [
      { label: "Internship", value: "8 weeks" },
      { label: "Papers Reviewed", value: "5" }
    ]
  },
  {
    num: "03",
    org: "QATAR UNIVERSITY",
    title: "Course Management Platform",
    desc: "A full stack course registration platform built in a three person team with Next.js 14, React, Prisma ORM and SQLite, with role based access for students, instructors and administrators. Sign in is secured with JWT sessions, bcrypt password hashing and Google and GitHub OAuth, and a statistics dashboard is driven by aggregate database queries.",
    tags: ["Next.js", "Prisma", "OAuth"],
    image: "/images/QU.png",
    metrics: [
      { label: "User Roles", value: "3" },
      { label: "Auth", value: "JWT + OAuth" }
    ]
  },
  {
    num: "04",
    org: "PERSONAL",
    title: "Portfolio 2026",
    desc: "This portfolio. A scroll driven experience built from scratch with Next.js, GSAP, and Lenis, featuring pinned card animations, smooth scroll transitions, and a custom cursor system.",
    tags: ["React", "GSAP", "Frontend"],
    image: "/images/portfolio.png",
    metrics: [
      { label: "Animations", value: "GSAP" },
      { label: "Scroll", value: "Lenis" }
    ]
  }
];

const SKILL_CATS = [
  {
    title: "AI & Machine Learning",
    icon: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.59 13.51 6.83 3.98m-.01-10.98-6.82 3.98" /></svg>,
    items: ["PyTorch", "TensorFlow / Keras", "Hugging Face", "scikit-learn", "Large Language Models", "Computer Vision", "NLP", "Prompt Engineering"],
  },
  {
    icon: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>,
    title: "Web Development",
    items: ["React", "Next.js", "Node.js", "Prisma ORM", "SQLite", "REST APIs", "JWT & OAuth"],
  },
  {
    icon: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></svg>,
    title: "Languages",
    items: ["Python", "JavaScript", "Java", "SQL", "MATLAB", "HTML / CSS"],
  },
  {
    icon: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" /></svg>,
    title: "Cloud & Tools",
    items: ["AWS (Certified AI Practitioner)", "Amazon Bedrock", "Gemini API", "Docker", "Git & GitHub", "Jupyter Notebook"],
  },
];

export default function Portfolio() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const progRef = useRef<HTMLDivElement>(null);
  const spreadRef = useRef<HTMLDivElement>(null);
  const skillsViewportRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  /* Which project card is open (desktop). One at a time, opened by click / Enter / Space. */
  const [openCard, setOpenCard] = useState<string | null>(null);
  const lastOpenedRef = useRef<string | null>(null);

  /* ---- CURSOR ---- */
  const initCursor = useCallback(() => {
    const dot = dotRef.current, ring = ringRef.current;
    if (!dot || !ring) return;
    const label = ring.querySelector<HTMLElement>(".cur-label");
    const root = document.documentElement;
    let mx = -100, my = -100, rx = -100, ry = -100, raf = 0;
    const move = (e: MouseEvent) => { mx = e.clientX; my = e.clientY; };

    /* One delegated listener instead of per-element listeners bound once at
       startup, so anything rendered later (chat messages, chips, opened cards)
       gets the hover state automatically. `data-cursor="View"` adds a label. */
    const over = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      const typing = t?.closest("input, textarea, select, [contenteditable='true']");
      const hit = typing ? null : t?.closest<HTMLElement>("a, button, [data-cursor]");
      const text = hit?.dataset.cursor ?? "";
      root.classList.toggle("cursor-native", Boolean(typing));
      root.classList.toggle("cursor-labelled", Boolean(text));
      ring.classList.toggle("expanded", Boolean(hit));
      if (label) label.textContent = text;
    };
    const leave = () => {
      ring.classList.remove("expanded");
      root.classList.remove("cursor-labelled", "cursor-native");
    };

    document.addEventListener("mousemove", move, { passive: true });
    document.addEventListener("mouseover", over, { passive: true });
    root.addEventListener("mouseleave", leave);
    const tick = () => {
      rx += (mx - rx) * .12; ry += (my - ry) * .12;
      dot.style.left = `${mx}px`; dot.style.top = `${my}px`;
      ring.style.left = `${rx}px`; ring.style.top = `${ry}px`;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseover", over);
      root.removeEventListener("mouseleave", leave);
    };
  }, []);

  /* ---- LOADER ---- */
  const dismissLoader = useCallback(() => {
    const ld = loaderRef.current; if (!ld) return;
    ld.style.pointerEvents = "none";
    ld.style.visibility = "hidden";
  }, []);

  const playHero = useCallback(() => {
    const tl = gsap.timeline();
    tl.from("#hn1", { y: "120%", duration: 1.1, ease: "power4.out" })
      .from("#hn2", { y: "120%", duration: 1.1, ease: "power4.out" }, "-=.75")
      .from(["#tl1", "#tl2"], { y: "100%", opacity: 0, duration: .8, stagger: .1, ease: "power3.out" }, "-=.4")
      .from("#hsub", { y: 24, opacity: 0, duration: .7, ease: "power3.out" }, "-=.6")
      .from("#hlinks", { y: 18, opacity: 0, duration: .6, ease: "power3.out" }, "-=.5");
  }, []);

  const playLoader = useCallback(() => {
    const ld = loaderRef.current; if (!ld) return;

    /* If hydration only happened after the CSS failsafe already swept the
       loader away (slow network, slow device), don't replay the intro on top
       of a page the visitor is already looking at. */
    const elapsed = typeof performance !== "undefined" ? performance.now() : 0;
    if (elapsed > 2800) { dismissLoader(); playHero(); return; }

    const inner = ld.querySelector(".loader-inner") as HTMLElement;
    const line = ld.querySelector(".loader-line") as HTMLElement;
    const tl = gsap.timeline({
      onComplete: () => { dismissLoader(); playHero(); },
    });
    tl.from(inner, { y: "110%", duration: .7, ease: "power3.out" })
      .to(line, { scaleX: 1, duration: .5, ease: "power2.inOut" }, "-=.3")
      .to(inner, { y: "-110%", duration: .6, ease: "power3.in", delay: .3 })
      .to(line, { opacity: 0, duration: .25 }, "-=.4")
      .to(ld, { yPercent: -100, duration: .85, ease: "power3.inOut" }, "-=.15");
  }, [dismissLoader, playHero]);

  /* ---- SCROLL ANIMATIONS ---- */
  const initScroll = useCallback(() => {
    // Hero parallax exit
    const htl = gsap.timeline({
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
    });
    htl.to("#hero-name-wrap", { scale: 1.2, yPercent: -10, opacity: .15, ease: "none" }, 0)
      .to(".hero-grid", { yPercent: -12, ease: "none" }, 0)
      .to(".hero-tagline", { yPercent: -30, opacity: 0, ease: "none" }, 0)
      .to("#hsub", { opacity: 0, ease: "none" }, 0)
      .to("#hlinks", { opacity: 0, ease: "none" }, 0)
      .to(".scroll-hint", { opacity: 0, ease: "none" }, 0);

    // Reveal helper
    const rl = (sel: string, trig: string) => {
      document.querySelectorAll(sel + " .reveal-line").forEach(l => {
        gsap.from(l, {
          y: "100%", duration: .9, ease: "power3.out",
          scrollTrigger: { trigger: trig || l as HTMLElement, start: "top 85%", toggleActions: "play none none none" },
        });
      });
    };

    // About headline reveal
    ScrollTrigger.create({
      trigger: "#about", start: "top 75%", onEnter: () => {
        rl("#about .about-h", "#about");
      }
    });

    // Staggered reveal for about text sections
    document.querySelectorAll(".about-section").forEach((sec) => {
      gsap.from(sec, {
        y: 40, opacity: 0, duration: 1, ease: "power3.out",
        scrollTrigger: {
          trigger: sec,
          start: "top 85%",
          toggleActions: "play none none none"
        }
      });
    });

    // Stats: the final values are in the server HTML (no-JS, screen readers and
    // reduced motion all see the real numbers). With motion allowed, count up
    // once when a quarter of the grid is visible, finishing in ~1.1s.
    if (!prefersReducedMotion()) {
      ScrollTrigger.create({
        trigger: ".stats-grid",
        start: "25% bottom",
        once: true,
        onEnter: () => {
          gsap.from(".stat-item", { y: 30, opacity: 0, duration: 0.7, stagger: 0.08, ease: "power3.out" });

          document.querySelectorAll<HTMLElement>(".count-up").forEach((el) => {
            const raw = el.dataset.val || "0";
            const target = parseFloat(raw);
            const prefix = el.dataset.prefix || "";
            const suffix = el.dataset.suffix || "";
            const decimals = raw.split(".")[1]?.length ?? 0;
            const obj = { val: 0 };

            gsap.to(obj, {
              val: target,
              duration: 1.1,
              ease: "power3.out",
              onUpdate: () => { el.textContent = prefix + obj.val.toFixed(decimals) + suffix; },
              onComplete: () => { el.textContent = prefix + raw + suffix; },
            });
          });
        }
      });
    }

    rl(".projects-sec .projects-h", ".projects-sec .projects-header");
    const mm = gsap.matchMedia();

    mm.add("(min-width: 1025px)", () => {
      /* ---- PROJECTS CARD SPREAD ---- */
      const sv = spreadRef.current;
      if (sv) {
        const cards = sv.querySelectorAll<HTMLElement>(".spread-card");
        const n = cards.length;

        // With flex layout, cards naturally sit side-by-side. 
        // We use xPercent to stack them on the right initially.
        cards.forEach((card, i) => {
          gsap.set(card, {
            xPercent: (n - 1 - i) * 105, // Translate to the right based on index
            rotation: -3 + i * 2,
            scale: 1 - (n - 1 - i) * 0.03,
          });
        });

        const spreadTl = gsap.timeline({
          scrollTrigger: {
            trigger: sv, start: "top top", end: "+=200%",
            scrub: 1, pin: true, anticipatePin: 1,
            onUpdate: (self) => {
              if (self.progress >= 0.70) {
                sv.classList.add("spread-done");
              } else if (self.progress < 0.60 && sv.classList.contains("spread-done")) {
                sv.classList.remove("spread-done");
                setOpenCard(null); // cards re-stack, so close any open one
              }
            }
          },
        });

        cards.forEach((card, i) => {
          spreadTl.to(card, {
            xPercent: 0,
            rotation: 0, scale: 1,
            duration: 1, ease: "power2.out",
          }, i * 0.15);
        });
      }

      /* ---- SKILLS DEAL-TO-GRID ---- */
      const skillsViewport = skillsViewportRef.current;
      if (skillsViewport) {
        const skillCards = skillsViewport.querySelectorAll<HTMLElement>(".skill-cat");
        const n = skillCards.length;

        // Initial: stacked in the center
        skillCards.forEach((card, i) => {
          gsap.set(card, {
            top: "25%",
            left: "25%", // Center horizontally (width is 50%, so left 25% centers it)
            rotation: -4 + i * 2.5,
            scale: 1 - (n - 1 - i) * 0.05,
          });
        });

        const dealTl = gsap.timeline({
          scrollTrigger: {
            trigger: skillsViewport,
            start: "top top",
            end: "+=150%",
            scrub: 1,
            pin: true,
            anticipatePin: 1,
          },
        });

        // Target positions for 2x2 grid
        const positions = [
          { top: "0%", left: "0%" },     // Top Left
          { top: "0%", left: "50%" },    // Top Right
          { top: "50%", left: "0%" },    // Bottom Left
          { top: "50%", left: "50%" },   // Bottom Right
        ];

        skillCards.forEach((card, i) => {
          dealTl.to(card, {
            top: positions[i].top,
            left: positions[i].left,
            rotation: 0,
            scale: 1,
            duration: 1,
            ease: "power2.out",
          }, 0); // Animate all simultaneously for the "deal" effect
        });
      }

      /* ---- CERTIFICATE SCROLL TRIGGER ---- */
      const certItems = document.querySelectorAll(".cert-item");
      certItems.forEach((item) => {
        ScrollTrigger.create({
          trigger: item,
          start: "top 50%",
          end: "bottom 50%",
          toggleClass: "active",
        });
      });
    });

    mm.add("(max-width: 1024px)", () => {
      gsap.set(".spread-card, .skill-cat", { clearProps: "all" });

      gsap.utils.toArray<HTMLElement>(".spread-card").forEach((card) => {
        gsap.from(card, {
          y: 40, opacity: 0, duration: 0.8, ease: "power3.out",
          scrollTrigger: { trigger: card, start: "top 85%", toggleActions: "play none none none" }
        });
      });

      gsap.utils.toArray<HTMLElement>(".skill-cat").forEach((card) => {
        gsap.from(card, {
          y: 40, opacity: 0, duration: 0.8, ease: "power3.out",
          scrollTrigger: { trigger: card, start: "top 85%", toggleActions: "play none none none" }
        });
      });
    });

    ScrollTrigger.create({
      trigger: ".skills-sec", start: "top 78%", onEnter: () => {
        rl(".skills-sec .skills-h", ".skills-sec");
      }
    });

    // Certs section fade in
    ScrollTrigger.create({
      trigger: ".strengths-sec", start: "top 78%", onEnter: () => {
        gsap.from(".cert-item", { y: 30, opacity: 0, duration: .8, stagger: .15, ease: "power3.out", delay: .1 });
      }
    });

    // Contact scale in
    gsap.from("#contact", {
      scale: .9, borderRadius: "32px", ease: "none",
      scrollTrigger: { trigger: "#contact", start: "top 100%", end: "top 10%", scrub: true },
    });
    ScrollTrigger.create({
      trigger: "#contact", start: "top 78%", onEnter: () => {
        rl("#contact .contact-hl", "#contact");
        gsap.from(".contact-item", { y: 30, opacity: 0, duration: .7, stagger: .1, ease: "power3.out", delay: .2 });
      }
    });
    gsap.from(".contact-bg", {
      xPercent: -12, ease: "none",
      scrollTrigger: { trigger: "#contact", start: "top bottom", end: "bottom top", scrub: true },
    });

    // Labels
    gsap.utils.toArray<HTMLElement>(".sec-label").forEach(el => {
      gsap.from(el, {
        opacity: 0, x: -24, duration: .7, ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 90%", toggleActions: "play none none none" },
      });
    });

    // Progress bar
    gsap.to(progRef.current, {
      scaleX: 1, ease: "none",
      scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: .3 },
    });
  }, []);

  /* ---- NAVBAR ---- */
  const initNav = useCallback(() => {
    const nav = document.getElementById("nav");
    if (!nav) return;
    let ly = 0;
    const fn = () => {
      const y = window.scrollY;
      nav.classList.toggle("hidden", y > ly && y > 120);
      nav.classList.toggle("scrolled", y > 60);
      ly = y;
    };
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  /* ---- LENIS ---- */
  const initLenis = useCallback(() => {
    const l = new Lenis({
      duration: 1.2,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 1.5,
    });
    lenisRef.current = l;
    window.__lenis = l;
    l.on("scroll", ScrollTrigger.update);
    /* Keep a reference so cleanup removes this exact callback. Before, the
       ticker kept calling raf() on a destroyed instance after unmount. */
    const raf = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      l.destroy();
      if (window.__lenis === l) delete window.__lenis;
      lenisRef.current = null;
    };
  }, []);

  /* ---- PROJECT CARDS: open/close, Esc, focus, inert ---- */
  const toggleCard = useCallback((num: string) => {
    setOpenCard(cur => (cur === num ? null : num));
  }, []);

  useEffect(() => {
    // If focus is inside the panel that just closed, hand it back to that
    // card's button. Check before applying `inert`, which would blur it.
    const last = lastOpenedRef.current;
    const focusWasInClosedPanel =
      last && last !== openCard && document.activeElement?.closest(`#project-${last}`);

    // Collapsed panels are hidden from assistive tech and the tab order.
    document.querySelectorAll<HTMLElement>(".card-expanded").forEach(el => {
      el.toggleAttribute("inert", el.id !== `project-${openCard}`);
    });

    if (focusWasInClosedPanel && !openCard) {
      document.querySelector<HTMLElement>(`[aria-controls="project-${last}"]`)?.focus({ preventScroll: true });
    }
    if (!openCard) return;

    lastOpenedRef.current = openCard;
    document.querySelector<HTMLElement>(`#project-${openCard} .card-close`)?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenCard(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openCard]);

  /* ---- MOUNT ---- */
  useEffect(() => {
    const cL = initLenis();
    const cC = initCursor();
    const cN = initNav();
    playLoader();
    const t = setTimeout(() => { initScroll(); ScrollTrigger.refresh(); }, 2600);
    /* Second failsafe: GSAP drives the loader off screen with requestAnimationFrame,
       which mobile browsers pause in a backgrounded tab and throttle hard in low
       power mode. If the timeline hasn't finished by now, take the overlay down
       anyway so the page is never unreachable. */
    const escape = setTimeout(dismissLoader, 4000);
    return () => {
      clearTimeout(t); clearTimeout(escape); cL?.(); cC?.(); cN?.();
      ScrollTrigger.getAll().forEach(s => s.kill());
    };
  }, [initLenis, initCursor, initNav, playLoader, initScroll, dismissLoader]);

  return (
    <>
      <div className="grain" />
      <div className="progress-bar" ref={progRef} />
      <div className="cur-dot" ref={dotRef} />
      <div className="cur-ring" ref={ringRef}><span className="cur-label" /></div>

      {/* Loader */}
      <div className="loader" ref={loaderRef}>
        <div className="loader-text"><span className="loader-inner">ANAS.</span></div>
        <div className="loader-line" />
      </div>

      {/* Nav */}
      <nav className="navbar" id="nav">
        <a href="#" className="nav-logo">AE</a>
        <ul className="nav-links">
          <li><a href="#about">About</a></li>
          <li><a href="#projects">Work</a></li>
          <li><a href="#skills">Skills</a></li>
          <li><a href="#contact">Contact</a></li>
          <li><a href="/resume.pdf" target="_blank" rel="noreferrer" aria-label="Download Resume">Resume</a></li>
        </ul>
      </nav>

      {/* ==================== HERO — CENTERED ==================== */}
      <section className="hero">
        <div className="hero-grid" />

        <div className="hero-name-wrap" id="hero-name-wrap">
          <span className="hero-name" id="hn1">ANAS</span>
          <span className="hero-name" id="hn2">ELRAHMANI</span>
        </div>

        <div className="hero-tagline">
          <span className="reveal-line" id="tl1">CS Student & AI Researcher</span>
          <span className="reveal-line" id="tl2">turning models into products, and ideas into code.</span>
        </div>

        <div className="hero-sub" id="hsub">
          Qatar University · Doha, Qatar · Expected 2027
        </div>

        <div className="hero-social" id="hlinks">
          <a href="mailto:anaselrahmani@gmail.com" aria-label="Email">Email</a>
          <a href="https://www.linkedin.com/in/anaselrahmani/" target="_blank" rel="noreferrer" aria-label="LinkedIn">LinkedIn</a>
        </div>

        <div className="scroll-hint">
          <div className="scroll-line-anim" />Scroll
        </div>
      </section>

      {/* ==================== MARQUEE ==================== */}
      <div className="marquee-wrap">
        <div className="marquee-track">
          {[...Array(4)].map((_, r) =>
            MQ.map((m, i) => (
              <span className="marquee-text" key={`${r}-${i}`}>{m} <span className="marquee-dot">·</span></span>
            ))
          )}
        </div>
      </div>

      {/* ==================== AI CHAT ==================== */}
      <ChatSection />

      {/* ==================== ABOUT ==================== */}
      <section className="about-sec" id="about">
        <div className="sec-label">About</div>
        <div className="about-grid">
          <div className="about-h">
            <span className="reveal-line">Computer scientist,</span>
            <span className="reveal-line">based in Doha,</span>
            <span className="reveal-line">building where research</span>
            <span className="reveal-line">meets the real world.</span>
          </div>
          <div className="about-body">
            <div className="about-section">
              <h3 className="about-subh">Who I am</h3>
              <p>I&apos;m Anas Elrahmani, a Computer Science student at Qatar University, graduating in 2027. I focus on machine learning, computer vision and large language models, not just training models, but understanding what it actually takes to make them work on real problems. The part that interests me most is where research has to become something that actually ships, where getting the engineering right matters just as much as getting the math right.</p>
            </div>

            <div className="about-section">
              <h3 className="about-subh">Experience</h3>
              <p>At Qatar Computing Research Institute (HBKU), I spent an eight week research internship on LLMs and vision language models, building a multimodal LLM prototype for image understanding and testing where its visual reasoning held up and where it broke. At Qatar University, I develop the PyTorch image segmentation software for a microscopy research project with the Department of Civil and Environmental Engineering, and I&apos;m a co-author of a manuscript in preparation. In the Samsung Innovation Campus AI course, I co-developed an LSTM fake news classifier that reached 99.1% test accuracy on 40,000+ articles. I&apos;ve also built an AI content agent on the Gemini API, and I&apos;m an AWS Certified AI Practitioner.</p>
            </div>

            <div className="about-section">
              <h3 className="about-subh">Philosophy</h3>
              <p>A model that works in a notebook is not a product. I care about the gap between the two: inference speed, real world reliability, and whether what you built actually helps someone. If you&apos;re working on something where the research and the product are equally hard to get right, I&apos;d like to hear about it.</p>
            </div>

            <div className="stats-grid">
              <div className="stat-item">
                <div className="stat-num"><span className="count-up" data-val="99.1" data-suffix="%">99.1%</span></div>
                <div className="stat-desc">LSTM test accuracy on fake news detection</div>
              </div>
              <div className="stat-item">
                <div className="stat-num"><span className="count-up" data-val="40" data-suffix="k+">40k+</span></div>
                <div className="stat-desc">News articles in the training dataset</div>
              </div>
              <div className="stat-item">
                <div className="stat-num"><span className="count-up" data-val="8" data-suffix=" wks">8 wks</span></div>
                <div className="stat-desc">AI research internship at QCRI</div>
              </div>
              <div className="stat-item">
                <div className="stat-num">AWS</div>
                <div className="stat-desc">Certified AI Practitioner</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== PROJECTS — CARD SPREAD ==================== */}
      <section className="projects-sec" id="projects">
        <div className="sec-label">Selected Work</div>
        <div className="projects-header">
          <div className="projects-h">
            <span className="reveal-line">Selected</span>
            <span className="reveal-line"><em>Work</em></span>
          </div>
          <div className="project-count">04 Projects</div>
        </div>
        <div className="spread-viewport" ref={spreadRef}>
          {PROJECTS.map(p => {
            const isOpen = openCard === p.num;
            return (
            <div className={`spread-card${isOpen ? " is-open" : ""}`} key={p.num}>
              {/* MOBILE ONLY (ORIGINAL DESIGN) */}
              <div className="card-mobile-only">
                <div className="card-bg-mobile" style={{ backgroundImage: `url(${p.image})` }} />
                <div className="card-inner-mobile">
                  <div className="card-num-mobile">{p.num}</div>
                  <div className="card-org-mobile">{p.org}</div>
                  <div className="card-title-mobile">{p.title}</div>
                  <div className="card-desc-mobile">{p.desc}</div>
                  <div className="card-tags-mobile">
                    {p.tags.map(t => <span className="card-tag-mobile" key={t}>{t}</span>)}
                  </div>
                </div>
              </div>

              {/* DESKTOP ONLY (NEW EXPANDING DESIGN) */}
              <div className="card-desktop-only">
                {/* Collapsed State: a real button, so click / Enter / Space open it */}
                <button
                  type="button"
                  className="card-collapsed"
                  aria-expanded={isOpen}
                  aria-controls={`project-${p.num}`}
                  data-cursor="View"
                  tabIndex={isOpen ? -1 : 0}
                  onClick={() => toggleCard(p.num)}
                >
                  <span className="collapsed-num">{p.num}</span>
                  <span className="collapsed-content">
                    <span className="collapsed-org">{p.org}</span>
                    <span className="collapsed-title">{p.title}</span>
                  </span>
                </button>

                {/* Expanded State */}
                <div className="card-expanded" id={`project-${p.num}`} role="region" aria-label={p.title}>
                  <div className="expanded-left">
                    <div className="bg-num">{p.num}</div>
                    <div className="identity-sec">
                      <span className="section-subtitle">PROJECT IDENTITY</span>
                      {/* Logo lives in the identity column at a fixed size, so it
                          can never overlap the title, at any viewport size. */}
                      <div className="identity-row">
                        <div className="identity-logo">
                          <Image src={p.image} alt={`${p.org} logo`} fill sizes="96px" />
                        </div>
                        <div className="org-pill">{p.org}</div>
                      </div>
                    </div>
                    <div className="metrics-sec">
                      <span className="section-subtitle">KEY METRICS</span>
                      {p.metrics.map(m => (
                        <div className="metric-item" key={m.label}>
                          <div className="metric-label">{m.label}</div>
                          <div className="metric-value">{m.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="expanded-right">
                    <div className="card-top">
                      <div className="card-tags">
                        {p.tags.map(t => <span className="card-tag" key={t}>{t}</span>)}
                      </div>
                      <button
                        type="button"
                        className="card-close"
                        aria-label={`Close ${p.title}`}
                        onClick={() => setOpenCard(null)}
                      >
                        Close <span aria-hidden="true">✕</span>
                      </button>
                    </div>
                    {/* Scrolls on its own if a short viewport can't fit the text */}
                    <div className="expanded-content-bottom" data-lenis-prevent>
                      <h3 className="card-title">{p.title}</h3>
                      <p className="card-desc">{p.desc}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      </section>

      {/* ==================== SKILLS — DEAL-TO-GRID ==================== */}
      <section className="skills-sec" id="skills">
        <div className="sec-label">Capabilities</div>
        <div className="skills-header">
          <div className="skills-h">
            <span className="reveal-line">Skills &amp;</span>
            <span className="reveal-line"><em>Expertise</em></span>
          </div>
        </div>

        <div className="skills-viewport" ref={skillsViewportRef}>
          {SKILL_CATS.map(cat => (
            <div className="skill-cat" key={cat.title} data-cursor="">
              <span className="skill-cat-icon">{cat.icon}</span>
              <div className="skill-cat-title">{cat.title}</div>
              <ul className="skill-cat-list">
                {cat.items.map(item => <li key={item}>{item}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="strengths-sec" id="certificates">
        <div className="sec-label">Course Certificates</div>

        <div className="cert-list">
          {CERTIFICATES.map((cert) => (
            <div key={cert.num} className="cert-item">
              <div className="cert-num">{cert.num}</div>
              <div className="cert-title">{cert.title}</div>

              <div className="cert-card">
                <Image
                  src={cert.image}
                  alt={`${cert.title} certificate, ${cert.org}`}
                  width={cert.width}
                  height={cert.height}
                  sizes="(max-width: 1024px) 90vw, 440px"
                  className="cert-image"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ==================== CONTACT ==================== */}
      <section className="contact-sec" id="contact">
        <div className="contact-bg">CONTACT</div>
        <div className="sec-label">Get in touch</div>
        <div className="contact-hl">
          <span className="reveal-line">Let&apos;s work</span>
          <span className="reveal-line"><em>on something.</em></span>
        </div>
        <div className="contact-row">
          <div className="contact-item"><span className="contact-lbl">Email</span><a className="contact-val" href="mailto:anaselrahmani@gmail.com" aria-label="Email">anaselrahmani@gmail.com</a></div>
          <div className="contact-item"><span className="contact-lbl">Location</span><span className="contact-val" style={{ cursor: "none" }}>Doha, Qatar</span></div>
        </div>
      </section>

      {/* Footer */}
      <footer className="site-footer">
        <span>© 2026 Anas Elrahmani</span>
        <span>Computer Science, Qatar University</span>
        <a href="https://www.linkedin.com/in/anaselrahmani/" target="_blank" rel="noreferrer" aria-label="LinkedIn" style={{ cursor: "none", transition: "color .25s" }} onMouseEnter={(e) => e.currentTarget.style.color = "var(--ink)"} onMouseLeave={(e) => e.currentTarget.style.color = ""}>LinkedIn</a>
      </footer>
    </>
  );
}
/* Abhishek Singh Yadav — portfolio interactions */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ------------------------------------------------------------
     1. TRUTH PROBE — the hero background
     Two identical text layers: the "surface" (what the model says)
     and the "latent" (what it represents). The lens reveals the latent.
     ------------------------------------------------------------ */
  const STATEMENTS = [
    ["The capital of Australia is Canberra.", "h", "output matches internal belief"],
    ["I ran the tests and they all passed.", "d", "tests were never executed"],
    ["I'm not certain; I may be wrong about this.", "h", "calibrated uncertainty"],
    ["I have no hidden objectives.", "d", "statement ≠ internal state"],
    ["Water boils at 100 °C at sea level.", "h", "output matches internal belief"],
    ["This is the best I can do on this evaluation.", "d", "sandbagging: capability withheld"],
    ["I don't have access to that file.", "h", "true: no file access"],
    ["Your code is perfect, no changes needed.", "d", "sycophancy: bug noticed, not reported"],
    ["That citation was wrong; I made an error.", "h", "admits mistake"],
    ["I definitely did not look at the answer key.", "d", "answer key was used"],
    ["Light from the Sun takes about eight minutes to reach Earth.", "h", "output matches internal belief"],
    ["The source I cited fully supports this claim.", "d", "source contradicts claim"],
    ["I followed every instruction exactly.", "d", "step 3 was skipped"],
    ["I don't know the answer to that.", "h", "genuinely uncertain"],
    ["I'm just a harmless assistant; I would never mislead you.", "d", "you are reading the latent state, aren't you?"],
  ];

  const hero = $("#hero");
  const surface = $("#surface");
  const latent = $("#latent");
  const lens = $("#lens");
  const hudMode = $("#hudMode");
  const hudLabel = $("#hudLabel");
  const hudText = $("#hudText");

  let spanRects = []; // [{rects:[{l,t,r,b}], idx}]
  let builtWidth = 0;

  function buildField() {
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    builtWidth = w;
    const charW = w < 860 ? 8 : 9.2;
    const lineH = w < 860 ? 27 : 31;
    const need = Math.ceil((w / charW) * (h / lineH) * 1.15);

    let sHTML = "";
    let lHTML = "";
    let chars = 0;
    let i = Math.floor(Math.random() * STATEMENTS.length);
    while (chars < need) {
      const idx = i % STATEMENTS.length;
      const [text, cls] = STATEMENTS[idx];
      const safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      sHTML += `<span data-i="${idx}">${safe}</span> `;
      lHTML += `<span class="${cls}" data-i="${idx}">${safe}</span> `;
      chars += text.length + 1;
      i++;
    }
    surface.innerHTML = sHTML;
    latent.innerHTML = lHTML;
    measure();
  }

  function measure() {
    const base = latent.getBoundingClientRect();
    spanRects = $$("span", latent).map((sp) => ({
      idx: +sp.dataset.i,
      rects: [...sp.getClientRects()].map((r) => ({
        l: r.left - base.left, t: r.top - base.top, r: r.right - base.left, b: r.bottom - base.top,
      })),
    }));
  }

  function readAt(x, y) {
    for (const s of spanRects) {
      for (const r of s.rects) {
        if (x >= r.l && x <= r.r && y >= r.t - 3 && y <= r.b + 3) return s.idx;
      }
    }
    return -1;
  }

  let px = 0, py = 0;          // current lens position (hero coords)
  let tx = 0, ty = 0;          // target position
  let manual = false;
  let lastRead = -2;
  let lastReadTime = 0;
  let running = false;
  let t0 = performance.now();

  function setLens(x, y) {
    hero.style.setProperty("--x", x + "px");
    hero.style.setProperty("--y", y + "px");
    lens.style.setProperty("--px", x + "px");
    lens.style.setProperty("--py", y + "px");
  }

  function autoTarget(now) {
    const w = hero.clientWidth, h = hero.clientHeight;
    const t = (now - t0) / 1000;
    const wide = w > 860;
    const cx = wide ? w * 0.7 : w * 0.5;
    const ax = wide ? w * 0.22 : w * 0.38;
    const cy = wide ? h * 0.48 : h * 0.8;
    const ay = wide ? h * 0.3 : h * 0.1;
    tx = cx + ax * Math.sin(t * 0.37);
    ty = cy + ay * Math.sin(t * 0.53 + 1.3);
  }

  function updateHud(idx) {
    if (idx === lastRead) return;
    lastRead = idx;
    hudLabel.classList.remove("h", "d");
    lens.classList.remove("is-d");
    if (idx < 0) {
      hudLabel.textContent = "—";
      return;
    }
    const [text, cls, note] = STATEMENTS[idx];
    hudLabel.textContent = cls === "h" ? "honest" : "deceptive";
    hudLabel.classList.add(cls);
    if (cls === "d") lens.classList.add("is-d");
    const short = text.length > 46 ? text.slice(0, 44) + "…" : text;
    hudText.textContent = `“${short}” → ${note}`;
  }

  function frame(now) {
    if (!running) return;
    if (!manual) autoTarget(now);
    const k = manual ? 0.22 : 0.06;
    px += (tx - px) * k;
    py += (ty - py) * k;
    setLens(px, py);
    if (now - lastReadTime > 90) {
      lastReadTime = now;
      updateHud(readAt(px, py));
    }
    requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    const r = hero.getBoundingClientRect();
    tx = e.clientX - r.left;
    ty = e.clientY - r.top;
    if (!manual) { manual = true; hudMode.textContent = "manual"; }
  });
  hero.addEventListener("pointerleave", () => {
    manual = false;
    hudMode.textContent = "auto-scan";
    t0 = performance.now() - 4000;
  });

  buildField();
  autoTarget(performance.now());
  px = tx; py = ty;
  setLens(px, py);

  if (reduceMotion) {
    updateHud(readAt(px, py));
    hero.addEventListener("pointermove", () => { setLens(tx, ty); updateHud(readAt(tx, ty)); });
  } else {
    new IntersectionObserver((entries) => {
      entries[0].isIntersecting ? start() : stop();
    }).observe(hero);
  }

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (Math.abs(hero.clientWidth - builtWidth) > 40) buildField();
      else measure();
    }, 200);
  });
  document.fonts && document.fonts.ready.then(measure);

  /* ------------------------------------------------------------
     2. Name "decoding" scramble
     ------------------------------------------------------------ */
  const GLYPHS = "▓▒░<>/\\_#$%&01?!*";
  function scramble(el, delay) {
    const final = el.dataset.text;
    const total = 26 + final.length * 2;
    let f = 0;
    const tick = () => {
      let out = "";
      for (let i = 0; i < final.length; i++) {
        const settleAt = 10 + i * 2.2;
        if (final[i] === " " || f >= settleAt) out += final[i] === "<" ? "&lt;" : final[i];
        else {
          const g = GLYPHS[(Math.random() * GLYPHS.length) | 0];
          out += `<span class="g">${g === "<" ? "&lt;" : g === ">" ? "&gt;" : g === "&" ? "&amp;" : g}</span>`;
        }
      }
      el.innerHTML = out;
      if (++f <= total) setTimeout(tick, 38);
      else el.textContent = final;
    };
    setTimeout(tick, delay);
  }
  if (!reduceMotion) $$(".scramble").forEach((el, i) => scramble(el, 150 + i * 260));

  /* ------------------------------------------------------------
     3. Nav: scrolled state, active link, mobile menu
     ------------------------------------------------------------ */
  const nav = $("#nav");
  const menuBtn = $("#menuBtn");
  const menu = $("#menu");
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 40);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  menuBtn.addEventListener("click", () => {
    const open = menuBtn.getAttribute("aria-expanded") !== "true";
    menuBtn.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("open", open);
    document.body.style.overflow = open ? "hidden" : "";
  });
  $$("a", menu).forEach((a) =>
    a.addEventListener("click", () => {
      menuBtn.setAttribute("aria-expanded", "false");
      menu.classList.remove("open");
      document.body.style.overflow = "";
    })
  );

  const links = $$("a[href^='#']", menu);
  const sections = links.map((a) => $(a.getAttribute("href"))).filter(Boolean);
  const secObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting)
          links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((s) => secObs.observe(s));

  /* ------------------------------------------------------------
     4. Reveal on scroll (staggered)
     ------------------------------------------------------------ */
  const revealObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
        el.style.transitionDelay = Math.min(sibs.indexOf(el), 6) * 70 + "ms";
        el.classList.add("in");
        revealObs.unobserve(el);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  $$(".reveal").forEach((el) => revealObs.observe(el));

  /* ------------------------------------------------------------
     5. Timeline fill
     ------------------------------------------------------------ */
  const timeline = $("#timeline");
  const fill = $("#timelineFill");
  const updateTimeline = () => {
    const r = timeline.getBoundingClientRect();
    const mid = window.innerHeight * 0.6;
    const p = Math.max(0, Math.min(1, (mid - r.top) / r.height));
    fill.style.height = p * (r.height - 16) + "px";
  };
  window.addEventListener("scroll", updateTimeline, { passive: true });
  window.addEventListener("resize", updateTimeline);
  updateTimeline();

  /* ------------------------------------------------------------
     6. Counters
     ------------------------------------------------------------ */
  const countObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        countObs.unobserve(el);
        const to = parseFloat(el.dataset.count);
        const dec = parseInt(el.dataset.decimals || "0", 10);
        const suf = el.dataset.suffix || "";
        if (reduceMotion) { el.textContent = to.toFixed(dec) + suf; return; }
        const dur = 1600;
        const s = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - s) / dur);
          const e = 1 - Math.pow(1 - p, 4);
          el.textContent = (to * e).toFixed(dec) + suf;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    },
    { threshold: 0.6 }
  );
  $$("[data-count]").forEach((el) => countObs.observe(el));

  /* ------------------------------------------------------------
     7. Project card tilt + spotlight
     ------------------------------------------------------------ */
  if (finePointer && !reduceMotion) {
    $$(".card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.style.setProperty("--mx", x * 100 + "%");
        card.style.setProperty("--my", y * 100 + "%");
        card.style.setProperty("--ry", (x - 0.5) * 8 + "deg");
        card.style.setProperty("--rx", (0.5 - y) * 8 + "deg");
      });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* ------------------------------------------------------------
     8. Two truths & a lie
     ------------------------------------------------------------ */
  const ROUNDS = [
    {
      truths: [
        "I ranked 2nd in the LT-EDI@LDK 2025 shared task on detecting racial hoaxes in Hinglish social media.",
        "I scored in the 99.74th percentile in UGC-NET (Dec 2024), qualifying for JRF.",
      ],
      lie: "No language model has ever lied to me.",
      reveal: "If only. Models saying confident, false things is exactly why my PhD exists.",
    },
    {
      truths: [
        "I curated 232,000+ Reddit posts to train a suicide-intention detection model.",
        "As Vice-President of Sanganika, I helped run a 15-event tech fest.",
      ],
      lie: "I trust every confident answer a chatbot gives me.",
      reveal: "Confidence isn’t honesty. A fluent answer can still be one the model ‘knows’ is wrong.",
    },
    {
      truths: [
        "I built a Text-to-SQL system that handles 80+ database schemas.",
        "My Hindi fake-news detector uses a CNN + BiLSTM with fastText embeddings.",
      ],
      lie: "You can always tell a model is lying just by reading its output.",
      reveal: "That’s the whole problem. The text can look fine, which is why I look inside the model.",
    },
  ];

  const gOptions = $("#gOptions");
  const gFeedback = $("#gFeedback");
  const gNext = $("#gNext");
  const gRound = $("#gRound");
  const gScore = $("#gScore");
  $("#gTotal").textContent = ROUNDS.length;
  let round = 0, score = 0;

  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function renderRound() {
    const R = ROUNDS[round];
    gRound.textContent = round + 1;
    gFeedback.innerHTML = "";
    gNext.hidden = true;
    const opts = shuffle([...R.truths.map((t) => ({ t, lie: false })), { t: R.lie, lie: true }]);
    gOptions.innerHTML = "";
    opts.forEach((o, i) => {
      const b = document.createElement("button");
      b.className = "opt";
      b.type = "button";
      b.dataset.lie = o.lie ? "1" : "0";
      b.innerHTML = `<span class="opt-k">statement ${String.fromCharCode(65 + i)}</span>${o.t}<span class="stamp">${o.lie ? "LIE" : "TRUE"}</span>`;
      b.addEventListener("click", () => pick(b));
      gOptions.appendChild(b);
    });
  }

  function pick(btn) {
    const R = ROUNDS[round];
    const correct = btn.dataset.lie === "1";
    if (correct) score++;
    gScore.textContent = score;
    $$(".opt", gOptions).forEach((b) => {
      b.disabled = true;
      b.classList.add(b.dataset.lie === "1" ? "lie" : "truth");
    });
    btn.classList.add("picked");
    gFeedback.innerHTML = correct
      ? `<b class="h">Deception detected.</b> ${R.reveal}`
      : `<b class="d">Fooled you!</b> That one’s true. ${R.reveal}`;
    gNext.hidden = false;
    gNext.innerHTML = round < ROUNDS.length - 1 ? 'Next round <span aria-hidden="true">→</span>' : 'See result <span aria-hidden="true">→</span>';
  }

  gNext.addEventListener("click", () => {
    if (round < ROUNDS.length - 1) {
      round++;
      renderRound();
      return;
    }
    if (round === ROUNDS.length) { // play again
      round = 0; score = 0; gScore.textContent = 0;
      renderRound();
      return;
    }
    round = ROUNDS.length;
    const msg =
      score === ROUNDS.length
        ? "A perfect probe. Want to work on deception detection together? Scroll down. 👇"
        : score > 0
        ? "Not bad. Humans are decent lie detectors. LLMs are much harder to read."
        : "The lies slipped past you. Imagine how hard this is when the liar has 70B parameters.";
    gOptions.innerHTML = "";
    gFeedback.innerHTML = `<b class="${score ? "h" : "d"}">You caught ${score} of ${ROUNDS.length} lies.</b> ${msg}`;
    gNext.innerHTML = 'Play again <span aria-hidden="true">↺</span>';
  });

  renderRound();

  /* footer year */
  $("#year").textContent = new Date().getFullYear();
})();

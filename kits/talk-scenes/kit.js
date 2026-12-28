// The kit every scene is built from: easing, small DOM helpers, titles, the red burst, the
// glass card, the measured swirl curves and the speaker's face position. Exposed as window.TK.
// Scenes live in beats/*.js and register themselves on TK.beats; engine.js draws them.
(() => {
  const E = window.EDIT, S = E.style, F = window.FACES;
  E.captions = window.CAPS;
  // The frame is 1080 x 1920 unless the edit gives its own size (E.size), e.g. [1440, 1080].
  const [W, H] = E.size || [1080, 1920], CX = W / 2;
  const DEFAULTS = { ...S };
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const out = (p) => 1 - Math.pow(1 - clamp(p), 3);
  const out5 = (p) => 1 - Math.pow(1 - clamp(p), 5);
  const back = (p) => { p = clamp(p); const c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  const prog = (t, start, dur) => clamp((t - start) / dur);
  const words = (text) => text.split(" ").map((w) => `<span class="w">${w}</span>`).join(" ");
  /** Words a scene shows. Returns the text written in the scene (`fallback`) unless an override
   *  table (window.TALK_TEXT, { key: words }) names another; talk-edit's own page sets no table,
   *  so it always shows the fallback. The video-editor templates made by tools/to-editor.mjs
   *  fill the table from the user's settings. */
  const txt = (key, fallback) => { const o = window.TALK_TEXT; return o && typeof o[key] === "string" && o[key] !== "" ? o[key] : fallback; };
  /** A word arriving: fades in from a blur. */
  const arrive = (w, p) => { w.style.opacity = p; w.style.filter = p < 1 ? `blur(${(1 - p) * 10}px)` : ""; };

  const stage = $("#stage"), gfx = $("#gfx"), titles = $("#titles"), capEl = $("#cap");
  const cardWrap = $("#cardWrap"), popWrap = $("#popWrap"), talk = $("#talk"), person = $("#person");
  stage.classList.add(E.theme);
  // e-<name>: lets an edit style its own background (css/<scene file>.css) without touching the others
  stage.classList.add(`e-${E.look || E.name}`); // E.look: share another edit's look (css scoped to .e-<name>)
  // A frame wider than tall (16:9): style.css moves the graphics anchor and the titles beside the speaker card.
  stage.classList.toggle("wide", W > H);
  stage.style.width = `${W}px`; stage.style.height = `${H}px`; capEl.style.width = `${W}px`;
  // An edit longer than the speaker clip names a repeated copy of it (E.footage); the face track repeats too.
  if (E.footage) { talk.src = E.footage.video; person.src = E.footage.cutout; }

  // ---- Small helpers ---------------------------------------------------------------------------
  const io = (p) => { p = clamp(p); return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
  const ico = (name, size, cls = "") => { const d = el("div", `ic ${cls}`, window.ICON[name]); d.style.width = `${size}px`; return d; };
  const put = (e, x, y, sc = 1, extra = "") => (e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${sc}) ${extra}`);
  const soft = (e, p) => { e.style.opacity = clamp(p); e.style.filter = p < 1 ? `blur(${(1 - clamp(p)) * 10}px)` : ""; };
  /** A smooth curve through measured [time, value] points (Catmull-Rom), held flat past the ends. */
  function curve(pts) {
    return (t) => {
      if (t <= pts[0][0]) return pts[0][1];
      const n = pts.length - 1;
      if (t >= pts[n][0]) return pts[n][1];
      let i = 0;
      while (pts[i + 1][0] < t) i++;
      const p0 = pts[Math.max(0, i - 1)][1], p1 = pts[i][1], p2 = pts[i + 1][1], p3 = pts[Math.min(n, i + 2)][1];
      const u = (t - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
      return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
    };
  }
  // The opening swirl, tracked on the reference frame by frame (card 01, 24 readings a second):
  // degrees turned so far, and distance from the centre as a share of the resting distance.
  // It spins about 1.5 turns, fastest at the start; the cards dive to the centre at 1.0 s as the
  // badge lands, then spread out again while the spin eases to rest by 3.5 s.
  const SPIN = curve([[0, 0], [0.083, 116], [0.167, 168], [0.25, 205], [0.334, 233], [0.417, 250], [0.5, 268], [0.584, 283], [0.667, 296], [0.751, 307], [0.834, 326], [0.918, 345], [1.0, 368], [1.084, 393], [1.168, 418], [1.251, 439], [1.335, 455], [1.5, 476], [1.668, 494], [1.835, 510], [2.0, 521], [2.17, 529], [2.336, 536], [2.5, 541], [2.67, 546], [2.836, 550], [3.0, 553], [3.17, 556], [3.34, 559], [3.5, 561]]);
  const REACH = curve([[0, 0.81], [0.083, 0.83], [0.167, 0.9], [0.25, 0.99], [0.334, 1.04], [0.417, 1.07], [0.5, 1.03], [0.584, 0.93], [0.667, 0.8], [0.751, 0.67], [0.834, 0.56], [0.918, 0.44], [1.0, 0.38], [1.084, 0.37], [1.168, 0.44], [1.251, 0.48], [1.335, 0.52], [1.5, 0.61], [1.668, 0.69], [1.835, 0.75], [2.0, 0.81], [2.17, 0.86], [2.336, 0.9], [2.5, 0.94], [2.67, 0.96], [2.836, 0.975], [3.0, 0.985], [3.17, 0.995], [3.5, 1]]);

  // ---- Titles ---------------------------------------------------------------------------------
  /** "bar": first line on a highlight that wipes in from the left, words 0.13 s apart.
   *  "label": two small lines inside four red corner marks.
   *  "plain": one white line with a thin red rule under it. */
  function title(d) {
    const root = el("div", `title t-${d.kind}`);
    if (d.top) root.style.top = `${d.top}px`;
    root.innerHTML = d.kind === "bar"
      ? `<div class="t-l1"><i class="t-bg"></i>${words(d.l1)}</div><div class="t-l2">${words(d.l2)}</div>`
      : d.kind === "plain"
        ? `<div class="t-l1">${words(d.l1)}${d.rule ? '<i class="t-rule"></i>' : ""}</div>`
        : `<div class="t-box"><i></i><i></i><i></i><i></i><div class="t-l1">${words(d.l1)}</div><div class="t-l2">${words(d.l2)}</div></div>`;
    const ws = [...root.querySelectorAll(".w")], bg = root.querySelector(".t-bg"), rule = root.querySelector(".t-rule"), corners = [...root.querySelectorAll(".t-box > i")];
    return {
      root,
      update(t) {
        if (d.instant) t += 10; // already on screen at the cut
        if (bg) bg.style.clipPath = `inset(0 ${(1 - out(prog(t, 0.04, 0.3))) * 100}% 0 0)`;
        const step = d.kind === "label" ? 0.035 : 0.13;
        ws.forEach((w, i) => arrive(w, prog(t, (d.kind === "label" ? 0 : 0.06) + i * step, d.kind === "label" ? 0.14 : 0.2)));
        if (rule) rule.style.transform = `scaleX(${out(prog(t, 0.3, 0.6))})`;
        corners.forEach((c) => (c.style.opacity = prog(t, 0.05, 0.25)));
      },
    };
  }

  // ---- Pieces shared by the graphics ----------------------------------------------------------
  /** The red disc that bursts out behind something: a see-through gradient fill that fades
   *  fast and a thin bright rim that lingers. */
  function pulse(root, size) {
    const d = el("div", "pulse", "<i></i>");
    d.style.width = d.style.height = `${size}px`;
    root.prepend(d);
    return (t, at, y = 0) => {
      const p = prog(t, at, 0.3), life = prog(t, at, 1.15);
      d.style.transform = `translate(-50%,-50%) translate(0px,${y}px) scale(${lerp(0.3, 1, out5(p)) + 0.05 * life})`;
      d.style.opacity = t < at || life >= 1 ? 0 : 1;
      d.firstChild.style.opacity = 1 - out(prog(t, at + 0.12, 0.7));
      d.style.setProperty("--rim", 1 - prog(t, at + 0.3, 0.8));
    };
  }
  /** A glass card: icon, a rule, its number and a two-line name. */
  function card(it, i) {
    const c = el("div", "o-card", `<div class="o-ic">${window.ICON[it.icon]}</div><div class="o-rule"></div><div class="o-num">${String(i + 1).padStart(2, "0")}</div><div class="o-label">${it.label.split("|").map(words).join("<br>")}</div>`);
    return { c, num: c.children[2], ws: [...c.querySelectorAll(".w")] };
  }

  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  const lockCache = new Map();
  /** Where the face is: one steady place per section ("locked"), or a smoothed track ("follow"). */
  function face(s, t) {
    const follow = S.follow === "follow";
    if (!follow && lockCache.has(s.from)) return lockCache.get(s.from);
    let from = follow ? t - 0.7 : s.from, to = follow ? t + 0.7 : s.to;
    const loop = F.list.length / F.fps;
    if (from >= loop) { const back = Math.floor(from / loop) * loop; from -= back; to -= back; }
    const list = F.list.slice(Math.max(0, Math.floor(from * F.fps)), Math.min(F.list.length, Math.ceil(to * F.fps) + 1));
    const pick = (k) => (follow ? list.reduce((n, f) => n + f[k], 0) / list.length : median(list.map((f) => f[k])));
    const f = { cx: pick("cx"), cy: pick("cy"), top: pick("top") };
    if (!follow) lockCache.set(s.from, f);
    return f;
  }

  /** An icon or logo the user may swap. `own` is the markup the scene draws; when the editor names another
   *  (window.TALK_ICON = { key: svg markup }), that one is shown in the same box instead. */
  const icon = (key, own) => { const o = window.TALK_ICON; return o && typeof o[key] === "string" && o[key] ? `<span class="tk-swap">${o[key]}</span>` : own; };
  /** A picture the user may swap: the address of their image for slot `key`, or null (then the scene draws its own). */
  const pic = (key) => { const o = window.TALK_PIC; return (o && typeof o[key] === "string" && o[key]) || null; };
  window.TK = { E, S, F, DEFAULTS, W, H, CX, $, el, clamp, lerp, out, out5, back, io, prog, words, txt, icon, pic, arrive, soft, put, ico, curve, title, pulse, card, face, SPIN, REACH,
    stage, gfx, titles, front: $("#front"), capEl, cardWrap, popWrap, talk, person, ICON: window.ICON, beats: {}, resetLock: () => lockCache.clear() };
})();

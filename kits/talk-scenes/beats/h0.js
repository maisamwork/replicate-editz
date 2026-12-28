// "3 AI side hustles" (data/edit-sh1.js, 16:9): a teaching video told to camera, in the look of the Jensen edits
// (glass cards, red labels, bursts, words arriving from a blur). Scenes (prefix h):
//   hwall    the hook: hustle names fill the frame behind the speaker (depth), then all but three fade and the three
//            gather as numbered cards
//   hscreen  a screen recording in an app window: the camera inside it moves to what he talks about (cam keyframes),
//            red rings, click ripples, blur boxes over private things, a red step label, chips, a "Done" stamp
//   hcols    side-by-side columns (2 or 3) that fill in as he names each thing, tick or cross per line, "VS" between
//   hthree   the three side hustles as a roadmap of glass cards: lit one by one, a star on the favourite, then joined
//   hcards   a row of numbered glass cards landing one by one (icon + label)
//   hdesc    "link in the description": the app's logo card, and a description panel with the line marked, arrow down
//   hpain    the tasks of building it yourself pile up, get struck through, and collapse into one card
//   hplug    two app tiles joined by a cable that plugs in, the connector's name over it
//   hcomment a comment box: his question, the reply being typed
//   hchapter the chapter card: small label, giant number, the name arriving word by word
// Every position is relative to the scene's anchor; b.ax / b.ay move the anchor to a point of the frame (px).
(() => {
  const TK = window.TK, { el, clamp, lerp, out, out5, back, io, prog, put, soft, words, txt, pulse } = TK;
  const J = TK.J;
  const lab = (text, cls = "") => el("div", `j-lab ${cls}`, words(text));
  const wipe = (e, t, at, d = 0.3) => (e.style.clipPath = `inset(0 ${(1 - out(prog(t, at, d))) * 100}% 0 0)`);
  const anchor = (root, b) => { if (b.ax != null) { root.style.left = `${b.ax}px`; root.style.top = `${b.ay}px`; root.style.transform = `scale(${b.gs ?? 1})`; } };
  // ---- small drawn icons (stroke icons in a 24 box; currentColor)
  const P = {
    tshirt: '<path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
    sofa: '<path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 18v2M19 18v2"/>',
    bed: '<path d="M3 18V6M3 13h18v5M21 18v-3a3 3 0 0 0-3-3H10v1"/><circle cx="6.5" cy="10" r="1.8"/>',
    book: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/><path d="M8 8h6"/>',
    play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    mega: '<path d="M3 10v4h3l7 4V6L6 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 7l9 6 9-6"/>',
    box: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    rupee: '<path d="M6 4h12M6 9h12M9 4c6 0 6 9 0 9H6l8 7"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    dm: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    call: '<circle cx="9" cy="9" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M17 7h5M19.5 4.5v5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    yt: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>',
    me: '<rect x="3" y="4" width="18" height="13" rx="2.5"/><circle cx="12" cy="10" r="2.6"/><path d="M8 17a4 4 0 0 1 8 0M8 21h8"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/>',
    plug: '<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0zM12 17v5"/>',
    check: '<path d="M4 12l5 5L20 6"/>', cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const svg = (k, size = 64) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[k] || ""}</svg>`;
  // brand tiles: a coloured rounded square with a letter (or an image)
  const tile = (it, size) => {
    const d = el("div", "h-tile");
    d.style.width = d.style.height = `${size}px`;
    if (it.img) { const im = el("img"); im.src = it.img; d.append(im); d.classList.add("img"); if (it.bg) { d.style.background = it.bg; d.style.padding = `${size * 0.14}px`; im.style.objectFit = "contain"; } }
    else if (it.html) { d.innerHTML = window.ICON?.[it.html] ?? it.html; d.style.background = it.bg || "#222"; d.style.color = it.fg || "#fff"; d.style.padding = `${size * 0.2}px`; }
    else if (it.letter) { d.textContent = it.letter; d.style.background = it.bg || "#222"; d.style.color = it.fg || "#fff"; d.style.fontSize = `${size * 0.56}px`; }
    else d.innerHTML = svg(it.ic || "box", size * 0.56);
    return d;
  };
  TK.H0 = { svg, tile, lab };

  // ---- hwall ---------------------------------------------------------------------------------------------------------
  TK.beats.hwall = function (b) {
    const root = el("div", "g j h"), bg = el("div", "j-bg h-wallbg"), front = el("div", "g j h");
    const names = b.names, n = names.length, cols = b.cols || 5, rows = Math.ceil(n / cols);
    const chips = names.map((nm, i) => { const c = el("div", "h-chip", words(nm)); root.append(c); return c; });
    root.prepend(bg);
    const keep = b.keep || [0, 1, 2], three = keep.map((k, j) => { const c = el("div", "o-card h-k3", `<div class="h-k3n">${String(j + 1).padStart(2, "0")}</div><div class="h-k3l">${words(txt(`${b.key}K${j}`, b.keepLabels?.[j] ?? "Side hustle"))}</div>`); front.append(c); return c; });
    const big = el("div", "h-big", words(txt(`${b.key}Big`, b.big || "100s")));
    root.append(big);
    const burst = pulse(front, 700);
    return { root, front, update(t) {
      anchor(root, b); anchor(front, b);
      const g = b.gather ?? 2.5;
      chips.forEach((c, i) => {
        const r = Math.floor(i / cols), k = i % cols, at = 0.04 * i, x = (k - (cols - 1) / 2) * 370 + (r % 2 ? 90 : -50), y = (r - (rows - 1) / 2) * 170;
        const p = back(prog(t, at, 0.4)), f = 1 - out(prog(t, g, 0.4));
        put(c, x * lerp(1.3, 1, p) + Math.sin(t * 0.6 + i) * 8, y * lerp(1.3, 1, p), lerp(0.6, 1, p) * (1 + 0.015 * t));
        c.style.opacity = Math.min(prog(t, at, 0.12), f);
      });
      const pb = prog(t, 0.35, 0.35); put(big, 0, b.bigY ?? -330, lerp(1.5, 1, out(pb)) * (1 + 0.03 * t)); big.style.opacity = Math.min(prog(t, 0.35, 0.08), 1 - prog(t, g - 0.1, 0.3)); big.style.filter = pb < 1 ? `blur(${(1 - out(pb)) * 16}px)` : "";
      burst(t, g + 0.05, 140);
      three.forEach((c, j) => { const at = g + 0.1 + j * 0.16; J.enter(c, t, at, (j - 1) * 330, b.threeY ?? 330, 1.25, (j - 1) * 3, 0.01); });
    } };
  };

  // ---- hscreen -------------------------------------------------------------------------------------------------------
  // b.clip: insert id; b.src: [w, h] of the recording; b.win: { x, y, w, h } (frame px, centre); b.cam: [[t, fx, fy, z]]
  // (fx, fy: share of the recording at the centre of the view; z: 1 = the recording's width fills the window);
  // b.blur, b.ring: [[x, y, w, h, t0, t1]] in shares of the recording; b.click: [[t, x, y]]; b.tag: red label;
  // b.app: title-bar text; b.chips: [{ at, t, ic }]; b.done: second the "Done" stamp lands.
  TK.beats.hscreen = function (b) {
    const root = el("div", "h-scr j"), win = el("div", "h-win"), bar = el("div", "h-bar", `<i></i><i></i><i></i><span>${txt(`${b.key}App`, b.app || "")}</span>`), view = el("div", "h-view"), layer = el("div", "h-layer");
    const v = J.ins(b.clip); layer.append(v); view.append(layer); win.append(bar, view); root.append(win);
    const [SW, SH] = b.src || [1920, 1246], W = b.win;
    const blurs = (b.blur || []).map((r) => { const d = el("i", "h-blur"); layer.append(d); return [d, r]; });
    // a ring is [x, y, w, h, t0, t1] or { box, t0, t1, track: [[t, x, y, w, h], ...] } (track: measured on the recording, so the ring follows what moves)
    const rings = (b.ring || []).map((r) => { const d = el("i", "h-ring"); layer.append(d); return [d, Array.isArray(r) ? { box: r.slice(0, 4), t0: r[4], t1: r[5] } : r]; });
    const along = (tr, t) => { let i = 0; while (i < tr.length - 1 && tr[i + 1][0] <= t) i++; const a = tr[i], c = tr[i + 1]; if (!c || t <= a[0]) return a.slice(1); const p = (t - a[0]) / (c[0] - a[0]); return a.slice(1).map((v, k) => lerp(v, c[k + 1], p)); };
    const clicks = (b.click || []).map((c) => { const d = el("i", "h-click"); layer.append(d); return [d, c]; });
    const arrows = (b.arrows || []).map((r) => { const d = el("div", "h-arrow"); d.innerHTML = `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none"><path class="ln" vector-effect="non-scaling-stroke"/></svg><i class="hd"></i>`; layer.append(d); return [d, r]; });
    const tag = b.tag ? lab(txt(`${b.key}Tag`, b.tag), "j-src h-tag") : null; if (tag) root.append(tag);
    const chips = (b.chips || []).map((c, i) => { const d = el("div", `h-fchip${c.img ? " logo" : ""}`, `${c.img ? `<img src="${c.img}">` : b.chipCol ? "" : svg(c.ic || "check", 40)}<span>${words(txt(`${b.key}Chip${i}`, c.t))}</span>`); root.append(d); return [d, c]; });
    // "done": a quiet toast that slides in at the window's top right, its tick drawing itself
    const stamp = b.done != null ? el("div", "h-toast", `<svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="19"/><path d="M13 22.5l6 6 12-13"/></svg><div><b>${txt(`${b.key}Done`, b.doneText || "Done")}</b><span>${txt(`${b.key}DoneSub`, b.doneSub || "")}</span></div>`) : null; if (stamp) root.append(stamp);
    // prompt boxes: what he typed, readable, with a bar that empties while it stays ({ at, dur, title, text, x, y, w } in window px)
    const boxes = (b.boxes || []).map((x) => { const d = el("div", "h-pbox", `<div class="h-pbh"><span>${txt(`${b.key}BoxT`, x.title || "What I typed")}</span><i>${svg("box", 22)}</i></div><div class="h-pbt"></div><b class="h-pbar"><i></i></b>`); d.querySelector(".h-pbt").textContent = x.text; d.style.width = `${x.w || 720}px`; root.append(d); return [d, x]; });
    const cam = b.cam || [[0, 0.5, 0.5, 1]];
    const at = (t) => { let i = 0; while (i < cam.length - 1 && cam[i + 1][0] <= t) i++; const a = cam[i], c = cam[i + 1]; if (!c) return a.slice(1); const p = io(prog(t, c[0] - (c[4] ?? 0.7), c[4] ?? 0.7)); return [lerp(a[1], c[1], p), lerp(a[2], c[2], p), lerp(a[3], c[3], p)]; };
    const vh = W.h - 46;
    Object.assign(win.style, { width: `${W.w}px`, height: `${W.h}px` }); view.style.height = `${vh}px`;
    return { root, update(t, d) {
      J.seek(v, t + (b.off || 0));
      root.style.left = `${W.x}px`; root.style.top = `${W.y}px`;
      J.enter(win, t, 0, 0, 0, 1, 0, b.drift ?? 0.004);
      const [fx, fy, z] = at(t), lw = W.w * z, lh = (lw * SH) / SW;
      const x = clamp(W.w / 2 - fx * lw, W.w - lw, 0), y = clamp(vh / 2 - fy * lh, vh - lh, 0);
      Object.assign(layer.style, { width: `${lw}px`, height: `${lh}px`, transform: `translate(${x}px,${y}px)` });
      const pos = (e, r) => Object.assign(e.style, { left: `${r[0] * 100}%`, top: `${r[1] * 100}%`, width: `${r[2] * 100}%`, height: `${r[3] * 100}%` });
      for (const [e, r] of blurs) { if (r.track) { pos(e, along(r.track, t)); e.style.opacity = t >= r.t0 && t < r.t1 ? 1 : 0; continue; } pos(e, r); e.style.opacity = r[4] == null || (t >= r[4] && t < r[5]) ? 1 : 0; }   // r.track: follows the text frame by frame
      for (const [e, r] of rings) { pos(e, r.track ? along(r.track, t) : r.box); const q = out(prog(t, r.t0, 0.35)); e.style.opacity = t >= r.t0 && t < (r.t1 ?? 1e9) ? q : 0; e.style.transform = `scale(${lerp(1.15, 1, q)})`; }
      for (const [e, r] of arrows) {                                     // a curved arrow drawing itself from `from` to `to`
        const [x1, y1] = r.from, [x2, y2] = r.to, bend = r.bend ?? -0.18, mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend;
        const q = out(prog(t, r.t0, 0.6)), path = e.querySelector(".ln"), hd = e.querySelector(".hd");
        path.setAttribute("d", `M${x1 * 1000},${y1 * 1000} Q${mx * 1000},${my * 1000} ${x2 * 1000},${y2 * 1000}`);
        let L = 0, px0 = x1 * lw, py0 = y1 * lh;                       // length in screen px (the stroke does not scale), so the line draws all the way
        for (let k = 1; k <= 24; k++) { const u = k / 24, bx = ((1 - u) ** 2 * x1 + 2 * (1 - u) * u * mx + u * u * x2) * lw, by = ((1 - u) ** 2 * y1 + 2 * (1 - u) * u * my + u * u * y2) * lh; L += Math.hypot(bx - px0, by - py0); px0 = bx; py0 = by; }
        path.style.strokeDasharray = `${L + 2} ${L + 2}`; path.style.strokeDashoffset = `${(L + 2) * (1 - q)}`;
        const ang = Math.atan2((y2 - my) * lh, (x2 - mx) * lw) * 180 / Math.PI;
        Object.assign(hd.style, { left: `${x2 * 100}%`, top: `${y2 * 100}%`, opacity: q > 0.95 ? 1 : 0, transform: `translate(-50%,-50%) rotate(${ang}deg) translateX(-12px)` });   // tip on the target, joined to the line
        e.style.opacity = t >= r.t0 && t < (r.t1 ?? 1e9) ? 1 : 0; }
      for (const [e, c] of clicks) { const q = prog(t, c[0], 0.5); Object.assign(e.style, { left: `${c[1] * 100}%`, top: `${c[2] * 100}%`, opacity: t < c[0] ? 0 : 1 - q, transform: `translate(-50%,-50%) scale(${lerp(0.3, 1.6, out(q))})` }); }
      if (tag) { put(tag, -W.w / 2 + tag.offsetWidth / 2, -W.h / 2 - 40); wipe(tag, t, 0.25); }
      let rowX = 0;                                                       // b.chipRow: the steps in one row (under the window), the newest lit, the earlier ones dimmed
      chips.forEach(([e, c], i) => { const p = prog(t, c.at, 0.35); const [cx, cy] = b.chipAt || [-W.w / 2 + 30, W.h / 2 - 70];
        if (b.chipCol) { const [kx, ky] = b.chipCol; e.style.width = "max-content"; e.style.maxWidth = `${b.chipW || 330}px`; e.style.whiteSpace = "normal"; e.style.fontSize = "30px";
          const y0 = chips.slice(0, i).reduce((s2, [e2]) => s2 + e2.offsetHeight + 16, 0); put(e, kx + e.offsetWidth / 2, ky + y0 + e.offsetHeight / 2, lerp(0.85, 1, back(p)));
          const nx = chips[i + 1] && t >= chips[i + 1][1].at; e.style.opacity = prog(t, c.at, 0.12) * (nx && b.chipDim !== false ? 0.6 : 1); }
        else if (b.chipRow) { const nx = chips[i + 1] && t >= chips[i + 1][1].at; put(e, cx + rowX + e.offsetWidth / 2, cy, lerp(0.85, 1, back(p))); rowX += e.offsetWidth + 18; e.style.opacity = prog(t, c.at, 0.12) * (nx ? 0.55 : 1); }
        else { put(e, cx + e.offsetWidth / 2, cy - i * 92, lerp(0.85, 1, back(p))); e.style.opacity = prog(t, c.at, 0.12); }
        e.style.filter = p < 0.5 ? `blur(${(1 - p * 2) * 8}px)` : ""; });
      for (const [d, x] of boxes) { const p = prog(t, x.at, 0.35), q = prog(t, x.at + x.dur, 0.35); put(d, x.x ?? 0, (x.y ?? 0) + lerp(30, 0, out5(p)), lerp(0.96, 1, out(p))); d.style.opacity = Math.min(prog(t, x.at, 0.2), 1 - q); d.querySelector(".h-pbar i").style.transform = `scaleX(${1 - clamp((t - x.at) / x.dur)})`; }
      if (stamp) { const p = out5(prog(t, b.done, 0.45)); put(stamp, W.w / 2 - 30 - stamp.offsetWidth / 2 + lerp(60, 0, p), -W.h / 2 + 46 + 30 + stamp.offsetHeight / 2); stamp.style.opacity = prog(t, b.done, 0.15);
        const c = stamp.querySelector("circle"), k = stamp.querySelector("path"), q1 = out(prog(t, b.done + 0.15, 0.4)), q2 = out(prog(t, b.done + 0.4, 0.3)); c.style.strokeDasharray = 120; c.style.strokeDashoffset = 120 * (1 - q1); k.style.strokeDasharray = 30; k.style.strokeDashoffset = 30 * (1 - q2); }
    } };
  };

  // ---- hcols ---------------------------------------------------------------------------------------------------------
  TK.beats.hcols = function (b) {
    const root = el("div", `g j h${b.cols.length > 2 ? " c3" : ""}`), n = b.cols.length, cw = b.cw || (n === 2 ? 560 : 400), gap = b.gap || 70;
    const cols = b.cols.map((c, ci) => {
      const box = el("div", `h-col ${c.tone || ""}`); if (b.minH) box.style.minHeight = `${b.minH}px`, head = el("div", "h-colh", `${c.ic ? svg(c.ic, 54) : ""}<span>${words(txt(`${b.key}H${ci}`, c.head))}</span>`);
      box.style.width = `${cw}px`; box.append(head);
      if (c.sub) box.append(el("div", "h-cols", words(txt(`${b.key}S${ci}`, c.sub))));
      const items = c.items.map((it, ii) => { const r = el("div", "h-row", `<b class="h-mk ${it.mk || c.mk || ""}">${svg(it.mk === "x" || c.mk === "x" ? "cross" : it.mk === "dot" || c.mk === "dot" ? "bolt" : "check", 30)}</b>${it.img ? `<span class="h-ric h-rimg${it.tall ? " tall" : ""}"><img src="${it.img}"></span>` : it.ic ? `<span class="h-ric">${svg(it.ic, 40)}</span>` : it.letter ? `<span class="h-ric h-let" style="background:${it.bg};color:${it.fg || "#fff"}">${it.letter}</span>` : ""}<span>${words(txt(`${b.key}I${ci}_${ii}`, it.t))}</span>`); box.append(r); return [r, it]; });
      root.append(box); return { box, head, items, c, ci };
    });
    const vs = b.vs ? el("div", "h-vs", b.vs) : null; if (vs) root.append(vs);
    const burst = pulse(root, 760);
    return { root, update(t) {
      anchor(root, b); burst(t, 0.05);
      for (const { box, items, c, ci } of cols) {
        const x = (ci - (n - 1) / 2) * (cw + gap), a0 = c.at ?? ci * 0.2;
        J.enter(box, t, a0, x, (b.y || 0) + (box.offsetHeight - (b.minH || box.offsetHeight)) / 2, 1, 0, 0.004);
        box.classList.toggle("dim", c.dimAt != null && t >= c.dimAt);
        items.forEach(([r, it]) => { const p = prog(t, it.at, 0.3); r.style.opacity = prog(t, it.at, 0.1); r.style.transform = `translateX(${lerp(-40, 0, out5(p))}px)`; r.style.filter = p < 1 ? `blur(${(1 - out(p)) * 8}px)` : ""; });
      }
      if (vs) { const p = prog(t, b.vsAt ?? 0.4, 0.3); put(vs, 0, b.y || 0, lerp(1.6, 1, out(p))); vs.style.opacity = prog(t, b.vsAt ?? 0.4, 0.1); }
    } };
  };

  // ---- hthree --------------------------------------------------------------------------------------------------------
  TK.beats.hthree = function (b) {
    const root = el("div", "g j h"), items = b.items.map((it, i) => {
      const c = el("div", `o-card h-3c${b.hide ? " hid" : ""}`, `<div class="o-ic">${svg(it.ic, 60)}</div><div class="o-rule"></div><div class="o-num">${String(i + 1).padStart(2, "0")}</div><div class="o-label">${txt(`${b.key}L${i}`, it.t).split("|").map(words).join("<br>")}</div>`);
      root.append(c); return c;
    });
    const wire = el("div", "h-wire", `<svg width="1400" height="700" viewBox="-700 -350 1400 700"><path class="a" d="M-250,0 L-170,0"/><path class="a" d="M170,0 L250,0"/><path class="loop" d="M420,165 C420,400 -420,400 -420,165"/></svg>`);
    root.prepend(wire);
    const star = el("div", "h-star", `${svg("star", 56)}<span>${words(txt(`${b.key}Fav`, b.favText || "My favourite"))}</span>`); root.append(star);
    const paths = [...wire.querySelectorAll("path")];
    const burst = pulse(root, 820);
    return { root, update(t) {
      anchor(root, b); burst(t, 0.05);
      const lit = (b.lit || []).filter(([a]) => t >= a).pop()?.[1];
      items.forEach((c, i) => { J.enter(c, t, (b.at?.[i]) ?? i * 0.25, (i - 1) * 420, b.y || 0, 1, 0, 0.004); c.classList.toggle("lit", lit === i || lit === "all"); c.classList.toggle("off", lit != null && lit !== i && lit !== "all"); });
      const lk = b.link ?? 1e9, lp = b.loop ?? 1e9;
      paths.forEach((p, i) => { const L = i < 2 ? 80 : 1100, q = out(prog(t, i < 2 ? lk + i * 0.2 : lp, i < 2 ? 0.3 : 0.9)); p.style.strokeDasharray = `${L}`; p.style.strokeDashoffset = `${L * (1 - q)}`; });
      const fa = b.fav ?? 1e9, q = prog(t, fa, 0.35); put(star, 420, (b.y || 0) - 195, lerp(1.6, 1, out5(q))); star.style.opacity = prog(t, fa, 0.08);
    } };
  };

  // ---- hcards --------------------------------------------------------------------------------------------------------
  TK.beats.hcards = function (b) {
    const root = el("div", "g j h"), n = b.items.length, gap = b.gap || 380;
    const cards = b.items.map((it, i) => {
      const c = el("div", `h-card ${it.tone || ""}`), ic = it.letter || it.img ? tile(it, 120) : el("div", "h-cic", svg(it.ic, 84));
      c.append(ic, el("div", "h-cn", it.n ?? String(i + 1).padStart(2, "0")), el("div", "h-cl", txt(`${b.key}L${i}`, it.t).split("|").map(words).join("<br>")));
      root.append(c); return [c, it];
    });
    const head = b.head ? el("div", "h-head", words(txt(`${b.key}Head`, b.head))) : null; if (head) root.append(head);
    const burst = pulse(root, 820);
    return { root, update(t) {
      anchor(root, b); burst(t, b.items[0].at ?? 0.05);
      // every card as tall as the tallest, so a one-line name does not make a shorter card
      if (!root._eq) { const hs = cards.map(([c]) => c.offsetHeight); if (Math.max(...hs) > 0) { const m = Math.max(...hs); cards.forEach(([c]) => (c.style.height = `${m}px`)); root._eq = 1; } }
      cards.forEach(([c, it], i) => J.enter(c, t, it.at ?? i * 0.4, (i - (n - 1) / 2) * gap, (b.y || 0) + 30, 1, (i - (n - 1) / 2) * (b.fan ?? 2), 0.006));
      if (head) { put(head, 0, (b.y || 0) - 280); head.querySelectorAll(".w").forEach((w, i) => soft(w, prog(t, (b.headAt ?? 0) + i * 0.08, 0.2))); }
    } };
  };

  // ---- hdesc ---------------------------------------------------------------------------------------------------------
  TK.beats.hdesc = function (b) {
    const root = el("div", "g j h"), logo = el("div", "h-logo"), im = el("img"); im.src = b.logo; logo.append(im);
    const name = el("div", "h-dname", words(txt(`${b.key}Name`, b.name)));
    const panel = el("div", "h-panel", `<div class="h-pt">${svg("yt", 34)}<span>Description</span></div>` + (b.lines || []).map((l, i) => `<div class="h-pl${i === b.mark ? " mk" : ""}"><span>${txt(`${b.key}Line${i}`, l)}</span>${i === b.mark ? '<i class="h-pm"></i>' : ""}</div>`).join(""));
    const arrow = el("div", "h-arrow", `<svg width="90" height="120" viewBox="0 0 90 120"><path d="M45 6v96M12 70l33 34 33-34" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    const call = lab(txt(`${b.key}Call`, b.call || "Link in the description"), "h-call");
    root.append(logo, name, panel, arrow, call);
    const mk = panel.querySelector(".h-pm"), burst = pulse(root, 640);
    return { root, update(t) {
      anchor(root, b); burst(t, 0.05, -170);
      J.enter(logo, t, 0, -330, -150, 1, -3, 0.01);
      put(name, -330, 40); name.querySelectorAll(".w").forEach((w, i) => soft(w, prog(t, 0.25 + i * 0.1, 0.25)));
      J.enter(panel, t, 0.55, 300, -40, 1, 1.5, 0.006);
      if (mk) mk.style.clipPath = `inset(0 ${(1 - out(prog(t, 1.1, 0.45))) * 100}% 0 0)`;
      const ap = prog(t, 1.0, 0.3); put(arrow, 300, 250 + Math.sin(Math.max(0, t - 1.3) * 7) * 12); arrow.style.opacity = ap;
      put(call, -330, 150); wipe(call, t, 0.7);
    } };
  };

  // ---- hpain ---------------------------------------------------------------------------------------------------------
  TK.beats.hpain = function (b) {
    const root = el("div", "g j h"), n = b.items.length;
    const spots = b.spots || [[-330, -230], [120, -250], [-90, -110], [300, -90], [-360, 30], [80, 40], [-180, 170], [270, 190], [-20, 300]];
    const chips = b.items.map((it, i) => { const c = el("div", "h-pchip", `${svg(it.ic, 44)}<span>${words(txt(`${b.key}I${i}`, it.t))}</span><i class="h-strike"></i>`); root.append(c); return [c, it]; });
    const one = el("div", "h-one"), im = el("img"); im.src = b.logo; one.append(im, el("div", "h-onel", words(txt(`${b.key}One`, b.one || "One place"))));
    root.append(one);
    const burst = pulse(root, 820);
    return { root, update(t) {
      anchor(root, b);
      const X = b.strike ?? 1e9, C = b.collapse ?? 1e9;
      chips.forEach(([c, it], i) => {
        const [x, y] = spots[i % spots.length], p = prog(t, it.at, 0.35), k = io(prog(t, C, 0.5));
        put(c, lerp(x, 0, k), lerp(y, 0, k) + lerp(60, 0, out5(p)), lerp(0.8, 1, back(p)) * lerp(1, 0.3, k), `rotate(${lerp((i % 2 ? 1 : -1) * 3, 0, k)}deg)`);
        c.style.opacity = Math.min(prog(t, it.at, 0.12), 1 - prog(t, C + 0.3, 0.2));
        c.querySelector(".h-strike").style.transform = `scaleX(${out(prog(t, X + i * 0.06, 0.25))})`;
        c.classList.toggle("dead", t >= X + i * 0.06 + 0.1);
      });
      burst(t, C + 0.4);
      const q = prog(t, C + 0.4, 0.4); put(one, 0, 0, lerp(0.5, 1, back(q)) * (1 + 0.01 * Math.max(0, t - C))); one.style.opacity = prog(t, C + 0.4, 0.1);
    } };
  };

  // ---- hplug ---------------------------------------------------------------------------------------------------------
  TK.beats.hplug = function (b) {
    const root = el("div", "g j h"), A = tile(b.a, 230), B = tile(b.b, 230);
    const la = el("div", "h-pn", words(txt(`${b.key}A`, b.an))), lb = el("div", "h-pn", words(txt(`${b.key}B`, b.bn)));
    const cable = el("div", "h-cable", `<svg width="560" height="80" viewBox="-280 -40 560 80"><path d="M-260,0 L-14,0"/><path d="M14,0 L260,0"/></svg>`);
    const plug = el("div", "h-plug", svg("plug", 64)), name = lab(txt(`${b.key}Name`, b.name || "Connector"), "h-call");
    root.append(cable, A, B, la, lb, plug, name);
    const ps = [...cable.querySelectorAll("path")], burst = pulse(root, 560);
    return { root, update(t) {
      anchor(root, b);
      J.enter(A, t, 0, -400, -30, 1, -3, 0.008); J.enter(B, t, 0.25, 400, -30, 1, 3, 0.008);
      put(la, -400, 140); soft(la, prog(t, 0.3, 0.25)); put(lb, 400, 140); soft(lb, prog(t, 0.55, 0.25));
      const at = b.at ?? 1.0; ps.forEach((p) => { const q = out(prog(t, at - 0.5, 0.5)); p.style.strokeDasharray = "250"; p.style.strokeDashoffset = `${250 * (1 - q)}`; });
      put(cable, 0, -30); const q = prog(t, at, 0.3); put(plug, 0, -30, lerp(1.7, 1, out5(q))); plug.style.opacity = prog(t, at, 0.08); burst(t, at + 0.05, -30);
      root.classList.toggle("on", t >= at + 0.1);
      put(name, 0, -190); wipe(name, t, at + 0.2);
    } };
  };

  // ---- hcomment ------------------------------------------------------------------------------------------------------
  TK.beats.hcomment = function (b) {
    const root = el("div", "g j h"), box = el("div", "h-cbox"), q = txt(`${b.key}Q`, b.q), typed = txt(`${b.key}A`, b.a);
    box.innerHTML = `<div class="h-ch">${svg("dm", 40)}<span>${words(q)}</span></div><div class="h-cr"><i class="h-av"></i><div class="h-cin"><span class="h-ty"></span><i class="h-caret"></i></div></div><div class="h-cbtn"><span>Comment</span></div>`;
    root.append(box);
    const ty = box.querySelector(".h-ty"), btn = box.querySelector(".h-cbtn"), burst = pulse(root, 760);
    return { root, update(t) {
      anchor(root, b); burst(t, 0.05);
      J.enter(box, t, 0, 0, b.y || 0, 1, -1, 0.006);
      box.querySelectorAll(".h-ch .w").forEach((w, i) => soft(w, prog(t, 0.3 + i * 0.07, 0.2)));
      const k = Math.floor(clamp((t - 0.9) / (b.typing || 2.2)) * typed.length); ty.textContent = typed.slice(0, k);
      btn.classList.toggle("on", k >= typed.length);
    } };
  };

  // ---- hchapter ------------------------------------------------------------------------------------------------------
  TK.beats.hchapter = function (b) {
    const root = el("div", "g j h"), bg = el("div", "j-bg h-chbg"), band = el("div", "h-band"), small = lab(txt(`${b.key}Small`, b.small || "Side hustle"), "h-chs");
    const num = el("div", "h-chn", txt(`${b.key}Num`, b.num || "01")), name = el("div", "h-chname", words(txt(`${b.key}Name`, b.name)));
    root.append(bg, band, num, small, name);
    if (b.nameSize) name.style.fontSize = `${b.nameSize}px`;                // long names: smaller so they stay on the card
    const burst = pulse(root, 900);
    return { root, update(t) {
      anchor(root, b);
      band.style.clipPath = `inset(0 ${(1 - out5(prog(t, 0, 0.45))) * 100}% 0 0)`; put(band, 0, 0, 1 + 0.01 * t);
      burst(t, 0.15, -20);
      const p = prog(t, 0.12, 0.35); put(num, -420, -10, lerp(1.6, 1, out(p)) * (1 + 0.02 * t)); num.style.opacity = prog(t, 0.12, 0.08); num.style.filter = p < 1 ? `blur(${(1 - out(p)) * 18}px)` : "";
      const nx = b.nameX ?? 0;                                             // long names start further right, clear of the number
      put(small, 160 + nx + small.offsetWidth / 2 - 330, -110); wipe(small, t, 0.3);
      put(name, 160 + nx + name.offsetWidth / 2 - 330, 20); name.querySelectorAll(".w").forEach((w, i) => soft(w, prog(t, (b.nameAt ?? 0.45) + i * 0.12, 0.25)));
    } };
  };
})();

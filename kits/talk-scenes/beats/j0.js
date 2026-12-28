// The Jensen Huang reel (data/edit-jensen.js): a news story told to camera, in the look of the dark and light edits.
// Scenes, all centred on the graphics anchor (540, 792): a news clip on a lit screen (jclip), news pages on paper
// (jpress, one or a stack), photos of the people named (jphoto), a post on X (jtweet), the stock chart (jchart), a
// big number (jcount), a quote (jquote), the twist (jtwist), the closing clip (jend), the hook word behind the speaker
// (jaura, in a full section with depth) and one news photo with a ring on the person it is about (jpic).
// News clips are <video> tags the template declares (#ins-<id>, timed by HyperFrames); on this page they are made here.
(() => {
  const TK = window.TK, { E, el, clamp, lerp, out, out5, back, io, prog, put, soft, words, txt, pulse } = TK;
  const J = (TK.J = {});
  // ---- a news clip: the template's <video id="ins-<id>">, or one made here (this page plays it on the reel's clock)
  J.ins = (id) => {
    let v = document.getElementById(`ins-${id}`);
    if (!v) {
      const d = (E.inserts || []).find((x) => x.id === id);
      v = el("video"); v.id = `ins-${id}`; v.src = d.file; v.muted = true; v.playsInline = true; v.preload = "auto"; v.dataset.start = d.at;
    }
    return v;
  };
  // On this page (not in the editor) the clip is moved to the reel's time; HyperFrames times it itself.
  J.seek = (v, t) => { if (window.Kit || !v.duration) return; if (Math.abs(v.currentTime - t) > 0.2) v.currentTime = clamp(t, 0, v.duration - 0.05); };
  // A frame that pops in from a blur, a little low and small, then settles and keeps growing slowly.
  J.enter = (e, t, at, x = 0, y = 0, sc = 1, rot = 0, drift = 0.012) => {
    const p = prog(t, at, 0.5), q = back(p);
    e.style.opacity = prog(t, at, 0.1);
    e.style.filter = p < 0.4 ? `blur(${(1 - out(p / 0.4)) * 14}px)` : "";
    put(e, x, y + lerp(90, 0, out5(p)), sc * lerp(0.86, 1, q) * (1 + drift * Math.max(0, t - at)), `rotate(${lerp(rot - 3, rot, out(p))}deg)`);
  };
  const lab = (text, cls = "") => el("div", `j-lab ${cls}`, words(text));

  // ---- jclip: a news clip on a lit screen, its source on a red label, slowly pushing in -----------------------------
  TK.beats.jclip = function (b) {
    const root = el("div", "g j"), tv = el("div", "j-tv"), v = J.ins(b.clip), tag = lab(txt(`${b.key}Src`, b.src), "j-src");
    tv.append(v); root.append(tv, tag);
    const tw = b.w || 940, th = b.h || 529; if (b.w) tv.style.width = `${tw}px`; if (b.h) tv.style.height = `${th}px`;   // optional size (a cropped screen recording)
    const burst = pulse(root, 760);
    return { root, update(t) {
      J.seek(v, t + (b.off || 0));
      burst(t, 0.05);
      J.enter(tv, t, 0, 0, b.y || 0, 1, 0, 0.01);
      const z = lerp(b.z0 || 1.0, b.z1 || 1.12, io(prog(t, b.zat ?? 0.2, b.zd ?? (b.to - b.from) - 0.2)));   // b.zat/b.zd: a quick push-in to what he names
      v.style.transform = `scale(${z})`; v.style.transformOrigin = `${b.fx ?? 50}% ${b.fy ?? 50}%`;
      put(tag, -tw / 2 + 10 + tag.offsetWidth / 2, (b.y || 0) - th / 2 - 36, 1); tag.style.clipPath = `inset(0 ${(1 - out(prog(t, 0.3, 0.3))) * 100}% 0 0)`;
    } };
  };

  // ---- jpress: one news page, or a stack landing one after another; an optional red marker box on the line that matters
  TK.beats.jpress = function (b) {
    const root = el("div", "g j"), pages = b.pages.map((p, i) => {
      const card = el("div", "j-paper"), im = el("img"); im.src = p.src; card.style.width = `${p.w || 900}px`; card.append(im);
      let mk = null; if (p.mark) { mk = el("i", "j-mark"); card.append(mk); }
      root.append(card); return { card, mk, p, i };
    });
    const burst = pulse(root, 820);
    return { root, update(t) {
      burst(t, 0.05);
      for (const { card, mk, p, i } of pages) {
        const at = p.at ?? i * 0.9, n = pages.length;
        J.enter(card, t, at, p.x ?? (n > 1 ? (i - (n - 1) / 2) * 34 : 0), p.y ?? (n > 1 ? (i - (n - 1) / 2) * 190 : 0), 1, p.rot ?? (n > 1 ? [-3, 2, -1.5][i % 3] : -1.5), 0.014);
        card.style.zIndex = i;
        if (mk) { const [x, y, w, h] = p.mark, q = out(prog(t, at + 0.75, 0.45)); Object.assign(mk.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }); mk.style.clipPath = `inset(0 ${(1 - q) * 100}% 0 0)`; }
      }
    } };
  };

  // ---- jphoto: the people named, as lit portraits with name and role; one big, or two or three fanned out --------
  TK.beats.jphoto = function (b) {
    const root = el("div", "g j"), n = b.pics.length, size = n === 1 ? 440 : n === 2 ? 380 : 300;
    const pics = b.pics.map((p, i) => {
      const card = el("div", "j-photo"), im = el("img"); im.src = p.src; im.style.objectPosition = p.pos || "50% 25%"; card.style.width = `${size}px`; card.style.height = `${size * 1.22}px`; card.append(im);
      const name = el("div", "j-name", `${words(txt(`${b.key}Name${i}`, p.name))}`), role = lab(txt(`${b.key}Role${i}`, p.role), "j-role");
      root.append(card, name, role); return { card, name, role, i };
    });
    const burst = pulse(root, 900);
    return { root, update(t) {
      burst(t, 0.1);
      for (const { card, name, role, i } of pics) {
        const x = n === 1 ? 0 : (i - (n - 1) / 2) * (size + 60), y = (b.y || 0) - 150, at = i * 0.35, rot = n === 1 ? 0 : (i - (n - 1) / 2) * 4;
        J.enter(card, t, at, x, y, 1, rot, 0.01);
        const ny = y + size * 0.61 + 62; put(name, x, ny); soft(name, prog(t, at + 0.35, 0.25));
        put(role, x, ny + 72); role.style.clipPath = `inset(0 ${(1 - out(prog(t, at + 0.5, 0.3))) * 100}% 0 0)`;
      }
    } };
  };

  // ---- jtweet: the person's portrait in a ring, and their post on a card beside it ------------------------------------
  TK.beats.jtweet = function (b) {
    const root = el("div", "g j"), ring = el("div", "j-ring"), im = el("img"), card = el("div", "j-paper j-post"), post = el("img");
    im.src = b.photo; im.style.objectPosition = b.pos || "50% 25%"; ring.append(im); post.src = b.post; card.style.width = "960px"; card.append(post);
    const name = lab(txt(`${b.key}Who`, b.who), "j-src");
    root.append(ring, card, name);
    const burst = pulse(root, 600);
    return { root, update(t) {
      burst(t, 0.05, -230);
      J.enter(ring, t, 0, 0, -250, 1, 0, 0.01);
      put(name, 0, -40); name.style.clipPath = `inset(0 ${(1 - out(prog(t, 0.35, 0.3))) * 100}% 0 0)`;
      J.enter(card, t, 0.55, 0, 190, 1, -1.5, 0.012);
    } };
  };

  // ---- jchart: the share price drawing itself from day to day, the prices landing on their points ----------------
  TK.beats.jchart = function (b) {
    const root = el("div", "g j"), W = 900, H = 520, pts = b.pts, lo = Math.min(...pts.map((p) => p[2])) - 12, hi = Math.max(...pts.map((p) => p[2])) + 8;
    const xy = pts.map((p, i) => [-W / 2 + (W * i) / (pts.length - 1), -H / 2 + (H * (hi - p[2])) / (hi - lo)]);
    const col = b.up ? "var(--good)" : "var(--line)";
    const d = "M" + xy.map(([x, y]) => `${x + W / 2},${y + H / 2}`).join(" L");
    const svg = el("div", "j-chart", `<svg width="${W}" height="${H + 40}" viewBox="0 0 ${W} ${H + 40}"><defs><linearGradient id="jg${b.from}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity="0.42"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
      <path class="j-area" d="${d} L${W},${H + 40} L0,${H + 40} Z" fill="url(#jg${b.from})"/><path class="j-line" d="${d}" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><circle r="15" fill="currentColor"/></svg>`);
    svg.style.color = col;
    const labels = pts.map((p, i) => el("div", `j-px${i === pts.length - 1 ? " j-pill" : ""}`, p[1] || "")), days = pts.map((p) => el("div", "j-day", p[0]));
    root.append(svg, ...labels, ...days);
    const path = svg.querySelector(".j-line"), area = svg.querySelector(".j-area"), dot = svg.querySelector("circle"), L = path.getTotalLength ? path.getTotalLength() : 1200;
    return { root, update(t) {
      put(svg, 0, (b.y || 0) + 20, 1 + 0.01 * t); soft(svg, prog(t, 0, 0.2));
      const q = io(prog(t, 0.2, b.draw || 1.4)), len = path.getTotalLength ? path.getTotalLength() : L;
      path.style.strokeDasharray = len; path.style.strokeDashoffset = len * (1 - q); area.style.opacity = q;
      if (path.getPointAtLength) { const pt = path.getPointAtLength(len * q); dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y); }
      pts.forEach((p, i) => {
        const [x, y] = xy[i], at = 0.2 + (b.draw || 1.4) * (i / (pts.length - 1)), last = i === pts.length - 1;
        // a price sits above its point; the last one sits below and to the left of it, clear of the line
        put(labels[i], x + (last ? -130 : i === 0 ? 60 : 0), (b.y || 0) + 20 + y + (last ? 75 : -60)); soft(labels[i], prog(t, at, 0.25));
        put(days[i], x, (b.y || 0) + 20 + H / 2 + 60); soft(days[i], prog(t, at, 0.25));
      });
    } };
  };

  // ---- jcount: a big number landing over a burst (counting up when it is a count), a red label under it ------------
  TK.beats.jcount = function (b) {
    const root = el("div", "g j"), big = el("div", `j-big ${b.tone || ""}`), sub = lab(txt(`${b.key}Sub`, b.sub), "j-role j-sub");
    root.append(big, sub);
    const burst = pulse(root, 820);
    return { root, update(t) {
      burst(t, 0.05);
      big.textContent = b.count ? `${Math.round(b.count * out(prog(t, 0.05, b.cd || 1.3))).toLocaleString("en-US")}${b.suffix || ""}` : txt(`${b.key}Big`, b.big);
      const p = prog(t, 0.02, 0.3); put(big, 0, (b.y || 0) - 30, lerp(1.45, 1, out(p)) * (1 + 0.03 * t)); big.style.filter = p < 1 ? `blur(${(1 - out(p)) * 18}px)` : ""; big.style.opacity = prog(t, 0.02, 0.08);
      put(sub, 0, (b.y || 0) + 150); sub.style.clipPath = `inset(0 ${(1 - out(prog(t, 0.45, 0.3))) * 100}% 0 0)`;
    } };
  };

  // ---- jquote: words someone said, on a lit glass card, word by word; who said it under it --------------------------
  TK.beats.jquote = function (b) {
    const root = el("div", "g j"), card = el("div", "j-glass j-quote"), q = el("div", "j-q", words(txt(`${b.key}Q`, b.q))), who = el("div", "j-who", txt(`${b.key}Who`, b.who));
    card.append(el("div", "j-qm", "“"), q, who); root.append(card);
    return { root, update(t) {
      J.enter(card, t, 0, 0, b.y || 0, 1, 0, 0.008);
      q.querySelectorAll(".w").forEach((w, i) => soft(w, prog(t, 0.35 + i * 0.07, 0.2))); soft(who, prog(t, 0.9, 0.3));
    } };
  };

  // ---- jtwist: two words land over a burst ----------------------------------------------------------------------------
  TK.beats.jtwist = function (b) {
    const root = el("div", "g j"), w = el("div", "j-twist", `${txt(`${b.key}A`, b.a)} <span class="j-serif">${txt(`${b.key}B`, b.b)}</span>`);
    if (b.size) w.style.fontSize = `${b.size}px`;
    root.append(w); const burst = pulse(root, 900);
    return { root, update(t) {
      burst(t, 0.42);
      const p = prog(t, 0.4, 0.3); put(w, 0, b.y || 0, lerp(1.6, 1, out(p)) * (1 + 0.04 * t)); w.style.opacity = t < 0.4 ? 0 : 1; w.style.filter = p < 1 ? `blur(${(1 - out(p)) * 20}px)` : "";
    } };
  };

  // ---- jaura: the hook. A full section with depth and hero (the speaker low, cropped by the frame): the room is
  // covered, a red gradient box opens above him with one giant word sliding up letter by letter; at b.at the person it
  // is about (a cut-out photo) rises whole inside the box and the word moves up to make room. His hair sits over the
  // box's bottom edge.
  TK.beats.jaura = function (b) {
    // 16:9: a wide box across the top of the frame (anchor in the middle of the frame); the word moves left and the
    // cut-out rises on the right, so both stay clear of the speaker's head in the middle
    const WIDE = TK.W > TK.H, AY = WIDE ? TK.H / 2 : 792;
    const BOX = WIDE ? { w: 1800, h: b.boxH ?? 1120, y: b.boxY ?? 50 } : { w: 960, h: 880, y: b.boxY ?? 150 }, cy = BOX.y + BOX.h / 2 - AY;
    const root = el("div", "g j"), bg = el("div", "j-bg"), box = el("div", "j-abox"), shine = el("i", "j-shine");
    const word = el("div", "j-auraw", [...txt(`${b.key}Word`, b.word)].map((c) => `<span class="m"><span class="w">${c}</span></span>`).join(""));
    box.style.width = `${BOX.w}px`; box.append(shine, word); root.append(bg, box);
    if (b.size) word.style.fontSize = `${b.size}px`;
    const front = el("div", "g j"); let cut = null, who = null;
    if (b.photo) { cut = el("img", "j-cut"); cut.src = b.photo; box.append(cut); who = lab(txt(`${b.key}Who`, b.who), "j-src"); front.append(who); }
    const letters = [...word.querySelectorAll(".w")];
    return { root, front, update(t, d) {
      // b.grow ([start, length]): the box keeps its full width and grows in height, from a thin strip at its top edge
      // down to full height; without it, it opens from the middle
      const g0 = b.grow?.[0] ?? 0, gd = b.grow?.[1] ?? 0.42, p = prog(t, g0, gd);
      if (b.grow) {
        const h = lerp(110, BOX.h, out5(p)); box.style.height = `${h}px`; box.style.clipPath = "";
        put(box, 0, BOX.y + h / 2 - AY, 1 + 0.008 * Math.max(0, t - g0 - gd)); box.style.opacity = prog(t, g0, 0.06);
      } else {
        put(box, 0, cy, lerp(0.9, 1, back(p)) * (1 + 0.008 * t));
        box.style.clipPath = `inset(${(1 - out(p)) * 50}% 0 ${(1 - out(p)) * 50}% 0 round 56px)`;
      }
      const l0 = b.letters ?? 0.16;
      letters.forEach((l, i) => { const k = prog(t, l0 + i * 0.06, 0.38); l.style.transform = `translateY(${(1 - out5(k)) * 112}%)`; });
      const sw = (t % 1.6) / 1.6; shine.style.transform = `translateX(${lerp(-120, 330, sw)}%) skewX(-18deg)`; shine.style.opacity = t < 0.5 ? 0 : 1;
      const at = b.at ?? 1.2, k2 = cut ? out5(prog(t, at, 0.45)) : 0;
      // 16:9: the box runs off the bottom of the frame; the word sits high so the speaker's head covers its lower part,
      // and moves up and shrinks when the cut-out arrives
      if (WIDE) { word.style.left = "50%"; word.style.top = `${lerp(330, 190, k2)}px`; word.style.transform = `translate(-50%,-50%) scale(${lerp(1, 0.7, k2)})`; }
      else { word.style.top = `${lerp(BOX.h / 2, 175, k2)}px`; word.style.transform = `translate(-50%,-50%) scale(${lerp(1, 0.66, k2)})`; }
      if (cut) {
        const k3 = prog(t, at + 0.05, 0.5);
        cut.style.transform = `translateX(-50%) translateY(${lerp(520, 0, out5(k3))}px) scale(${lerp(0.94, 1, back(k3)) * (1 + 0.01 * Math.max(0, t - at))})`; cut.style.opacity = prog(t, at + 0.05, 0.1);
        if (WIDE) { cut.style.left = "77%"; cut.style.bottom = `${BOX.y + BOX.h - TK.H + 10}px`; }
        put(who, b.whoX ?? (WIDE ? 0.27 * BOX.w : -310), WIDE ? TK.H - AY - 70 : BOX.y + BOX.h - AY - 54); who.style.clipPath = `inset(0 ${(1 - out(prog(t, at + 0.4, 0.3))) * 100}% 0 0)`;
      }
    } };
  };

  // ---- jpic: one news photo on a lit screen, pushing in slowly toward the person it is about, a red ring drawn round
  // them, their name on a red label under it and the photo's credit on it.
  TK.beats.jpic = function (b) {
    const root = el("div", "g j"), tv = el("div", "j-tv j-pic"), im = el("img"), ring = el("i", "j-circ"), cred = el("div", "j-cred", txt(`${b.key}Cred`, b.cred)), tag = lab(txt(`${b.key}Name`, b.name), "j-src");
    im.src = b.src; tv.style.width = `${b.w || 900}px`; tv.style.height = `${b.h || 720}px`; tv.append(im, ring, cred); root.append(tv, tag);
    const burst = pulse(root, 820), [fx, fy, r] = b.ring || [50, 40, 12];
    return { root, update(t, d) {
      burst(t, 0.05);
      J.enter(tv, t, 0, 0, b.y || 0, 1, -1, 0.006);
      const z = lerp(1, b.z1 || 1.15, io(prog(t, b.zat ?? 0.3, b.zd ?? d - 0.3)));
      im.style.transformOrigin = `${fx}% ${fy}%`; im.style.transform = `scale(${z})`;
      // the ring follows the push-in: scaled about the same point
      const rx = fx, ry = fy, rr = r * z; Object.assign(ring.style, { left: `${rx}%`, top: `${ry}%`, width: `${rr * 2}%`, aspectRatio: "1" });
      const q = out(prog(t, 0.6, 0.45)); ring.style.transform = `translate(-50%,-50%) scale(${lerp(1.4, 1, q)})`; ring.style.opacity = q;
      put(tag, 0, (b.y || 0) + (b.h || 720) / 2 + 58); tag.style.clipPath = `inset(0 ${(1 - out(prog(t, 0.8, 0.3))) * 100}% 0 0)`;
    } };
  };

  // ---- jend: the closing clip, wide across the frame over a dark, slowly moving glow ---------------------------------
  TK.beats.jend = function (b) {
    // 16:9: the clip fills the frame
    const root = el("div", "g j"), tv = el("div", TK.W > TK.H ? "j-tv j-full" : "j-tv j-wide"), v = J.ins(b.clip);
    tv.append(v); root.append(tv);
    return { root, update(t) {
      J.seek(v, t);
      put(tv, 0, b.y || 0, lerp(0.94, 1.0, out5(prog(t, 0, 0.6))) * (1 + 0.012 * t)); tv.style.opacity = prog(t, 0, 0.15);
    } };
  };
})();

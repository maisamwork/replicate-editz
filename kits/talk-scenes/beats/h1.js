// "3 AI side hustles", round 2 scenes (data/edit-sh1.js). Same kit and look as beats/h0.js, plus:
//   hfeed    the hook: an endless wall of side-hustle tiles scrolling on a tilted plane behind the speaker, a counter
//            over his head; at b.gather the wall blurs back and three numbered cards (names hidden) fly to the front
//   hgrowth  the effort curve: flat for months 1-2 ("no instant results"), then it shoots up (b.up)
//   hheard   where you've heard of digital products: Instagram and YouTube tiles, then his own YouTube video as a
//            YouTube card (real thumbnail, title, views) sliding in large
//   hbook    the e-book: a 3D book (the real cover) turns in, real pages fan out of it, its name and facts land
//   hlink    "link in the description": the real logo, the name, and a YouTube description box with the line marked
(() => {
  const TK = window.TK, { el, clamp, lerp, out, out5, back, io, prog, put, soft, words, txt, pulse } = TK;
  const J = TK.J, { svg, lab } = TK.H0;
  const anchor = (root, b) => { if (b.ax != null) { root.style.left = `${b.ax}px`; root.style.top = `${b.ay}px`; root.style.transform = `scale(${b.gs ?? 1})`; } };
  const wipe = (e, t, at, d = 0.3) => (e.style.clipPath = `inset(0 ${(1 - out(prog(t, at, d))) * 100}% 0 0)`);
  const img = (src, cls = "") => { const i = el("img", cls); i.src = src; return i; };

  // ---- hfeed ---------------------------------------------------------------------------------------------------------
  TK.beats.hfeed = function (b) {
    const root = el("div", "g j h"), bg = el("div", "j-bg h-feedbg"), plane = el("div", "h-plane"), front = el("div", "g j h");
    const IC = ["bolt", "insta", "yt", "card", "globe", "book", "play", "mail", "dm", "cal", "rupee", "user", "box", "mega", "server", "me"];
    const cols = 6, rows = 9, tiles = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, nm = b.names[(i * 7) % b.names.length];
      const d = el("div", "h-ftile", `<span class="h-fic">${svg(IC[i % IC.length], 34)}</span><span>${nm}</span>`);
      plane.append(d); tiles.push([d, r, c]);
    }
    root.append(bg, plane);
    const count = el("div", "h-count"); if (b.countSize) count.style.fontSize = `${b.countSize}px`; const sub = lab(txt(`${b.key}Sub`, b.sub || "Side hustles out there"), "h-csub");
    root.append(count, sub);
    const three = [0, 1, 2].map((j) => { const c = el("div", "o-card h-k3", `<div class="h-k3n">${String(j + 1).padStart(2, "0")}</div><div class="h-k3q"><i></i><i></i><i></i></div>`); front.append(c); return c; });
    const burst = pulse(root, 760); root.append(root.firstChild); // the burst behind the speaker, over the wall
    return { root, front, update(t) {
      t += b.t0 || 0; anchor(root, b); anchor(front, b);
      const g = b.gather ?? 2.8, scroll = 260 * t + 120 * out(prog(t, 0, 0.6));
      const P = 330, H = 140;
      for (const [d, r, c] of tiles) { const y = ((r * H - scroll) % (rows * H) + rows * H) % (rows * H) - (rows * H) / 2; put(d, (c - (cols - 1) / 2) * P + (r % 2 ? 60 : -60), y); d.style.opacity = prog(t, 0.02 * (r * cols + c) % 0.5, 0.2); }
      const k = out(prog(t, g, 0.5));
      plane.style.transform = `translate(-50%,-50%) translateX(${b.planeX ?? 0}px) perspective(1500px) rotateX(${lerp(34, 40, k)}deg) scale(${lerp(1.05, 0.92, k)})`;
      plane.style.filter = k > 0 ? `blur(${k * 7}px)` : ""; plane.style.opacity = lerp(1, 0.32, k);
      // the counter climbs to 100+ over the first line
      const n = Math.round(100 * out(prog(t, 0.15, 1.5)));
      count.textContent = `${n}${n >= 100 ? "+" : ""}`;
      const pc = prog(t, 0.1, 0.3); put(count, b.countX ?? 0, b.countY ?? -350, lerp(1.4, 1, out(pc)) * (1 + 0.02 * t)); count.style.opacity = Math.min(prog(t, 0.1, 0.1), 1 - prog(t, g, 0.3)); count.style.filter = pc < 1 ? `blur(${(1 - out(pc)) * 14}px)` : "";
      put(sub, b.countX ?? 0, (b.countY ?? -350) + (b.countSize ?? 300) * 0.5); wipe(sub, t, 0.5); sub.style.opacity = 1 - prog(t, g, 0.3);
      burst(t, g + 0.1, b.threeY ?? 250);
      three.forEach((c, j) => J.enter(c, t, g + 0.12 + j * 0.15, (b.threeX ?? 0) + (j - 1) * 300, b.threeY ?? 250, b.threeScale ?? 0.92, (j - 1) * 4, 0.01));
    } };
  };

  // ---- hgrowth -------------------------------------------------------------------------------------------------------
  // b.flat: [start, end] of drawing the flat part; b.flag: second the "no results" flag lands; b.up: second the curve
  // shoots up; b.top: second the top label lands. Times in seconds of the section.
  TK.beats.hgrowth = function (b) {
    const root = el("div", "g j h"), W = 1300, Hh = 560;
    const months = ["Month 1", "Month 2", "Month 3", "Month 4"];
    const flatPts = [[0, 0.04], [0.1, 0.06], [0.2, 0.05], [0.3, 0.08], [0.42, 0.07], [0.5, 0.09]], upPts = [[0.5, 0.09], [0.62, 0.17], [0.74, 0.36], [0.86, 0.66], [1.0, 1.0]];
    const toXY = ([x, y]) => [x * W, Hh - y * Hh];
    const path = (pts) => "M" + pts.map(toXY).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L");
    const g = el("div", "h-chart", `<svg width="${W}" height="${Hh + 70}" viewBox="0 0 ${W} ${Hh + 70}">
      <g class="ax">${[0.25, 0.5, 0.75, 1].map((y) => `<line x1="0" x2="${W}" y1="${Hh - y * Hh}" y2="${Hh - y * Hh}"/>`).join("")}<line class="base" x1="0" x2="${W}" y1="${Hh}" y2="${Hh}"/></g>
      <path class="flat" d="${path(flatPts)}"/><path class="area" d="${path(upPts)} L${W},${Hh} L${W / 2},${Hh} Z"/><path class="up" d="${path(upPts)}"/><circle r="14"/></svg>`);
    const labels = months.map((m, i) => { const d = el("div", "h-month", m); root.append(d); return d; });
    const flag = el("div", "h-flag", `${svg("clock", 34)}<span>${words(txt(`${b.key}Flag`, b.flagText || "No instant results"))}</span>`);
    const top = el("div", "h-top", `${svg("bolt", 38)}<span>${words(txt(`${b.key}Top`, b.topText || "Then it gets easy"))}</span>`);
    const yl = el("div", "h-ylab", txt(`${b.key}Y`, b.yText || "Income"));
    root.append(g, flag, top, yl);
    const flat = g.querySelector(".flat"), up = g.querySelector(".up"), area = g.querySelector(".area"), dot = g.querySelector("circle");
    const burst = pulse(root, 700);
    return { root, update(t) {
      anchor(root, b);
      const y0 = b.y ?? 40; put(g, 0, y0 + 35); soft(g, prog(t, 0, 0.25));
      labels.forEach((d, i) => { put(d, -W / 2 + (W / 4) * (i + 0.5), y0 + Hh / 2 + 70); soft(d, prog(t, 0.1 + i * 0.08, 0.25)); });
      put(yl, -W / 2 - 10 + yl.offsetWidth / 2, y0 - Hh / 2 - 30); soft(yl, prog(t, 0.2, 0.3));
      const [f0, f1] = b.flat || [0.3, 2.2], qf = io(prog(t, f0, f1 - f0)), Lf = flat.getTotalLength ? flat.getTotalLength() : 700;
      flat.style.strokeDasharray = Lf; flat.style.strokeDashoffset = Lf * (1 - qf);
      const qu = io(prog(t, b.up ?? 3.2, 1.2)), Lu = up.getTotalLength ? up.getTotalLength() : 900;
      up.style.strokeDasharray = Lu; up.style.strokeDashoffset = Lu * (1 - qu); area.style.opacity = qu * 0.9;
      const on = qu > 0 ? up : flat, L = qu > 0 ? Lu : Lf, q = qu > 0 ? qu : qf;
      if (on.getPointAtLength) { const p = on.getPointAtLength(L * q); dot.setAttribute("cx", p.x); dot.setAttribute("cy", p.y); }
      root.classList.toggle("rising", qu > 0);
      const pf = prog(t, b.flag ?? 1.5, 0.35); put(flag, -W / 2 + W * 0.5 - 40, y0 + Hh / 2 - 0.09 * Hh - 95, lerp(0.7, 1, back(pf))); flag.style.opacity = Math.min(prog(t, b.flag ?? 1.5, 0.1), 1 - prog(t, b.up ?? 3.2, 0.4) * 0.6);
      burst(t, (b.top ?? 4.6) + 0.05, y0 - Hh / 2 + 10);
      const pt = prog(t, b.top ?? 4.6, 0.35); put(top, W / 2 - 230, y0 - Hh / 2 - 50, lerp(1.5, 1, out5(pt))); top.style.opacity = prog(t, b.top ?? 4.6, 0.1);
    } };
  };

  // ---- hheard --------------------------------------------------------------------------------------------------------
  TK.beats.hheard = function (b) {
    const root = el("div", "g j h"), head = el("div", "h-head", words(txt(`${b.key}Head`, b.head)));
    const tiles = b.tiles.map((x, i) => { const d = el("div", "h-card h-small"); d.append(img(x.logo, "h-logoimg"), el("div", "h-cl", words(txt(`${b.key}T${i}`, x.t)))); root.append(d); return [d, x]; });
    const v = b.video, card = el("div", "h-yt");
    card.innerHTML = `<div class="h-ytth"><img src="${v.thumb}"><b>${v.dur}</b></div><div class="h-ytrow"><img class="h-ytav" src="${v.avatar}"><div><div class="h-ytt">${txt(`${b.key}VT`, v.title)}</div><div class="h-ytm">${v.channel} · ${v.meta}</div></div></div>`;
    const mine = lab(txt(`${b.key}Mine`, b.mine || "My own video"), "h-mine");
    root.append(head, card, mine);
    const burst = pulse(root, 900);
    return { root, update(t) {
      anchor(root, b);
      put(head, 0, -410); head.querySelectorAll(".w").forEach((w, i) => soft(w, prog(t, 0.05 + i * 0.08, 0.2)));
      const vm = b.videoAt ?? 1e9, k = io(prog(t, vm, 0.6));
      tiles.forEach(([d, x], i) => { J.enter(d, t, x.at, lerp((i - 0.5) * 380, -560 + i * 0, k), lerp(40, -120 + i * 290, k), lerp(1, 0.72, k), 0, 0.004); });
      burst(t, vm + 0.1, 40);
      if (b.solo) {                                                        // one video, no tiles: the card big in the middle
        const sc = b.solo, cw = card.offsetWidth * sc, ch = card.offsetHeight * sc;
        J.enter(card, t, vm, 0, 50, sc, -1, 0.006); card.style.opacity = t < vm ? 0 : card.style.opacity;
        put(mine, -cw / 2 + mine.offsetWidth / 2, 50 - ch / 2 - 44); wipe(mine, t, vm + 0.4); put(head, 0, 50 - ch / 2 - 130);
      } else {
      J.enter(card, t, vm, 190, 40, 1, -1, 0.006); card.style.opacity = t < vm ? 0 : card.style.opacity;
      put(mine, 190 - 380 + mine.offsetWidth / 2, -300); wipe(mine, t, vm + 0.4);
      }
    } };
  };

  // ---- hbook ---------------------------------------------------------------------------------------------------------
  TK.beats.hbook = function (b) {
    const root = el("div", "g j h"), book = el("div", "h-book"), cover = el("div", "h-cover"), spine = el("div", "h-spine"), block = el("div", "h-pblock");
    cover.append(img(b.cover)); book.append(block, spine, cover);
    const pages = b.pages.map((p) => { const d = el("div", "h-page"); d.append(img(p)); root.append(d); return d; });
    const name = el("div", "h-bname", words(txt(`${b.key}Name`, b.name))), chips = (b.chips || []).map((c, i) => { const d = el("div", "h-bchip", `${svg(c.ic, 30)}<span>${txt(`${b.key}C${i}`, c.t)}</span>`); root.append(d); return d; });
    root.append(book, name);
    const burst = pulse(root, 900);
    return { root, update(t) {
      anchor(root, b); burst(t, 0.1, -20);
      const p = prog(t, 0, 0.8), q = out5(p);
      put(book, -330, -95, lerp(0.7, 1, back(p)) * (1 + 0.01 * t), `perspective(1600px) rotateY(${lerp(-70, -22, q)}deg) rotateX(${lerp(14, 6, q)}deg)`); book.style.opacity = prog(t, 0, 0.12);
      pages.forEach((d, i) => { const a = (b.pageAt ?? 0.7) + i * 0.32, k = out5(prog(t, a, 0.6)); put(d, lerp(-300, 120 + i * 150, k), lerp(-85, -115 + i * 26, k), lerp(0.5, 1, k), `rotate(${lerp(0, -8 + i * 6, k)}deg)`); d.style.opacity = prog(t, a, 0.1); d.style.zIndex = 3 + i; });
      put(name, 0, 285); name.querySelectorAll(".w").forEach((w, i) => soft(w, prog(t, (b.nameAt ?? 1.1) + i * 0.08, 0.25)));
      chips.forEach((d, i) => { const a = (b.nameAt ?? 1.1) + 0.4 + i * 0.15; put(d, (i - (chips.length - 1) / 2) * 360, 365, lerp(0.8, 1, back(prog(t, a, 0.3)))); d.style.opacity = prog(t, a, 0.12); });
    } };
  };

  // ---- hlink ---------------------------------------------------------------------------------------------------------
  TK.beats.hlink = function (b) {
    const root = el("div", "g j h"), logo = el("div", "h-lmark"); logo.append(img(b.mark));
    const word = b.wordText ? el("div", "h-ltext", words(txt(`${b.key}Name`, b.wordText))) : img(b.word, "h-lword"), call = lab(txt(`${b.key}Call`, b.call || "Link in the description"), "h-call");
    const box = el("div", "h-ydesc", `<div class="h-yd1">${txt(`${b.key}Meta`, b.meta || "")}</div><div class="h-yd2">${txt(`${b.key}Intro`, b.intro || "")}</div><div class="h-yl"><span>${txt(`${b.key}Line`, b.line)}</span><i class="h-pm"></i></div>`);
    const arrow = el("div", "h-arrow", `<svg width="70" height="96" viewBox="0 0 90 120"><path d="M45 6v96M12 70l33 34 33-34" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    root.append(logo, word, call, box, arrow);
    const mk = box.querySelector(".h-pm"), burst = pulse(root, 560);
    return { root, update(t) {
      anchor(root, b); burst(t, 0.05, -210);
      J.enter(logo, t, 0, -360, -210, 1, -4, 0.01);
      const wx = -360 + 110 + 50 + word.offsetWidth / 2; put(word, wx, -230); soft(word, prog(t, 0.2, 0.3)); word.style.transform += ` translateX(${lerp(-30, 0, out(prog(t, 0.2, 0.4)))}px)`;
      put(call, wx - word.offsetWidth / 2 + call.offsetWidth / 2, -130); wipe(call, t, 0.55);
      J.enter(box, t, 0.6, 0, 130, 1, 0, 0.005);
      if (mk) mk.style.clipPath = `inset(0 ${(1 - out(prog(t, 1.1, 0.45))) * 100}% 0 0)`;
      put(arrow, 0, 330 + Math.sin(Math.max(0, t - 1.3) * 7) * 10); arrow.style.opacity = prog(t, 1.0, 0.3);
    } };
  };
  // ---- hheights: the family's heights as bars growing to their value, the AI's guess as a band, a note -------------------
  TK.beats.hheights = function (b) {
    const root = el("div", "g j h"), lo = b.lo ?? 54, hi = b.hi ?? 74, Hm = 520, bw = 220, gap = 110, n = b.bars.length;
    const yv = (v) => Hm / 2 - ((v - lo) / (hi - lo)) * Hm;
    const base = el("i", "h-hbase"); root.append(base);
    const bars = b.bars.map((x, i) => { const bar = el("div", `h-hbar${x.me ? " me" : ""}`), val = el("div", "h-hval", x.label), nm = el("div", "h-hname", words(txt(`${b.key}N${i}`, x.name))); root.append(bar, val, nm); return { bar, val, nm, x, i }; });
    const band = el("div", "h-band2", `<span>${words(txt(`${b.key}Band`, b.bandText || ""))}</span>`); root.append(band);
    const note = b.note ? el("div", "h-hnote", `${svg("bolt", 34)}<span>${words(txt(`${b.key}Note`, b.note))}</span>`) : null; if (note) root.append(note);
    return { root, update(t) {
      anchor(root, b); const W = n * bw + (n - 1) * gap;
      put(base, 0, Hm / 2 + 2); base.style.width = `${W + 120}px`; soft(base, prog(t, 0, 0.3));
      for (const { bar, val, nm, x, i } of bars) {
        const cx = -W / 2 + bw / 2 + i * (bw + gap), q = out5(prog(t, x.at ?? i * 0.4, 0.7)), h = (Hm / 2 - yv(lo + (x.v - lo) * q));
        Object.assign(bar.style, { width: `${bw}px`, height: `${Math.max(0, h)}px` }); put(bar, cx, Hm / 2 - h / 2);
        put(val, cx, Hm / 2 - h - 46); val.style.opacity = prog(t, (x.at ?? 0) + 0.3, 0.2);
        put(nm, cx, Hm / 2 + 50); soft(nm, prog(t, x.at ?? 0, 0.25));
      }
      const [b0, b1] = b.band || [65, 66], qb = out(prog(t, b.bandAt ?? 1e9, 0.5));
      const y0 = yv(b1), y1 = yv(b0); Object.assign(band.style, { width: `${(W + 120) * qb}px`, height: `${y1 - y0 + 26}px` }); put(band, 0, (y0 + y1) / 2); band.style.opacity = qb > 0 ? 1 : 0;
      if (note) { const p = prog(t, b.noteAt ?? 1e9, 0.35); put(note, b.noteX ?? 0, -Hm / 2 - 70, lerp(0.8, 1, back(p))); note.style.opacity = prog(t, b.noteAt ?? 1e9, 0.12); }
    } };
  };

  // ---- hcreator: a creator's YouTube channel (avatar, name, subscribers, videos), then the product he sells ----------
  TK.beats.hcreator = function (b) {
    const root = el("div", "g j h"), ch = el("div", "h-chan");
    ch.innerHTML = `<div class="h-chtop"><img class="h-chav" src="${b.avatar}"><div><div class="h-chn2">${b.name}</div><div class="h-chs2">${b.handle} · ${b.subs}</div></div></div><div class="h-chvids">${b.thumbs.map((x) => `<img src="${x}">`).join("")}</div>`;
    const prod = el("div", "h-prod"); prod.append(img(b.product)); const pl = lab(txt(`${b.key}P`, b.productLabel), "j-src h-plab");
    root.append(ch, prod, pl);
    const burst = pulse(root, 820);
    return { root, update(t) {
      anchor(root, b); burst(t, 0.05, -40);
      const k = io(prog(t, b.productAt ?? 1e9, 0.6));
      J.enter(ch, t, 0, lerp(0, -430, k), lerp(-10, -20, k), lerp(1, 0.82, k), 0, 0.004);
      J.enter(prod, t, b.productAt ?? 1e9, 360, -20, 1, 2, 0.006); if (t < (b.productAt ?? 1e9)) prod.style.opacity = 0;
      put(pl, 360 - 330 + pl.offsetWidth / 2, -330); wipe(pl, t, (b.productAt ?? 1e9) + 0.4);
    } };
  };
})();

// Draws an edit (data/edit-*.js) at any time t, using the kit (kit.js) and the scenes that
// registered themselves (beats/*.js). Every position is worked out from t alone, so scrubbing,
// playing and (later) rendering frame by frame all show the same picture.
(() => {
  const { E, S, DEFAULTS, W, H, CX, clamp, lerp, back, title, face, stage, gfx, titles, front, capEl, cardWrap, popWrap, talk, person, beats: G, resetLock } = window.TK;

  // Build every section's titles and graphics once; render() only shows and updates them.
  // build() can be called again (TalkEdit.rebuild) after the words in E or window.TALK_TEXT
  // changed: it throws the old graphics away and makes them afresh. The page itself never does.
  let views = [];
  function build() {
    gfx.replaceChildren();
    front.replaceChildren();
    titles.replaceChildren();
    views = E.sections.map((s) => {
      const v = { titles: (s.titles || []).map((d) => ({ d, ...title(d) })), beats: (s.beats || []).filter((b) => G[b.type]).map((b) => ({ b, ...G[b.type](b) })) };
      v.titles.forEach((x) => titles.append(x.root));
      // A scene may also return `front`: a second root drawn over the speaker's cut-out (see `depth`).
      v.beats.forEach((x) => { gfx.append(x.root); if (x.front) front.append(x.front); if (x.b.gs) { x.root.style.setProperty("--gs", x.b.gs); x.front?.style.setProperty("--gs", x.b.gs); } });
      return v;
    });
    capIndex = -1;
  }

  // ---- The speaker ----------------------------------------------------------------------------
  const box = (e, x, y, w, h) => Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });

  function placeSpeaker(s, t) {
    // "graphic": the graphic has the whole frame and the speaker is not shown.
    cardWrap.style.display = s.layout === "graphic" ? "none" : "";
    if (s.layout === "graphic") { popWrap.style.display = "none"; return; }
    const f = face(s, t);
    if (s.layout === "full") {
      // The 16:9 clip fills the 9:16 frame by height; the face decides which slice of it shows.
      // hero ({ zoom, top }): the speaker smaller and lower, the top of his hair at `top` px, the bottom of him cropped
      // by the frame (a scene covers the room behind him; only his cut-out shows, with depth). With `fromTop` and `drop`
      // (seconds) he first drops from `fromTop` down to `top`, landing with a small overshoot.
      // A section may zoom on its own (s.zoom), e.g. the punch-ins of a 16:9 video; hero.x moves the hero off centre.
      const hero = s.hero, vh = H * (hero ? hero.zoom : s.zoom ?? S.fullZoom), vw = (vh * 16) / 9;
      const heroTop = hero && hero.fromTop != null ? lerp(hero.fromTop, hero.top, back(clamp((t - s.from - (hero.delay || 0)) / hero.drop))) : hero?.top;
      const vx = hero ? (hero.x ?? CX) - f.cx * vw : clamp(CX - f.cx * vw, W - vw, 0), vy = hero ? heroTop - f.top * vh : clamp(H * S.fullFaceY - f.cy * vh, H - vh, 0);
      // while he drops, the bottom edge of the clip shows inside the frame: fade it out
      // (hero.fade false: the drop is short enough that the clip's bottom never shows, so nothing is faded)
      const fade = hero && hero.fromTop != null && hero.fade !== false ? "linear-gradient(to bottom, #000 72%, transparent 96%)" : "";
      person.style.maskImage = fade; person.style.webkitMaskImage = fade;
      box(cardWrap, 0, 0, W, H);
      cardWrap.style.borderRadius = "0";
      box(talk, vx, vy, vw, vh);
      // depth: the cut-out of the speaker is drawn again over the graphics, so text and shapes
      // in the scene's root sit BEHIND him and anything in its `front` root sits in front.
      popWrap.style.display = s.depth ? "" : "none";
      if (s.depth) { box(popWrap, 0, 0, W, H); box(person, vx, vy, vw, vh); }
      return;
    }
    // A rounded card at the bottom. The clip inside is enlarged and placed so the top of the
    // hair sits popHeight above the card's edge; the cut-out draws just that part over the top.
    // A 16:9 edit puts the card at the side (cardX, its left edge) and makes it taller than 16:9 (cardH).
    person.style.maskImage = ""; person.style.webkitMaskImage = "";
    // A section may bring its own card (s.card: { x, w, top, h, zoom, pop, radius }), e.g. a small card in the corner
    // beside a screen recording; anything it leaves out comes from the style.
    const C = s.card || {}, cw = C.w ?? S.cardW, top = C.top ?? S.cardTop, zoom = C.zoom ?? S.cardZoom, pop = C.pop ?? S.pop;
    const cx0 = C.x ?? S.cardX ?? (W - cw) / 2, ccx = cx0 + cw / 2, vw = cw * zoom, vh = (vw * 9) / 16;
    const rise = pop ? (C.popHeight ?? S.popHeight) : -24;
    const vx = clamp(ccx - f.cx * vw, cx0 + cw - vw, cx0), vy = Math.min(top - rise - f.top * vh, top);
    const ch = Math.min(C.h ?? S.cardH ?? (cw * 9) / 16, vy + vh - top);
    box(cardWrap, cx0, top, cw, ch);
    cardWrap.style.borderRadius = `${C.radius ?? S.cardRadius}px`;
    box(talk, vx - cx0, vy - top, vw, vh);
    popWrap.style.display = pop ? "" : "none";
    box(popWrap, cx0, 0, cw, top + 1);
    box(person, vx - cx0, vy, vw, vh);
  }

  // ---- One frame ------------------------------------------------------------------------------
  // sceneTime (optional): (section index, t) => the second that section's graphics should draw.
  // The cuts, the speaker and the captions always follow t. Without it everything follows t.
  function render(t, sceneTime) {
    t = clamp(t, 0, E.length - 0.001);
    let si = E.sections.findIndex((s) => t >= s.from && t < s.to);
    if (si < 0) si = E.sections.length - 1;
    const s = E.sections[si];
    stage.dataset.layout = s.layout;
    // A section can have its own background (some videos switch between dark and light).
    const theme = s.theme || E.theme;
    stage.classList.toggle("dark", theme === "dark");
    stage.classList.toggle("light", theme === "light");
    stage.style.setProperty("--accent", S.accent);
    stage.style.setProperty("--line", S.line);
    // Two more colours a scene may use: a second accent, and the "good" colour (ticks, growth).
    stage.style.setProperty("--accent2", S.accent2 || S.accent);
    stage.style.setProperty("--good", S.good || "#22c55e");
    stage.style.fontFamily = S.font || "";
    placeSpeaker(s, t);
    views.forEach((v, i) => {
      const on = i === si, st = on && sceneTime ? sceneTime(i, t) : t;
      for (const x of [...v.titles, ...v.beats]) {
        const d = x.d || x.b, live = on && st >= d.from && st < d.to;
        x.root.style.display = live ? "" : "none";
        if (x.front) x.front.style.display = live ? "" : "none";
        if (live && x.d && (s.titleX != null || s.titleY != null)) { if (s.titleX != null) x.root.style.left = `${s.titleX - 540}px`; if (s.titleY != null) x.root.style.top = `${s.titleY}px`; } // a section may centre its title over its own graphic
        if (live) x.update(st - d.from, d.to - d.from, s);
      }
    });
    // The caption: always the same spot, swapped with no animation.
    let lo = 0, hi = E.captions.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (E.captions[m][0] <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    if (k !== capIndex) {
      capIndex = k;
      capText.textContent = k < 0 ? "" : E.captions[k][1];
      capEl.className = k >= 0 && E.captions[k][2] === "i" ? "serif" : "";
    }
    // Hidden whenever there is nothing to say (also before the first caption).
    capEl.style.visibility = k < 0 || !E.captions[k][1] ? "hidden" : "";
    // A section may move the caption (capY), box it ("pill") or hide it (capStyle: "none").
    capEl.dataset.style = s.capStyle || S.capStyle || "plain";
    capEl.style.top = `${s.capY ?? S.capY}px`;
    capEl.style.left = `${(s.capX ?? S.capX ?? CX) - W / 2}px`; // capX: the caption's centre (a 16:9 edit puts it on the speaker card)
    capEl.style.fontSize = `${S.capSize}px`;
    return si;
  }

  let capIndex = -1;
  const capText = capEl.appendChild(document.createElement("span"));
  build();
  window.TalkEdit = { render, rebuild: build, sections: () => views, E, S, DEFAULTS, resetLock, talk, person };
})();

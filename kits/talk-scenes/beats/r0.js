// Scenes for the side-hustles reels (data/edit-shr*.js, apps/doc-edit/side-hustles/reels/make_reels.py): each reel's
// own opening that says what the reel is about in the first seconds, and the closing call to action.
//   rmoney  a two-month income chart (few videos vs a video every day) with a 10-day streak under it
//   rbook   a prompt typing in Claude -> the finished e-book landing -> it is on sale on Super Profile
//   rdm     a phone: someone comments a word, the creator's auto-DM drops in with a button
//   rcta    'Comment' + the keyword typed big in a comment box, the video's thumbnail, what they get in the DM
// All centred on the graphics anchor (540, 792), for a "graphic" section (the whole 1080 x 1920 frame).
(() => {
  const TK = window.TK, { el, clamp, lerp, out, out5, back, io, prog, put, soft, words, txt, pulse } = TK, J = TK.J;
  // a headline: words arrive one by one; *word* is drawn in the accent colour
  const head = (text) => el("div", "r-head", text.split(" ").map((w) => (w.startsWith("*") ? `<span class="w r-hi">${w.replace(/\*/g, "")}</span>` : `<span class="w">${w}</span>`)).join(" "));
  const heads = (h, t, at = 0, gap = 0.06) => h.querySelectorAll(".w").forEach((w, i) => { const p = prog(t, at + i * gap, 0.22); w.style.opacity = p; w.style.filter = p < 1 ? `blur(${(1 - p) * 12}px)` : ""; w.style.transform = `translateY(${(1 - out(p)) * 26}px)`; });
  const pop = (e, t, at, x, y, s = 1, extra = "") => { const p = prog(t, at, 0.45); e.style.opacity = prog(t, at, 0.08); put(e, x, y + (1 - out5(p)) * 70, s * lerp(0.82, 1, back(p)), extra); };
  const money = (v) => `₹${Math.round(v).toLocaleString("en-IN")}`;

  TK.beats.rmoney = function (b) {
    const root = el("div", "g r"), h = head(txt(`${b.key}Head`, b.head || "")), chart = el("div", "r-bars");
    const col = (cls, m, n) => { const c = el("div", `r-col ${cls}`, `<div class="r-val"></div><div class="r-bar"><i></i></div><div class="r-mon">${m}</div><div class="r-note">${n}</div>`); chart.append(c); return c; };
    const A = col("r-a", txt(`${b.key}M1`, b.m1), txt(`${b.key}N1`, b.n1)), B = col("r-b", txt(`${b.key}M2`, b.m2), txt(`${b.key}N2`, b.n2));
    const days = el("div", "r-days", Array.from({ length: b.n || 10 }, (_, i) => `<span><b></b><em>${i + 1}</em></span>`).join("")), dl = el("div", "r-dlab", txt(`${b.key}Days`, b.days));
    const stamp = el("div", "r-stamp", txt(`${b.key}Stamp`, b.stamp));
    root.append(h, chart, days, dl, stamp);
    const tiles = [...days.children], max = Math.max(b.v1, b.v2);
    return { root, update(t) {
      const Y = b.y ?? 0; if (!b.head) h.style.display = "none"; else { put(h, 0, -560); heads(h, t, 0.05); }
      put(chart, 0, Y - 60, (b.s ?? 0.95) + 0.01 * t); soft(chart, prog(t, 0.3, 0.25));
      [[A, b.v1, 0.45, 0.6], [B, b.v2, 1.0, 1.0]].forEach(([c, v, at, d]) => {
        const p = out(prog(t, at, d)); c.querySelector(".r-bar i").style.height = `${(v / max) * 100 * p}%`; c.querySelector(".r-val").textContent = money(v * p);
      });
      put(days, 0, Y + 330); soft(days, prog(t, 1.5, 0.2));
      tiles.forEach((s, i) => s.classList.toggle("on", t >= 1.6 + i * 0.12));
      put(dl, 0, Y + 415); soft(dl, prog(t, 1.7, 0.3));
      const q = prog(t, 2.9, 0.35); stamp.style.opacity = q > 0 ? 1 : 0; put(stamp, 395, Y - 140, lerp(2.2, 1, back(q)), "rotate(-8deg)");
    } };
  };

  TK.beats.rbook = function (b) {
    const root = el("div", "g r"), h = head(txt(`${b.key}Head`, b.head || ""));
    const prompt = el("div", "r-prompt", `<img src="${b.logo}"><span class="r-typed"></span><i class="r-caret"></i>`);
    const ar1 = el("div", "r-arrow"), ar2 = el("div", "r-arrow");
    const pages = (b.pages || []).map((src) => { const p = el("img", "r-page"); p.src = src; return p; }), cover = el("img", "r-cover"); cover.src = b.cover;
    const shop = el("div", "r-shop", `<img src="${b.shopLogo}"><div><b>${txt(`${b.key}Shop`, b.shop)}</b><small>${txt(`${b.key}ShopSub`, b.shopSub)}</small></div><span>${txt(`${b.key}Buy`, b.buy)}</span>`);
    root.append(h, prompt, ar1, ...pages, cover, ar2, shop);
    const typed = prompt.querySelector(".r-typed"), full = txt(`${b.key}Prompt`, b.prompt);
    return { root, update(t) {
      const Y = b.y ?? 0; if (!b.head) h.style.display = "none"; else { put(h, 0, -590); heads(h, t, 0.0, 0.05); }
      pop(prompt, t, 0.2, 0, Y - 375); typed.textContent = full.slice(0, Math.round(full.length * prog(t, 0.3, 0.65)));
      prompt.querySelector(".r-caret").style.opacity = t < 1.4 && Math.floor(t * 4) % 2 === 0 ? 1 : 0;
      put(ar1, 0, Y - 245); ar1.style.display = "none"; ar1.style.clipPath = `inset(0 0 ${(1 - out(prog(t, 1.1, 0.25))) * 100}% 0)`;
      pop(cover, t, 1.0, 0, Y - 20, 0.8 + 0.02 * Math.max(0, t - 1.25));
      pages.forEach((p, i) => { const s = i ? 1 : -1, q = out(prog(t, 1.25 + i * 0.12, 0.4)); p.style.opacity = q; put(p, s * lerp(0, 175, q), Y + 0, 0.72, `rotate(${s * lerp(0, 9, q)}deg)`); });
      put(ar2, 0, Y + 300); ar2.style.display = "none"; ar2.style.clipPath = `inset(0 0 ${(1 - out(prog(t, 1.8, 0.25))) * 100}% 0)`;
      pop(shop, t, 2.0, 0, Y + 315);
    } };
  };

  // ---- the Instagram flow on a phone, red glow). Times are seconds into the section,
  //      set by the reel so each step lands on his words.
  const phone = () => el("div", "r-phone2", `<div class="r-scr"></div>`);
  const comments = (b, w) => `<div class="r-pane"><div class="r-ph-top">Comments</div>
      ${(b.others || []).map(([u, c]) => `<div class="r-cm"><i></i><div><b>${u}</b><span>${c}</span></div></div>`).join("")}
      <div class="r-cm r-me"><i></i><div><b>${txt(`${b.key}User`, b.user)}</b><span class="r-word"></span></div></div>
      <div class="r-reply"><i></i><div><b>${b.sender}</b><span>${txt(`${b.key}Reply`, b.reply || "Sent! Check your DMs 📩")}</span></div></div>
      <div class="r-ph-in">Add a comment…</div></div>`;
  const inbox = (b) => `<div class="r-pane"><div class="r-ph-top">Messages</div><div class="r-tabs"><b>Primary</b><span>General</span><span>Requests</span></div>
      <div class="r-rows"><div class="r-row r-new"><i class="r-av"><img src="${b.avatar}"></i><div><b>${b.sender}</b><span>${txt(`${b.key}Msg`, b.msg)}</span></div><em>now</em><u></u></div>
      ${(b.chats || []).map(([n, m, w]) => `<div class="r-row"><i class="r-av"></i><div><b>${n}</b><span>${m}</span></div><em>${w}</em></div>`).join("")}</div></div>`;
  const chat = (b) => `<div class="r-pane"><div class="r-ch-h"><i class="r-av"><img src="${b.avatar}"></i><b>${b.sender}</b></div>
      <div class="r-bub"><p>${txt(`${b.key}Msg`, b.msg)}</p><span class="r-btn2">${txt(`${b.key}Btn`, b.btn)}</span><i class="r-tap"></i></div>
      <div class="r-ph-in">Message…</div></div>`;
  const page = (b) => `<div class="r-pane r-shop2"><img src="${b.cover}"><b>${txt(`${b.key}Product`, b.product)}</b><span>${txt(`${b.key}Price`, b.price)}</span><em>Buy now</em></div>`;

  TK.beats.rdm = function (b) {           // comment -> the DM arrives in their inbox, among their other chats
    const root = el("div", "g r"), ph = phone(), scr = ph.firstChild, ban = el("div", "r-ban", `<i class="r-av"><img src="${b.avatar}"></i><div><small>Instagram · now</small><b>${b.sender}</b><span>${txt(`${b.key}Msg`, b.msg)}</span></div>`);
    scr.innerHTML = comments(b) + inbox(b); root.append(ph, ban);
    const [pc, pi] = scr.children, me = pc.querySelector(".r-me"), word = pc.querySelector(".r-word"), w = txt(`${b.key}Word`, b.word), nw = pi.querySelector(".r-new"), rows = pi.querySelector(".r-rows");
    const T = b.at;                        // { type, sent, inbox, dm }
    return { root, update(t) {
      J.enter(ph, t, 0, 0, b.y ?? 0, b.s ?? 0.92, 0, 0.008);
      me.style.opacity = prog(t, T.type - 0.1, 0.1); word.textContent = w.slice(0, Math.round(w.length * prog(t, T.type, 0.45)));
      me.classList.toggle("sent", t >= T.sent);
      const k = io(prog(t, T.inbox, 0.4)); pc.style.transform = `translateX(${-100 * k}%)`; pi.style.transform = `translateX(${100 - 100 * k}%)`;
      const n = out5(prog(t, T.dm, 0.45)); nw.style.height = `${lerp(0, 132, n)}px`; nw.style.opacity = n; nw.classList.toggle("lit", t >= T.dm + 0.3);
      const q = prog(t, T.dm - 0.15, 0.4), q2 = prog(t, T.dm + 1.3, 0.3); ban.style.opacity = q2 > 0 ? 1 - q2 : prog(t, T.dm - 0.15, 0.08);
      put(ban, 0, (b.y ?? 0) - 270 + lerp(-120, 0, out5(q)) - 80 * q2);
    } };
  };
  TK.beats.rchat = function (b) {         // the chat open: their message with the button; the comment reply goes out too
    const root = el("div", "g r"), ph = phone(), scr = ph.firstChild, rep = el("div", "r-repcard", `<small>${txt(`${b.key}RepLab`, "Reply to their comment")}</small><b>${b.sender}</b><span>${txt(`${b.key}Reply`, b.reply)}</span>`);
    scr.innerHTML = chat(b) + page(b); root.append(ph, rep);
    const [pc, pp] = scr.children, bub = pc.querySelector(".r-bub"), tap = pc.querySelector(".r-tap"), btn = pc.querySelector(".r-btn2"), T = b.at;   // { reply?, tap?, page? }
    pp.style.transform = "translateY(100%)"; tap.style.opacity = 0;
    return { root, update(t) {
      J.enter(ph, t, 0, b.x ?? 0, b.y ?? 0, b.s ?? 0.92, 0, 0.008);
      const m = prog(t, 0.25, 0.4); bub.style.opacity = m; bub.style.transform = `translateY(${(1 - out5(m)) * 40}px)`;
      if (T.reply != null) { const q = prog(t, T.reply, 0.45); rep.style.opacity = prog(t, T.reply, 0.08); put(rep, 0, (b.y ?? 0) + 300 + (1 - out5(q)) * 60, lerp(0.85, 1, back(q))); } else rep.style.opacity = 0;
      if (T.tap != null) {
        const k = prog(t, T.tap, 0.5); tap.style.opacity = k > 0 && k < 1 ? 1 - k : 0; tap.style.transform = `translate(-50%,-50%) scale(${lerp(0.3, 1.8, out(k))})`;
        btn.classList.toggle("hit", t >= T.tap && t < T.tap + 0.35);
        const pg = io(prog(t, T.page, 0.45)); pp.style.transform = `translateY(${100 - 100 * pg}%)`;
      }
    } };
  };

  TK.beats.rtiles = function (b) {        // a stack of lit glass rows, each landing on the word that names it; the first one lit red
    const root = el("div", "g r"), rows = (b.items || []).map((it, i) => {
      const r = el("div", `r-tile${it.hi ? " hi" : ""}`, `${it.logo ? `<img src="${it.logo}">` : `<i>${it.icon || ""}</i>`}<div><b>${txt(`${b.key}T${i}`, it.title)}</b><span>${txt(`${b.key}S${i}`, it.sub)}</span></div>${it.tag ? `<em>${txt(`${b.key}G${i}`, it.tag)}</em>` : ""}`);
      root.append(r); return r;
    });
    return { root, update(t) {
      const n = rows.length, gap = b.gap ?? 190;
      rows.forEach((r, i) => { const it = b.items[i]; pop(r, t, it.at ?? i * 0.4, 0, (b.y ?? 0) + (i - (n - 1) / 2) * gap, 1 + 0.008 * t); });
    } };
  };

  TK.beats.rcta = function (b) {          // Comment <KEYWORD>: what they get in the DM, the full video's thumbnail
    const root = el("div", "g r"), bar = el("div", "r-cbar", `<span>${txt("ctaLabel", b.label)}</span>`);
    const box = el("div", "r-cbox2", `<span class="r-key"></span><i class="r-caret"></i>`);
    const card = el("div", "r-thumb2", `<img src="${b.thumb}"><b class="r-play"></b>`);
    const gets = el("div", "r-gets", (b.gets || []).map((g, i) => `<div class="r-gt"><i>${["▶", "%"][i] || "✓"}</i><span>${txt(`ctaGet${i}`, g)}</span></div>`).join(""));
    const dm = el("div", "r-indm", txt("ctaInDm", b.indm));
    root.append(bar, box, card, gets, dm);
    const key = box.querySelector(".r-key"), k = txt("commentKeyword", b.keyword).toUpperCase(), burst = pulse(root, 900), gs = [...gets.children];
    return { root, update(t) {
      burst(t, 0.05);
      put(bar, 0, -660); bar.style.clipPath = `inset(-30px ${(1 - out(prog(t, 0.02, 0.4))) * 100}% -30px -30px)`;
      pop(box, t, 0.15, 0, -455, 1 + 0.012 * t);
      key.textContent = k.slice(0, Math.round(k.length * prog(t, 0.35, 0.55)));
      box.querySelector(".r-caret").style.opacity = Math.floor(t * 3) % 2 === 0 ? 1 : 0;
      pop(card, t, 0.7, 0, 20, 0.9 + 0.01 * t);
      put(gets, 0, 420); gs.forEach((g, i) => soft(g, prog(t, 1.2 + i * 0.25, 0.25)));
      put(dm, 0, 640); soft(dm, prog(t, 1.8, 0.3));
    } };
  };
})();

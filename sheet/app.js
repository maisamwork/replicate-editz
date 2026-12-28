// The effects sheet: one page. All data comes from data.js (window.DATA), built from the JSON files by
// `python3 scripts/vr.py build`. Nothing here edits data: to change something, edit the JSON and build again.
//
// Links open at an exact place:  index.html#video=side-hustles&t=132.2&effect=E043   ·   #effect=E043   ·   #theme=talk-screen
// Without a link the page opens on all effects, with search and filters.
(function () {
  const D = window.DATA || { effects: [], videos: [], themes: [], problems: [], counts: {} };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const byId = Object.fromEntries(D.effects.map((e) => [e.id, e]));
  const vById = Object.fromEntries(D.videos.map((v) => [v.id, v]));
  const tById = Object.fromEntries(D.themes.map((t) => [t.id, t]));
  const owner = D.owner || "";
  const fmt = (t) => { t = Math.max(0, Number(t) || 0); const m = Math.floor(t / 60); const s = (t - m * 60).toFixed(1).padStart(4, "0"); return `${m}:${s}`; };
  const isReel = (v) => !!v && (v.group === "reel" || v.format === "9:16");
  const words = (q) => (q || "").toLowerCase().split(/\s+/).filter(Boolean);
  const hayOf = (e) => [e.id, e.name, ...(e.aliases || []), e.summary, e.useFor, e.category, ...(e.tags || []), ...(e.themes || [])].join(" ").toLowerCase();
  const match = (hay, ws) => ws.every((w) => hay.includes(w));

  // ---------------------------------------------------------------------------------------------- state (kept in the link)
  const S = { video: null, t: null, effect: null, theme: null, q: "", cat: "", fmt: "", status: "", check: "" };
  function readHash() {
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    const legacy = new URLSearchParams(location.search);
    S.video = h.get("video") || (/video\.html$/.test(location.pathname) ? legacy.get("id") : null);
    S.theme = h.get("theme") || (/theme\.html$/.test(location.pathname) ? legacy.get("id") : null);
    S.t = h.has("t") ? parseFloat(h.get("t")) : null;
    S.effect = h.get("effect");
    S.q = h.get("q") || legacy.get("q") || "";
    S.cat = h.get("cat") || ""; S.fmt = h.get("format") || ""; S.status = h.get("status") || ""; S.check = h.get("check") || "";
    if (S.video && !vById[S.video]) S.video = null;
    if (S.theme && !tById[S.theme]) S.theme = null;
    if (S.effect && !byId[S.effect]) S.effect = null;
  }
  function link() {
    const p = new URLSearchParams();
    if (S.video) p.set("video", S.video);
    if (S.video && S.t != null && !isNaN(S.t)) p.set("t", (Math.round(S.t * 10) / 10).toString());
    if (S.effect) p.set("effect", S.effect);
    if (S.theme && !S.video) p.set("theme", S.theme);
    if (S.q) p.set("q", S.q);
    if (!S.video && !S.theme) { if (S.cat) p.set("cat", S.cat); if (S.fmt) p.set("format", S.fmt); if (S.status) p.set("status", S.status); if (S.check) p.set("check", S.check); }
    const s = p.toString();
    return s ? "#" + s : location.pathname.split("/").pop() || "index.html";
  }
  let quiet = false;
  function save() { quiet = true; history.replaceState(null, "", link()); quiet = false; }
  function go(changes) { Object.assign(S, changes); quiet = true; history.pushState(null, "", link()); quiet = false; render(); }

  // ---------------------------------------------------------------------------------------------- small UI helpers
  try { const t = localStorage.getItem("vr-theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
  function toggleTheme() {
    const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("vr-theme", next); } catch (e) {}
  }
  function toast(msg) {
    let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 1600);
  }
  function copy(text, label) {
    const done = () => toast("Copied " + (label || text));
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(done, () => {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { prompt("Copy this:", text); } ta.remove();
    });
  }
  const pageUrl = () => location.href.split("#")[0].split("?")[0].replace(/(video|theme)\.html$/, "index.html") + (link().startsWith("#") ? link() : "");
  function sayLine(e) {
    const ps = (e.params || []).filter((p) => p.type === "string" && p.default).slice(0, 2);
    const sets = ps.map((p) => `${p.id}="${String(p.default).slice(0, 24)}"`).join(" ");
    const len = Math.max(1, Math.round((e.timing && e.timing.length) || 3));
    return `apply "${e.name}" at 0:00-0:${String(Math.min(59, len)).padStart(2, "0")}${sets ? " " + sets : ""}`;
  }
  function initials(name) { return (name || "VR").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join(""); }
  const posterCache = {};
  const posterOf = (v) => {
    if (v.id in posterCache) return posterCache[v.id];
    let best = null;
    for (const e of D.effects) for (const m of e.mine || []) if (m.video === v.id && m.posterUrl && (!best || m.from < best.from)) best = m;
    return (posterCache[v.id] = best ? best.posterUrl : null);
  };

  // a clip: a file, or a time range of a stored video (loops from..to). Plays on hover or tap.
  function media(it, fallback) {
    const box = document.createElement("div");
    box.className = "media";
    if (!it) { box.innerHTML = `<span class="empty">${esc(fallback)}</span>`; return box; }
    if (it.notIncluded) { box.innerHTML = `<span class="empty">${esc(it.notIncluded)}</span>`; return box; }
    const v = vById[it.video];
    if (it.range && v && isReel(v)) box.classList.add("tall");
    if (it.posterUrl) box.insertAdjacentHTML("beforeend", `<img loading="lazy" alt="" src="${esc(it.posterUrl)}">`);
    else box.insertAdjacentHTML("beforeend", `<span class="empty">hover to play</span>`);
    box.insertAdjacentHTML("beforeend", `<span class="play" aria-hidden="true"></span>`);
    let vid = null;
    const start = () => {
      if (!vid) {
        vid = document.createElement("video");
        vid.muted = true; vid.playsInline = true; vid.preload = "auto";
        vid.src = it.url + (it.range ? `#t=${it.from},${it.to}` : "");
        if (it.range) {
          vid.addEventListener("loadedmetadata", () => { vid.currentTime = it.from; });
          vid.addEventListener("timeupdate", () => { if (vid.currentTime >= it.to - 0.05 || vid.currentTime < it.from - 0.5) vid.currentTime = it.from; });
        } else vid.loop = true;
        vid.onerror = () => box.classList.add("broken");
        box.appendChild(vid);
      }
      box.classList.add("playing");
      vid.play().catch(() => {});
    };
    const stop = () => { if (vid) vid.pause(); box.classList.remove("playing"); };
    box.addEventListener("mouseenter", start);
    box.addEventListener("mouseleave", stop);
    box.addEventListener("click", (ev) => { ev.stopPropagation(); if (box.classList.contains("playing") && vid && !vid.paused) stop(); else start(); });
    return box;
  }
  function clipLabel(it, kind) {
    if (!it) return `<b>${kind === "ref" ? "Reference" : esc(owner || "Ours")}</b>`;
    if (it.notIncluded) return `<b>Reference</b><span>${esc(it.from || "")} ${esc(it.at || "")}</span>`;
    const v = vById[it.video];
    const who = kind === "ref" ? "Reference" : (it.credit || owner || "Ours");
    const where = it.range && v ? `${v.title} · ${fmt(it.from)}` : `${it.from || it.label || ""} ${it.at || ""}`.trim();
    const muted = D.shared && D.shared.sound === "removed" && kind !== "ref" ? " · no sound" : "";
    return `<b>${esc(who)}</b>${muted}<span>${esc(where)}${it.range && it.label ? " · " + esc(it.label) : ""}</span>`;
  }
  function checkChips(e) {
    if (e.status === "final" && (e.tags || []).includes("proven")) return `<span class="chip ok">approved in a published video</span>`;
    const c = e.check || {};
    if (c.state === "none" || !c.state) return `<span class="chip">not checked yet</span>`;
    const out = [];
    (c.failed || []).forEach((f) => out.push(`<span class="chip bad" title="limit ${esc(f.limit)}">${esc(f.label)}: ${esc(f.value)}</span>`));
    if (c.passed) out.push(`<span class="chip ok">${c.passed}/${c.total} checks pass</span>`);
    if ((c.skipped || []).length) out.push(`<span class="chip" title="${esc(c.skipped.join(", "))}">${c.skipped.length} not measurable</span>`);
    out.push(c.watched ? `<span class="chip ok">watched: ${esc(c.watched.verdict)}</span>` : `<span class="chip">not watched yet</span>`);
    return out.join("");
  }

  // ---------------------------------------------------------------------------------------------- frame
  function frame() {
    document.body.innerHTML = "";
    const top = document.createElement("header"); top.className = "topbar";
    top.innerHTML = `
      <a class="brand" href="#" data-home><span class="mark">${esc(initials(owner))}</span><span class="brand-text"><b>${esc(owner || "Video replicate")}</b><small>Effects catalogue</small></span></a>
      <label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input type="search" placeholder="Search effects, scenes, sections (blur, ring, hook, coupon…)" aria-label="Search"><kbd>/</kbd></label>
      <div class="top-right"><span class="counts">${D.effects.length} effects · ${D.videos.length} videos</span>
        <button class="btn ghost" data-copylink title="Copy a link to exactly what you see">Copy link</button>
        <button class="btn ghost icon" data-themebtn title="Light / dark">◐</button></div>`;
    document.body.appendChild(top);
    if (D.shared) document.body.insertAdjacentHTML("beforeend", `<div class="notice">${owner ? `By <b>${esc(owner)}</b> · ` : ""}${esc(D.shared.notice || "")}</div>`);
    const shell = document.createElement("div"); shell.className = "shell";
    shell.innerHTML = `<nav class="rail" aria-label="Browse"></nav><main class="main"></main>`;
    document.body.appendChild(shell);
    const q = $("input", top);
    q.value = S.q;
    let h;
    q.addEventListener("input", () => { clearTimeout(h); h = setTimeout(() => { S.q = q.value.trim(); save(); renderMain(); }, 120); });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { ev.preventDefault(); q.focus(); q.select(); }
      if (ev.key === "Escape") closeDrawer();
    });
    $("[data-themebtn]", top).onclick = toggleTheme;
    $("[data-copylink]", top).onclick = () => { save(); copy(pageUrl(), "the link"); };
    $("[data-home]", top).onclick = (ev) => { ev.preventDefault(); go({ video: null, theme: null, effect: null, t: null }); };
  }

  function rail() {
    const r = $(".rail");
    const vids = D.videos.filter((v) => v.kind === "mine" && !isReel(v));
    const reels = D.videos.filter((v) => v.kind === "mine" && isReel(v));
    const refs = D.videos.filter((v) => v.kind !== "mine");
    const item = (v) => {
      const p = posterOf(v);
      const n = new Set((v.placements || []).map((x) => x.effect)).size;
      return `<a href="#" data-video="${esc(v.id)}" class="ritem ${S.video === v.id ? "on" : ""}">
        <span class="thumb ${isReel(v) ? "tall" : ""}">${p ? `<img loading="lazy" alt="" src="${esc(p)}">` : ""}</span>
        <span class="rtext"><b>${esc(v.title)}</b><small>${fmt(v.length || 0).replace(/\.\d$/, "")} · ${n} effects</small></span></a>`;
    };
    r.innerHTML = `
      <a href="#" data-all class="rall ${!S.video && !S.theme ? "on" : ""}"><b>All effects</b><small>${D.effects.length}</small></a>
      ${vids.length ? `<h3>Videos</h3>${vids.map(item).join("")}` : ""}
      ${reels.length ? `<h3>Reels</h3>${reels.map(item).join("")}` : ""}
      ${refs.length ? `<h3>References</h3>${refs.map(item).join("")}` : ""}
      <h3>Themes</h3>${D.themes.map((t) => `<a href="#" data-theme="${esc(t.id)}" class="rtheme ${S.theme === t.id ? "on" : ""}"><span>${esc(t.name)}</span><small>${(t.effects || []).length}</small></a>`).join("")}`;
    r.onclick = (ev) => {
      const a = ev.target.closest("a"); if (!a) return; ev.preventDefault();
      if (a.dataset.all != null) go({ video: null, theme: null, effect: null, t: null });
      else if (a.dataset.video) go({ video: a.dataset.video, theme: null, effect: null, t: null });
      else if (a.dataset.theme) go({ theme: a.dataset.theme, video: null, effect: null, t: null });
    };
  }

  // ---------------------------------------------------------------------------------------------- cards
  function card(e) {
    const el = document.createElement("article");
    el.className = "card"; el.dataset.id = e.id;
    const refs = (e.references || []);
    const mine = e.mine || [];
    const pair = document.createElement("div"); pair.className = "pair" + (refs.length ? " two" : "");
    if (refs.length) {
      const a = document.createElement("figure"); a.appendChild(media(refs.find((x) => !x.notIncluded) || refs[0], "no reference clip"));
      a.insertAdjacentHTML("beforeend", `<figcaption>${clipLabel(refs.find((x) => !x.notIncluded) || refs[0], "ref")}</figcaption>`); pair.appendChild(a);
    }
    const b = document.createElement("figure"); b.appendChild(media(mine[0], "not made yet"));
    b.insertAdjacentHTML("beforeend", `<figcaption>${clipLabel(mine[0], "mine")}</figcaption>`); pair.appendChild(b);
    el.appendChild(pair);
    const places = e.usedIn || [];
    const vids = [...new Set(places.map((u) => u.video))];
    const body = document.createElement("div"); body.className = "cbody";
    body.innerHTML = `
      <div class="ctitle"><span class="eid">${esc(e.id)}</span><h2>${esc(e.name)}</h2><span class="pill ${esc(e.status)}">${esc(e.status)}</span></div>
      <p class="summary">${esc(e.summary || "")}</p>
      <div class="chips"><span class="chip cat">${esc(e.category)}</span>${(e.themes || []).map((t) => `<a class="chip" href="#" data-theme="${esc(t)}">${esc((tById[t] || {}).name || t)}</a>`).join("")}${checkChips(e)}</div>
      ${vids.length ? `<div class="used"><span class="muted small">Seen in</span>${vids.map((v) => { const n = places.filter((u) => u.video === v).length; const f = places.find((u) => u.video === v); return `<a href="#" class="usedlink" data-video="${esc(v)}" data-t="${f.from}" data-effect="${esc(e.id)}">${esc(((vById[v] || {}).title || v).replace(/ \(.*\)$/, ""))} <b>${n}×</b></a>`; }).join("")}</div>` : ""}
      <div class="cactions"><button class="btn" data-open>How it's made</button><button class="btn ghost" data-say title="${esc(sayLine(e))}">Copy “apply”</button></div>`;
    el.appendChild(body);
    body.addEventListener("click", (ev) => {
      const a = ev.target.closest("[data-theme]"); if (a) { ev.preventDefault(); go({ theme: a.dataset.theme, video: null, effect: null }); return; }
      const u = ev.target.closest(".usedlink"); if (u) { ev.preventDefault(); go({ video: u.dataset.video, t: parseFloat(u.dataset.t), effect: u.dataset.effect, theme: null }); return; }
      if (ev.target.closest("[data-open]")) { S.effect = e.id; save(); drawer(e); return; }
      if (ev.target.closest("[data-say]")) copy(sayLine(e), "the apply line");
    });
    return el;
  }

  // ---------------------------------------------------------------------------------------------- effect details (drawer)
  function closeDrawer() {
    const d = $(".drawer"); if (!d) return;
    d.remove(); $(".scrim")?.remove();
    if (S.effect && !S.video) { S.effect = null; save(); }
  }
  function details(e) {
    const rows = (e.params || []).map((p) => `<tr><td class="mono">${esc(p.id)}</td><td>${esc(p.type)}</td><td>${esc(String(p.default == null ? "" : p.default).slice(0, 90))}</td></tr>`).join("");
    const steps = (e.steps || []).map((s) => `<li>${esc(s)}</li>`).join("");
    const tpl = e.template || {};
    const places = e.usedIn || [];
    const byV = {};
    places.forEach((u) => (byV[u.video] = byV[u.video] || []).push(u));
    const placeHtml = Object.entries(byV).map(([v, list]) => `<div class="places"><b>${esc((vById[v] || {}).title || v)}</b><div class="times">${list.map((u) => `<a href="#" class="time" data-video="${esc(v)}" data-t="${u.from}">${fmt(u.from)}</a>`).join("")}</div></div>`).join("");
    return `
      <div class="dhead"><span class="eid">${esc(e.id)}</span><h2>${esc(e.name)}</h2><span class="pill ${esc(e.status)}">${esc(e.status)}</span></div>
      ${(e.aliases || []).length ? `<p class="muted">Also called: ${esc(e.aliases.join(", "))}</p>` : ""}
      <p>${esc(e.summary || "")}</p>
      ${e.useFor ? `<p><b>Use it for:</b> ${esc(e.useFor)}</p>` : ""}
      ${steps ? `<h4>How it's made</h4><ol class="steps">${steps}</ol>` : ""}
      ${tpl.kind ? `<h4>Where it lives</h4><p class="mono small">${esc(tpl.kind)}${tpl.path ? " · " + esc(tpl.path) : ""}</p>${tpl.notes ? `<p class="muted small">${esc(tpl.notes)}</p>` : ""}` : ""}
      ${rows ? `<h4>Settings</h4><table><tr><th>Setting</th><th>Type</th><th>Value</th></tr>${rows}</table>` : ""}
      ${placeHtml ? `<h4>Where it appears <small>${places.length}</small></h4>${placeHtml}` : ""}
      <h4>Say it to the AI</h4><div class="say"><code>${esc(sayLine(e))}</code><button class="btn ghost" data-say>Copy</button></div>
      <p class="muted small">Folder: <span class="mono">catalogue/${esc(e.folder)}</span>${e.statusNote ? " · " + esc(e.statusNote) : ""}</p>`;
  }
  function drawer(e) {
    const old = $(".drawer"); if (old) { old.remove(); $(".scrim")?.remove(); }
    const scrim = document.createElement("div"); scrim.className = "scrim"; scrim.onclick = closeDrawer;
    const d = document.createElement("aside"); d.className = "drawer"; d.setAttribute("aria-label", e.name);
    d.innerHTML = `<button class="btn ghost icon close" title="Close (Esc)">✕</button>`;
    const refs = e.references || [];
    const pair = document.createElement("div"); pair.className = "pair" + (refs.length ? " two" : "");
    if (refs.length) { const f = document.createElement("figure"); f.appendChild(media(refs[0], "")); f.insertAdjacentHTML("beforeend", `<figcaption>${clipLabel(refs[0], "ref")}</figcaption>`); pair.appendChild(f); }
    const f2 = document.createElement("figure"); f2.appendChild(media((e.mine || [])[0], "not made yet")); f2.insertAdjacentHTML("beforeend", `<figcaption>${clipLabel((e.mine || [])[0], "mine")}</figcaption>`); pair.appendChild(f2);
    d.appendChild(pair);
    d.insertAdjacentHTML("beforeend", `<div class="dbody">${details(e)}</div>`);
    d.addEventListener("click", (ev) => {
      if (ev.target.closest(".close")) { closeDrawer(); return; }
      const tm = ev.target.closest(".time"); if (tm) { ev.preventDefault(); $(".drawer")?.remove(); $(".scrim")?.remove(); go({ video: tm.dataset.video, t: parseFloat(tm.dataset.t), effect: e.id, theme: null }); return; }
      if (ev.target.closest("[data-say]")) copy(sayLine(e), "the apply line");
    });
    document.body.append(scrim, d);
  }

  // ---------------------------------------------------------------------------------------------- page: all effects
  function allEffects(main) {
    const cats = (D.categories || []).filter((c) => D.effects.some((e) => e.category === c));
    const formats = [["", "All formats"], ["16:9", "16:9 videos"], ["9:16", "9:16 reels"]];
    const fmtCount = (f) => D.effects.filter((e) => !f || (e.tags || []).includes(f) || (e.mine || []).some((m) => (vById[m.video] || {}).format === f)).length;
    main.innerHTML = `
      <div class="pagehead"><h1>All effects</h1><p class="muted">Pick a video or reel on the left to see every effect where it happens. Or search and filter here; hover a clip to play it.</p></div>
      <div class="filters">
        <div class="catrow"><button class="cat ${!S.cat ? "on" : ""}" data-cat="">All</button>${cats.map((c) => `<button class="cat ${S.cat === c ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}<small>${D.effects.filter((e) => e.category === c).length}</small></button>`).join("")}</div>
        <div class="selrow">
          <div class="seg" role="group" aria-label="Format">${formats.map(([v, l]) => `<button data-fmt="${v}" class="${S.fmt === v ? "on" : ""}">${l}<small>${fmtCount(v)}</small></button>`).join("")}</div>
          <select data-f="status" aria-label="Status"><option value="">Any status</option>${(D.statuses || []).map((s) => `<option ${S.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          <select data-f="check" aria-label="Check"><option value="">Any check</option><option value="fail" ${S.check === "fail" ? "selected" : ""}>Failing a check</option><option value="pass" ${S.check === "pass" ? "selected" : ""}>All checks pass</option><option value="none" ${S.check === "none" ? "selected" : ""}>Not checked</option></select>
          <span class="resultcount"></span>
        </div>
      </div>
      <div class="hits"></div>
      <div class="grid"></div>`;
    if ((D.problems || []).length) main.insertAdjacentHTML("afterbegin", `<div class="problems"><b>${D.problems.length} problem(s) in the data:</b> ${D.problems.map(esc).join(" · ")}</div>`);
    $(".catrow", main).onclick = (ev) => { const b = ev.target.closest("[data-cat]"); if (b) { S.cat = b.dataset.cat; save(); renderMain(); } };
    $$("select[data-f]", main).forEach((s) => (s.onchange = () => { S[s.dataset.f] = s.value; save(); renderMain(); }));
    $(".seg", main).onclick = (ev) => { const b = ev.target.closest("[data-fmt]"); if (b) { S.fmt = b.dataset.fmt; save(); renderMain(); } };
    const ws = words(S.q);
    const rank = (e) => ((e.tags || []).includes("proven") ? 0 : e.status === "final" ? 1 : 2);
    const list = D.effects.slice().sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id)).filter((e) => {
      if (ws.length && !match(hayOf(e), ws)) return false;
      if (S.cat && e.category !== S.cat) return false;
      if (S.fmt && !(e.tags || []).includes(S.fmt) && !(e.mine || []).some((m) => (vById[m.video] || {}).format === S.fmt)) return false;
      if (S.status && e.status !== S.status) return false;
      if (S.check && ((e.check || {}).state || "none") !== S.check) return false;
      return true;
    });
    $(".resultcount", main).textContent = `${list.length} of ${D.effects.length} effects`;
    const grid = $(".grid", main);
    list.forEach((e) => grid.appendChild(card(e)));
    if (!list.length) grid.innerHTML = `<p class="muted pad">Nothing matches. Clear the search or a filter.</p>`;
    if (ws.length) {   // sections whose names match: jump straight to that moment
      const hits = [];
      D.videos.forEach((v) => (v.sections || []).forEach((s) => { if (match((s.name + " " + (s.scenes || []).join(" ")).toLowerCase(), ws)) hits.push([v, s]); }));
      if (hits.length) {
        $(".hits", main).innerHTML = `<span class="muted small">Moments in the videos</span>${hits.slice(0, 12).map(([v, s]) => `<a href="#" class="hit" data-video="${esc(v.id)}" data-t="${s.from}"><b>${fmt(s.from)}</b> ${esc(s.name)} <small>${esc(v.title.replace(/ \(.*\)$/, ""))}</small></a>`).join("")}${hits.length > 12 ? `<span class="muted small">+${hits.length - 12} more</span>` : ""}`;
        $(".hits", main).onclick = (ev) => { const a = ev.target.closest(".hit"); if (a) { ev.preventDefault(); go({ video: a.dataset.video, t: parseFloat(a.dataset.t), effect: null }); } };
      }
    }
    if (S.effect && byId[S.effect] && !$(".drawer")) drawer(byId[S.effect]);
  }

  // ---------------------------------------------------------------------------------------------- page: one video or reel
  let zoom = 1;
  function videoView(main, v) {
    const length = v.length || Math.max(1, ...(v.placements || []).map((p) => p.to || 0));
    const placements = v.placements || [];
    const order = [];
    placements.forEach((p) => { if (!order.includes(p.effect)) order.push(p.effect); });
    const used = order.map((id) => byId[id]).filter(Boolean);
    const theme = tById[v.theme];
    const sections = v.sections || [];
    main.innerHTML = `
      <div class="pagehead"><p class="eyebrow">${isReel(v) ? "Reel · 9:16" : "Video · " + esc(v.format || "")} · ${fmt(length)}${v.fullLength ? ` · showreel of the ${fmt(v.fullLength).replace(/\.\d$/, "")} video` : ""}${theme ? ` · <a href="#" data-theme="${esc(theme.id)}">${esc(theme.name)}</a>` : ""}</p>
        <h1>${esc(v.title)}</h1>
        <p class="muted">${v.kind === "mine" ? `${esc(owner ? owner + "'s" : "Your")} ${isReel(v) ? "reel" : "video"}` : "Reference video"}${v.notes ? " · " + esc(v.notes) : ""}</p></div>
      <div class="stage ${isReel(v) ? "reel" : ""}">
        <div class="player">${v.previewUrl ? `<video controls muted playsinline preload="metadata" src="${esc(v.previewUrl)}"></video>` : `<p class="muted pad">No preview stored for this video.</p>`}
          <div class="now"><span class="nowtime mono">0:00.0</span><span class="nowsec"></span></div></div>
        <div class="side">
          <div class="sidehead"><h3>Effects here <small>${used.length}</small></h3><input type="search" class="localq" placeholder="Filter effects" aria-label="Filter effects"></div>
          <div class="elist">${used.map((e) => { const n = placements.filter((p) => p.effect === e.id).length; return `<button class="erow" data-effect="${esc(e.id)}"><span class="ename">${esc(e.name)}</span><small>${esc(e.id)} · ${esc(e.category)} · ${n}×</small></button>`; }).join("") || `<p class="muted pad">No effects placed yet.</p>`}</div>
        </div>
      </div>
      <div class="effectpanel"></div>
      ${sections.length || placements.length ? `
      <div class="tlbar"><h3>Timeline</h3><div class="zoom" role="group" aria-label="Zoom">${[1, 2, 4, 8, 16].map((z) => `<button class="${z === zoom ? "on" : ""}" data-z="${z}">${z}×</button>`).join("")}</div><span class="muted small">Click a block to jump there · the picked effect's lane is lit</span></div>
      <div class="timeline"><div class="tl-labels"></div><div class="tl-scroll"><div class="tl-track"></div></div></div>` : ""}
      ${sections.length ? `<h3 class="sechead">Sections <small>${sections.length}</small></h3><div class="sections"></div>` : ""}`;
    const video = $(".player video", main);
    const nowtime = $(".nowtime", main), nowsec = $(".nowsec", main);
    const secAt = (t) => sections.find((s) => t >= s.from && t < s.to);
    const lanes = (sections.length ? [{ key: "sections", label: "Sections", blocks: sections.map((s) => ({ from: s.from, to: s.to, label: s.name, cls: "sec " + (s.layout || "") })) }] : [])
      .concat(used.map((e) => ({ key: e.id, label: e.name, blocks: placements.filter((p) => p.effect === e.id).map((p) => ({ from: p.from, to: p.to, label: p.label || e.name, cls: "eff" })) })));
    const labels = $(".tl-labels", main), track = $(".tl-track", main), scroller = $(".tl-scroll", main);
    function drawTimeline() {
      if (!track) return;
      track.style.width = `${zoom * 100}%`;
      const step = [1, 2, 5, 10, 15, 30, 60, 120, 300].find((s) => length / s / zoom <= 14) || 600;
      let ticks = ""; for (let t = 0; t <= length; t += step) ticks += `<span style="left:${(t / length) * 100}%">${fmt(t).replace(/\.0$/, "")}</span>`;
      labels.innerHTML = `<div class="tl-ruler-l"></div>` + lanes.map((l) => `<div class="tl-label ${l.key === S.effect ? "on" : ""}" data-effect="${l.key === "sections" ? "" : esc(l.key)}" title="${esc(l.label)}">${esc(l.label)}</div>`).join("");
      track.innerHTML = `<div class="tl-ruler">${ticks}</div>` + lanes.map((l) => `<div class="tl-lane ${l.key === S.effect ? "on" : ""}" data-lane="${esc(l.key)}">${l.blocks.map((b) => `<div class="blk ${b.cls}" data-t="${b.from}" ${l.key !== "sections" ? `data-effect="${esc(l.key)}"` : ""} title="${esc(b.label)} · ${fmt(b.from)}–${fmt(b.to)}" style="left:${(b.from / length) * 100}%;width:${Math.max(0.12, ((b.to - b.from) / length) * 100)}%"><span>${esc(b.label)}</span></div>`).join("")}</div>`).join("") + `<div class="playhead"></div>`;
    }
    drawTimeline();
    const zb = $(".zoom", main);
    if (zb) zb.onclick = (ev) => { const b = ev.target.closest("[data-z]"); if (!b) return; zoom = +b.dataset.z; $$(".zoom button", main).forEach((x) => x.classList.toggle("on", x === b)); drawTimeline(); follow(true); };

    function drawSections() {
      const box = $(".sections", main); if (!box) return;
      const ws = words(S.q);
      const rows = sections.filter((s) => {
        if (!ws.length) return true;
        const effs = placements.filter((p) => p.from < s.to && p.to > s.from).map((p) => (byId[p.effect] || {}).name || "").join(" ");
        return match((s.name + " " + (s.scenes || []).join(" ") + " " + effs).toLowerCase(), ws);
      });
      box.innerHTML = rows.map((s) => {
        const effs = [...new Set(placements.filter((p) => p.from < s.to - 0.01 && p.to > s.from + 0.01).map((p) => p.effect))];
        return `<div class="srow" data-t="${s.from}"><span class="mono t">${fmt(s.from)}</span><span class="sname">${esc(s.name)}${s.orig != null ? `<small class="orig">at ${fmt(s.orig).replace(/\.\d$/, "")} in the full video</small>` : ""}</span><span class="seffs">${effs.map((id) => `<a href="#" class="chip" data-effect="${esc(id)}">${esc((byId[id] || {}).name || id)}</a>`).join("")}</span></div>`;
      }).join("") || `<p class="muted pad">No section matches “${esc(S.q)}”.</p>`;
    }
    drawSections();
    const localq = $(".localq", main);
    function filterList() {
      const ws = words(S.q + " " + localq.value);
      $$(".erow", main).forEach((b) => { const e = byId[b.dataset.effect]; b.hidden = ws.length > 0 && !match(hayOf(e), ws); });
    }
    localq.oninput = filterList; filterList();
    main._onSearch = () => { drawSections(); filterList(); };

    function pickEffect(id, jump) {
      S.effect = id || null;
      $$(".erow", main).forEach((b) => b.classList.toggle("on", b.dataset.effect === id));
      const on = $(".erow.on", main); if (on) { const l = on.parentElement; l.scrollTop = on.offsetTop - l.clientHeight / 3; }
      $$(".tl-lane", main).forEach((l) => l.classList.toggle("on", l.dataset.lane === id));
      $$(".tl-label", main).forEach((l) => l.classList.toggle("on", !!id && l.dataset.effect === id));
      const panel = $(".effectpanel", main);
      const e = byId[id];
      if (!e) { panel.innerHTML = ""; save(); return; }
      const occ = placements.filter((p) => p.effect === id);
      panel.innerHTML = `<div class="epanel"><div class="ephead"><div class="eptitle"><span class="eid">${esc(e.id)}</span><b>${esc(e.name)}</b><span class="pill ${esc(e.status)}">${esc(e.status)}</span>
          <span class="muted small">${occ.length} place${occ.length === 1 ? "" : "s"} in this ${isReel(v) ? "reel" : "video"}</span></div>
          <div class="epnav"><button class="btn ghost" data-prev>← Previous</button><button class="btn ghost" data-next>Next →</button><button class="btn" data-more>How it's made</button><button class="btn ghost icon" data-x title="Close">✕</button></div></div>
        <p>${esc(e.summary || "")}</p>
        <div class="times">${occ.map((p) => `<a href="#" class="time" data-t="${p.from}" title="${esc(p.label || "")}"><b>${fmt(p.from)}</b><small>${esc(p.label || "")}</small></a>`).join("")}</div></div>`;
      panel.onclick = (ev) => {
        const tm = ev.target.closest(".time"); if (tm) { ev.preventDefault(); seek(parseFloat(tm.dataset.t), true); return; }
        const cur = video ? video.currentTime : S.t || 0;
        if (ev.target.closest("[data-next]")) { const n = occ.find((p) => p.from > cur + 0.05) || occ[0]; seek(n.from, true); }
        if (ev.target.closest("[data-prev]")) { const n = [...occ].reverse().find((p) => p.from < cur - 0.3) || occ[occ.length - 1]; seek(n.from, true); }
        if (ev.target.closest("[data-more]")) drawer(e);
        if (ev.target.closest("[data-x]")) pickEffect(null);
      };
      if (jump && occ.length) seek(occ[0].from, true);
      save();
    }
    function seek(t, play) {   // jumps; plays (muted) only when the viewer clicked something
      S.t = t; save();
      if (!video) return;
      video.muted = true;
      const doit = () => { video.currentTime = t; if (play) video.play().catch(() => {}); };
      if (video.readyState >= 1) doit(); else video.addEventListener("loadedmetadata", doit, { once: true });
      follow(true, t);
    }
    function follow(force, at) {
      if (!track) return;
      const t = at != null ? at : video ? video.currentTime : S.t || 0;
      const ph = $(".playhead", main); if (ph) ph.style.left = `${(t / length) * 100}%`;
      const x = (t / length) * track.clientWidth;
      if (force || x < scroller.scrollLeft + 40 || x > scroller.scrollLeft + scroller.clientWidth - 40) scroller.scrollLeft = Math.max(0, x - scroller.clientWidth / 3);
    }
    main.onclick = (ev) => {
      const th = ev.target.closest("[data-theme]"); if (th) { ev.preventDefault(); go({ theme: th.dataset.theme, video: null, effect: null }); return; }
      const er = ev.target.closest(".erow"); if (er) { pickEffect(er.dataset.effect, true); return; }
      const lab = ev.target.closest(".tl-label"); if (lab && lab.dataset.effect) { pickEffect(lab.dataset.effect, true); return; }
      const ch = ev.target.closest(".sections .chip"); if (ch) { ev.preventDefault(); pickEffect(ch.dataset.effect, false); seek(parseFloat(ch.closest(".srow").dataset.t), true); return; }
      const blk = ev.target.closest(".blk"); if (blk) { if (blk.dataset.effect) pickEffect(blk.dataset.effect, false); seek(parseFloat(blk.dataset.t), true); return; }
      const row = ev.target.closest(".srow"); if (row) { seek(parseFloat(row.dataset.t), true); return; }
      const ln = ev.target.closest(".tl-lane, .tl-ruler"); if (ln && track) { const r = track.getBoundingClientRect(); seek(((ev.clientX - r.left) / r.width) * length, true); }
    };
    if (video) {
      let last = -2;
      video.addEventListener("timeupdate", () => {
        const t = video.currentTime;
        nowtime.textContent = fmt(t);
        const s = secAt(t);
        nowsec.textContent = s ? s.name : "";
        follow(false);
        const i = s ? sections.indexOf(s) : -1;
        if (i !== last) { last = i; $$(".srow", main).forEach((r) => r.classList.toggle("now", !!s && parseFloat(r.dataset.t) === s.from)); }
      });
      video.addEventListener("pause", () => { if (main.isConnected && S.video === v.id) { S.t = video.currentTime; save(); } });
    }
    if (S.effect && byId[S.effect]) pickEffect(S.effect, false);
    if (S.t != null) seek(S.t);
    else if (S.effect) { const f = placements.find((p) => p.effect === S.effect); if (f) seek(f.from); }
  }

  // ---------------------------------------------------------------------------------------------- page: theme
  function themeView(main, t) {
    const effs = (t.effects || []).map((x) => byId[x]).filter(Boolean);
    const vids = D.videos.filter((v) => v.theme === t.id);
    const sw = Object.entries(t.colours || {}).map(([k, c]) => `<div class="swatch"><i style="background:${esc(c)}"></i><b>${esc(k)}</b><span class="mono">${esc(c)}</span></div>`).join("");
    main.innerHTML = `
      <div class="pagehead"><p class="eyebrow">Theme</p><h1>${esc(t.name)}</h1><p>${esc(t.summary || "")}</p></div>
      <div class="howgrid">
        ${(t.rules || []).length ? `<section class="panel wide"><h3>How it's done</h3><ol class="steps">${t.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ol></section>` : ""}
        ${sw ? `<section class="panel"><h3>Colours</h3><div class="swatches">${sw}</div></section>` : ""}
        ${(t.fonts || []).length || t.captions ? `<section class="panel"><h3>Type</h3>${(t.fonts || []).map((f) => `<p>${esc(f)}</p>`).join("")}${t.captions ? `<p class="muted">Captions: ${esc(t.captions)}</p>` : ""}</section>` : ""}
        ${(t.sound || []).length ? `<section class="panel"><h3>Sound</h3><ul>${t.sound.map((s) => `<li>${esc(typeof s === "string" ? s : s.kind)}</li>`).join("")}</ul></section>` : ""}
      </div>
      ${vids.length ? `<h3 class="sechead">Videos in this theme</h3><div class="vcards">${vids.map((v) => { const p = posterOf(v); return `<a href="#" class="vcard" data-video="${esc(v.id)}"><span class="thumb ${isReel(v) ? "tall" : ""}">${p ? `<img loading="lazy" alt="" src="${esc(p)}">` : ""}</span><span class="rtext"><b>${esc(v.title)}</b><small>${fmt(v.length || 0)} · ${new Set((v.placements || []).map((x) => x.effect)).size} effects</small></span></a>`; }).join("")}</div>` : ""}
      <h3 class="sechead">Effects in this theme <small>${effs.length}</small></h3><div class="grid"></div>`;
    const ws = words(S.q);
    effs.filter((e) => !ws.length || match(hayOf(e), ws)).forEach((e) => $(".grid", main).appendChild(card(e)));
    main.onclick = (ev) => { const a = ev.target.closest(".vcard"); if (a) { ev.preventDefault(); go({ video: a.dataset.video, theme: null, effect: null, t: null }); } };
    if (S.effect && byId[S.effect] && !$(".drawer")) drawer(byId[S.effect]);
  }

  // ---------------------------------------------------------------------------------------------- render
  function renderMain() {
    const main = $(".main");
    if (S.video && main._video === S.video && main._onSearch) { main._onSearch(); return; }
    $$("video", main).forEach((x) => x.pause());
    const fresh = main.cloneNode(false); main.replaceWith(fresh);
    if (S.video) { fresh._video = S.video; videoView(fresh, vById[S.video]); }
    else if (S.theme) themeView(fresh, tById[S.theme]);
    else allEffects(fresh);
  }
  function render() {
    const d = $(".drawer"); if (d) { d.remove(); $(".scrim")?.remove(); }
    const q = $(".topbar input"); if (q && q.value !== S.q) q.value = S.q;
    rail();
    const main = $(".main"); if (main) main._video = null;
    renderMain();
    window.scrollTo(0, 0);
  }
  function start() {
    readHash();
    frame();
    render();
    window.addEventListener("popstate", () => { readHash(); render(); });
    window.addEventListener("hashchange", () => { if (quiet) return; readHash(); render(); });
  }
  window.VR = { start, commonPage: start, videoPage: start, themePage: start };
})();

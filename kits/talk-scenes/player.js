// The page around the picture: play, scrub, the section list and the "Look" panel.
(() => {
  const { render, E, S, DEFAULTS, resetLock, talk, person } = window.TalkEdit;
  const refv = document.querySelector("#refv");
  if (E.ref) refv.src = E.ref;
  // Videos that follow the footage's clock.
  const followers = [person, refv];
  // Sound that runs with the picture: the speaker's own voice (the footage file is silent, so
  // the voice is its own file and repeats when the footage repeats) and a looping music bed.
  const voice = new Audio(E.voice || "media/voice.m4a"), music = new Audio();
  // The music bed can be switched in the panel; the choice is remembered.
  const pick = document.querySelector("#musicPick"), setMusic = (v) => { music.src = `media/${v}.mp3`; };
  try { const v = localStorage.getItem("talk-edit.music3"); if (v && [...pick.options].some((o) => o.value === v)) pick.value = v; } catch {}
  setMusic(pick.value);
  const beds = [[voice, "#voiceOn"], [music, "#musicOn"]];
  for (const [a] of beds) { a.loop = true; a.preload = "auto"; }
  const bedAt = (a) => (a.duration ? T % a.duration : 0);
  const bedsPlay = () => beds.forEach(([a, box]) => { if ($(box).checked && !$("#refSound").checked) { a.currentTime = bedAt(a); void a.play().catch(() => {}); } else a.pause(); });
  const bedsPause = () => beds.forEach(([a]) => a.pause());
  const $ = (s) => document.querySelector(s);
  const KEY = `talk-edit.look2.${E.name}`;
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* no saved look */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private window */ } };

  let T = 0, playing = false, current = -1;
  const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

  function draw() {
    const si = render(T);
    $("#time").textContent = fmt(T);
    $("#head").style.left = `${(T / E.length) * 100}%`;
    if (si !== current) {
      current = si;
      document.querySelectorAll("#sections button").forEach((b, i) => b.classList.toggle("on", i === si));
      $("#now").textContent = E.sections[si].name;
    }
  }
  // Sound effects (data/sfx-*.js). Cues are handed to the audio clock a moment (0.15 s) before
  // they are due, measured against the footage's own time, so if the picture stalls the sounds
  // wait with it instead of running ahead. Pausing or seeking cancels what is sounding.
  const sfx = { ctx: null, gain: null, buf: new Map(), live: [], cues: [], pos: 0, on: false };
  const sfxStop = () => { sfx.on = false; sfx.live.forEach((n) => { try { n.stop(); } catch { /* already ended */ } }); sfx.live = []; };
  async function sfxLoad() {
    if (sfx.ctx) return;
    sfx.ctx = new AudioContext();
    sfx.gain = sfx.ctx.createGain();
    sfx.gain.connect(sfx.ctx.destination);
    await Promise.all([...new Set((window.SFX || []).map((c) => c[1]))].map(async (name) => {
      const data = await (await fetch(`media/sfx/${name}.mp3`)).arrayBuffer();
      sfx.buf.set(name, await sfx.ctx.decodeAudioData(data));
    }));
    // When each cue's file has to start: a slowed or sped sound keeps its loudest point on the
    // event by starting lead/rate early; `start` cues begin exactly on their time (a spin).
    sfx.cues = (window.SFX || []).filter((c) => sfx.buf.has(c[1])).map(([at, name, vol, o = {}]) => {
      const rate = o.rate || 1, buf = sfx.buf.get(name);
      return { name, vol, o, rate, buf, start: o.start ? at : at - ((window.SFX_LEAD || {})[name] || 0) / rate, length: o.dur || buf.duration / rate };
    }).sort((x, y) => x.start - y.start);
  }
  /** Play one cue `wait` seconds from now, `skip` seconds into itself. */
  function sfxPlay(c, wait, skip = 0) {
    const src = sfx.ctx.createBufferSource(), g = sfx.ctx.createGain(), when = sfx.ctx.currentTime + Math.max(0, wait);
    src.buffer = c.buf;
    src.playbackRate.value = c.rate;
    g.gain.value = c.vol;
    src.connect(g).connect(sfx.gain);
    if (c.o.dur) {
      // Only a slice of a longer sound (typing), faded out at its end.
      g.gain.setValueAtTime(c.vol, when + Math.max(0, c.o.dur - skip - 0.08));
      g.gain.linearRampToValueAtTime(0, when + c.o.dur - skip);
      src.start(when, (c.o.off || 0) + skip * c.rate, (c.o.dur - skip) * c.rate + 0.05);
    } else src.start(when, skip * c.rate);
    sfx.live.push(src);
    if (sfx.live.length > 60) sfx.live.splice(0, 30);
  }
  async function sfxStart() {
    sfxStop();
    if (!$("#sfxOn").checked) return;
    await sfxLoad();
    await sfx.ctx.resume();
    if (!playing) return;
    sfx.gain.gain.value = $("#sfxVol").value / 100;
    const from = talk.currentTime;
    // Sounds already under way at this point of the video carry on from partway in.
    for (const c of sfx.cues) if (c.start < from && from - c.start < c.length - 0.03) sfxPlay(c, 0, from - c.start);
    sfx.pos = from;
    sfx.on = true;
  }
  /** Called every frame while playing: hand over the cues due in the next 0.15 s of video. */
  function sfxFeed(now) {
    if (!sfx.on) return;
    const until = now + 0.15;
    for (const c of sfx.cues) if (c.start >= sfx.pos && c.start < until) sfxPlay(c, c.start - now);
    sfx.pos = Math.max(sfx.pos, until);
  }

  function seek(t) {
    T = Math.min(E.length - 0.001, Math.max(0, t));
    talk.currentTime = T;
    followers.forEach((v) => (v.currentTime = T));
    draw();
  }
  function pause() {
    playing = false;
    sfxStop();
    talk.pause();
    followers.forEach((v) => { v.pause(); v.currentTime = talk.currentTime; });
    bedsPause();
    $("#play").textContent = "Play";
  }
  function play() {
    if (T >= E.length - 0.1) seek(0);
    playing = true;
    void talk.play();
    followers.forEach((v) => void v.play());
    bedsPlay();
    void sfxStart();
    $("#play").textContent = "Pause";
  }
  // The footage is the clock. The cut-out is a second video, so it is nudged to stay on the same frame.
  function tick() {
    if (playing) {
      T = talk.currentTime;
      sfxFeed(T);
      if (T >= E.length - 0.02 || talk.ended) pause();
      // Keep the voice on the picture (it matters for lips); music only needs to keep going.
      if (!voice.paused && voice.duration) { const d = voice.currentTime - bedAt(voice); if (Math.abs(d) > 0.12 && Math.abs(d) < voice.duration - 0.5) voice.currentTime = bedAt(voice); }
      for (const v of followers) {
        const drift = v.currentTime - T;
        if (Math.abs(drift) > 0.1) v.currentTime = T;
        else v.playbackRate = 1 - Math.max(-0.15, Math.min(0.15, drift * 3));
      }
      draw();
    }
    requestAnimationFrame(tick);
  }

  // Timeline: one block per section.
  $("#blocks").innerHTML = E.sections.map((s) => `<i class="${s.layout === "full" ? "full" : s.todo ? "plate" : "built"}" style="left:${(s.from / E.length) * 100}%;width:${((s.to - s.from) / E.length) * 100}%" title="${s.name}"></i>`).join("");
  const tl = $("#tl");
  const at = (e) => { const r = tl.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * E.length; };
  tl.addEventListener("pointerdown", (e) => {
    pause();
    tl.setPointerCapture(e.pointerId);
    seek(at(e));
    const move = (m) => seek(at(m));
    tl.addEventListener("pointermove", move);
    tl.addEventListener("pointerup", () => tl.removeEventListener("pointermove", move), { once: true });
  });

  $("#sections").innerHTML = E.sections.map((s, i) => `<button data-i="${i}"><i class="dot ${s.layout === "full" ? "full" : s.todo ? "plate" : "built"}"></i><b>${s.name}</b><em>${fmt(s.from)}</em></button>`).join("");
  $("#sections").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) { pause(); seek(E.sections[+b.dataset.i].from + 0.001); }
  });

  // The look. Each row changes one value of EDIT.style and redraws.
  const rows = [
    ["Speaker card"],
    ["cardW", "Width", 600, 1080, 2], ["cardTop", "Top edge", 1100, 1700, 2], ["cardRadius", "Corner radius", 0, 120, 1], ["cardZoom", "Zoom inside card", 1, 2, 0.01],
    ["pop", "Head rises above the card", "toggle"], ["popHeight", "How far it rises", 0, 220, 1],
    ["Full face"],
    ["fullZoom", "Zoom", 1, 1.8, 0.01], ["fullFaceY", "Face height (when zoomed)", 0.15, 0.6, 0.005], ["follow", "Framing", "choice", [["locked", "Steady per section"], ["follow", "Follow the face"]]],
    ["Caption"],
    ["capY", "Position", 900, 1700, 1], ["capSize", "Size", 36, 110, 1],
    ["Colour"],
    ["accent", "Highlight", "color"], ["line", "Lines and rims", "color"],
  ];
  const box = $("#controls");
  function build() {
    box.innerHTML = "";
    for (const [key, label, a, b, step] of rows) {
      if (label == null) { box.insertAdjacentHTML("beforeend", `<h3>${key}</h3>`); continue; }
      const row = document.createElement("label");
      const set = (v) => { S[key] = v; resetLock(); save(); draw(); };
      if (a === "toggle") {
        row.className = "row tog";
        row.innerHTML = `<span>${label}</span><input type="checkbox" ${S[key] ? "checked" : ""}>`;
        row.lastChild.addEventListener("change", (e) => set(e.target.checked));
      } else if (a === "color") {
        row.className = "row tog";
        row.innerHTML = `<span>${label}</span><input type="color" value="${S[key]}">`;
        row.lastChild.addEventListener("input", (e) => set(e.target.value));
      } else if (a === "choice") {
        row.className = "row tog";
        row.innerHTML = `<span>${label}</span><select>${b.map(([v, n]) => `<option value="${v}" ${S[key] === v ? "selected" : ""}>${n}</option>`).join("")}</select>`;
        row.lastChild.addEventListener("change", (e) => set(e.target.value));
      } else {
        row.className = "row";
        row.innerHTML = `<span>${label}</span><output>${S[key]}</output><input type="range" min="${a}" max="${b}" step="${step}" value="${S[key]}">`;
        row.lastChild.addEventListener("input", (e) => { row.children[1].textContent = e.target.value; set(+e.target.value); });
      }
      box.append(row);
    }
  }
  build();
  $("#reset").addEventListener("click", () => { Object.assign(S, DEFAULTS); resetLock(); save(); build(); draw(); });

  $("#sfxOn").addEventListener("change", () => (playing ? void sfxStart() : sfxStop()));
  $("#sfxVol").addEventListener("input", (e) => { $("#sfxVolOut").textContent = e.target.value; if (sfx.gain) sfx.gain.gain.value = e.target.value / 100; });
  $("#refSound").addEventListener("change", (e) => { refv.muted = !e.target.checked; if (playing) bedsPlay(); });
  $("#voiceOn").addEventListener("change", () => playing && bedsPlay());
  $("#musicOn").addEventListener("change", () => playing && bedsPlay());
  pick.addEventListener("change", () => { setMusic(pick.value); try { localStorage.setItem("talk-edit.music3", pick.value); } catch {} if (playing) bedsPlay(); });
  music.volume = 0.1;
  $("#musicVol").addEventListener("input", (e) => { $("#musicVolOut").textContent = e.target.value; music.volume = e.target.value / 100; });
  $("#play").addEventListener("click", () => (playing ? pause() : play()));
  addEventListener("keydown", (e) => {
    if (e.target.matches("input, select")) return;
    if (e.code === "Space") { e.preventDefault(); playing ? pause() : play(); }
    if (e.code === "ArrowRight") { pause(); seek(T + 1 / E.fps); }
    if (e.code === "ArrowLeft") { pause(); seek(T - 1 / E.fps); }
  });
  talk.addEventListener("seeked", () => !playing && draw());

  // Fit the 1080 x 1920 frame (and the reference beside it) to the space there is.
  const fit = () => {
    if (document.body.classList.contains("shot")) return;
    const r = $(".view").getBoundingClientRect(), two = $("#showRef").checked;
    $("#refBox").style.display = two ? "" : "none";
    const [W, H] = E.size || [1080, 1920];
    const k = Math.min((r.height - 110) / H, ((r.width - 48) / (two ? 2 : 1) - 8) / W);
    $("#fit").style.cssText = `width:${W * k}px;height:${H * k}px`;
    refv.style.cssText = `width:${W * k}px;height:${H * k}px`;
    $("#stage").style.transform = `scale(${k})`;
  };
  $("#showRef").addEventListener("change", fit);
  document.querySelectorAll(".tabs a").forEach((a) => a.classList.toggle("on", a.dataset.e === E.name));
  addEventListener("resize", fit);
  fit();
  window.TalkEdit.seek = seek;
  // ?shot=<seconds> shows only the frame at full size at that time, for a headless screenshot
  // (tools/shot.sh), to compare against the reference frame.
  const shot = new URLSearchParams(location.search).get("shot");
  if (shot != null) {
    document.body.classList.add("shot");
    $("#stage").style.transform = "none";
    $("#fit").style.cssText = `width:${(E.size || [1080])[0]}px;height:${(E.size || [0, 1920])[1]}px`;
    Promise.all([talk, person].map((v) => new Promise((r) => (v.readyState >= 2 ? r() : v.addEventListener("loadeddata", r, { once: true }))))).then(() => {
      seek(+shot);
      setTimeout(() => (document.title = "ready"), 900);
    });
    return;
  }
  draw();
  tick();
})();

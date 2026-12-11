/* Riproduzione: file importato, MP3 incluso, stream Audius e YouTube.
 * L'iframe YouTube resta fuori dallo schermo: il video non si vede mai e sul
 * giradischi gira la copertina del brano. */
import { A, B, CONFIG } from "./config.js";
import { $, fmt, safeUrl } from "./utils.js";
import { icon } from "./icons.js";
import { state, savePref } from "./state.js";
import { DB, artistaDi, branoById, genereNome, hasAudio, setDurata, audiusStreamUrl } from "./data.js";
import { hasLocalAudio, getLocalAudioUrl } from "./local-audio.js";
import { saveResume, loadResume } from "./store.js";
import { coverStyle } from "./components.js";
import { coverOfTrack } from "./covers.js";

const audio = $("#audio");
const bar = $("#bar"), full = $("#full"), dock = $("#ytDock");
const Q = {
  lastSave: 0, orig: [], list: [], index: -1,
  source: "none",               // audio | youtube | blocked | none
  provider: "file",             // local | file | audius | youtube
  intent: false,                // l'utente vuole che la musica continui
  pendingRestore: null,         // secondo da cui ripartire al primo play
  tried: {},                    // sorgenti già tentate per il brano corrente
  req: 0
};
const emit = () => document.dispatchEvent(new CustomEvent("player:change"));
const playerError = (msg) => document.dispatchEvent(new CustomEvent("player:error", { detail: msg }));

/* ---------- YouTube IFrame API (solo audio) ---------- */
let yt = null, ytReadyPromise = null, ytCurrent = null, ytApiPromise = null;
let volume = 0.8, ytClock = null;

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    let done = false;
    const prev = window.onYouTubeIframeAPIReady;
    const finish = (fn, arg) => {
      if (done) return; done = true;
      window.onYouTubeIframeAPIReady = prev;
      fn(arg);
    };
    window.onYouTubeIframeAPIReady = () => { prev?.(); finish(resolve); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { ytApiPromise = null; finish(reject, new Error("YouTube non raggiungibile")); };
    document.head.appendChild(s);
    setTimeout(() => { if (!window.YT?.Player) { ytApiPromise = null; finish(reject, new Error("YouTube non risponde")); } }, 12000);
  });
  return ytApiPromise;
}

function createYouTubePlayer(videoId) {
  return new Promise((resolve, reject) => {
    ytReadyPromise = new Promise((ok, ko) => {
      const timeout = setTimeout(() => { ytApiPromise = null; ko(new Error("Il player YouTube non si è avviato")); }, 12000);
      yt = new YT.Player("ytPlayer", {
        width: "100%", height: "100%",
        videoId,
        playerVars: {
          autoplay: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1,
          iv_load_policy: 3, enablejsapi: 1, origin: /^https?:/.test(location.origin) ? location.origin : undefined
        },
        events: {
          onReady: () => {
            clearTimeout(timeout);
            try { yt.setVolume(Math.round(volume * 100)); } catch { /* non pronto */ }
            try {
              const frame = yt.getIframe();
              frame.tabIndex = -1;                       // il player è nascosto: niente focus da tastiera
              frame.setAttribute("aria-hidden", "true");
              frame.setAttribute("allow", "autoplay; encrypted-media");
            } catch { /* iframe non disponibile */ }
            ok();
            resolve();
          },
          onStateChange: onYouTubeState,
          onError: (e) => onYouTubeError(e)
        }
      });
    });
    ytReadyPromise.catch(reject);
  });
}

async function ensureYouTube(videoId, { autoplay = true, startAt = 0 } = {}) {
  await loadYouTubeApi();
  if (!yt) await createYouTubePlayer(videoId);
  await ytReadyPromise;
  const cambia = ytCurrent !== videoId;
  if (cambia) {
    ytCurrent = videoId;
    yt.loadVideoById({ videoId, startSeconds: Math.max(0, Number(startAt) || 0) });
  } else if (startAt > 0) {
    yt.seekTo(startAt, true);
  }
  try { yt.setVolume(Math.round(volume * 100)); } catch { /* ignora */ }
  if (autoplay) yt.playVideo();
  else { yt.pauseVideo(); setPlaying(false); }
  return yt;
}

function onYouTubeState(e) {
  if (Q.source !== "youtube") return;
  const S = window.YT?.PlayerState || {};
  if (e.data === S.PLAYING) { Q.intent = true; setPlaying(true); startClock(); }
  else if (e.data === S.PAUSED) { setPlaying(false); stopClock(); saveNow(); }
  else if (e.data === S.ENDED) { stopClock(); ended(); }
  else if (e.data === S.BUFFERING) paintProgress();
}

function onYouTubeError(e) {
  if (Q.source !== "youtube") return;
  // Un errore del video precedente non deve fermare quello appena caricato.
  try {
    const attuale = state.current?.[B.youtube];
    const caricato = yt?.getVideoData?.()?.video_id;
    if (attuale && caricato && caricato !== attuale) return;
  } catch { /* player non pronto */ }
  const codici = { 2: "link non valido", 5: "video non riproducibile", 100: "video non trovato", 101: "video non incorporabile", 150: "video non incorporabile" };
  const motivo = codici[e.data] || "errore " + e.data;
  const b = state.current;
  Q.tried.youtube = true;
  Q.source = "none";
  stopClock();
  playerError("Questo brano non può essere riprodotto nell'app (" + motivo + ").");
  avvia(b, { autoplay: true });
}

function avviaVideo(b, { autoplay = true, startAt = 0, req = ++Q.req } = {}) {
  Q.tried.youtube = true;
  Q.source = "youtube"; Q.provider = "youtube";
  try { audio.pause(); audio.removeAttribute("src"); } catch { /* non pronto */ }
  if (dock) dock.hidden = false;
  paintTrack();
  ensureYouTube(b[B.youtube], { autoplay, startAt }).then(() => {
    if (req !== Q.req) return;
    paintTrack();
    if (!autoplay) { setPlaying(false); paintProgress(); }
  }).catch((err) => {
    if (req !== Q.req) return;
    Q.source = "none";
    Q.tried.youtube = true;
    playerError("YouTube non disponibile: " + (err?.message || err) + ".");
    avvia(b, { autoplay: true });
  });
}

function startClock() {
  stopClock();
  ytClock = setInterval(() => { if (Q.source === "youtube" && state.playing) paintProgress(); }, 500);
}
function stopClock() { clearInterval(ytClock); ytClock = null; }

/** Sceglie la prima sorgente disponibile: locale, MP3, Audius, YouTube. */
async function scegliSorgente(b) {
  if (!Q.tried.local && hasLocalAudio(b[B.id])) {
    const url = await getLocalAudioUrl(b[B.id]);
    if (url) return { provider: "local", src: url };
    Q.tried.local = true;
  }
  if (!Q.tried.file) {
    const file = safeUrl(b[B.file]);
    if (file) return { provider: "file", src: file };
    Q.tried.file = true;
  }
  if (!Q.tried.audius && b[B.audius]) {
    return { provider: "audius", src: audiusStreamUrl(b[B.audius]) };
  }
  if (!Q.tried.youtube && b[B.youtube]) {
    return { provider: "youtube", src: String(b[B.youtube]) };
  }
  return { provider: "none", src: "" };
}

/** Carica la sorgente scelta e, se serve, passa alla successiva. */
async function avvia(b, { autoplay = true, startAt = 0 } = {}) {
  const req = ++Q.req;
  const { provider, src } = await scegliSorgente(b);
  if (req !== Q.req) return;
  if (!src) {
    Q.source = "blocked"; Q.provider = "none";
    stopClock();
    try { audio.pause(); audio.removeAttribute("src"); } catch { /* non pronto */ }
    try { if (yt) yt.pauseVideo(); } catch { /* player non pronto */ }
    if (dock) dock.hidden = true;
    setPlaying(false); paintTrack();
    return;
  }
  if (provider === "youtube") { avviaVideo(b, { autoplay, startAt, req }); return; }

  Q.source = "audio"; Q.provider = provider;
  try { yt?.pauseVideo(); } catch { /* player non pronto */ }
  if (dock) dock.hidden = true;
  audio.src = src;
  const parti = () => {
    if (startAt > 0) {
      try { audio.currentTime = Math.max(0, Math.min(startAt, (audio.duration || startAt) - 0.25)); } catch { /* metadati non pronti */ }
    }
  };
  if (audio.readyState >= 1) parti();
  else audio.addEventListener("loadedmetadata", parti, { once: true });
  paintTrack();
  if (!autoplay) { setPlaying(false); return; }
  try {
    await audio.play();
    if (req === Q.req) setPlaying(true);
  } catch (err) {
    if (req !== Q.req) return;
    if (err?.name === "NotAllowedError") { Q.intent = false; setPlaying(false); return; }
    erroreAudio(b, provider);
  }
}

/** Prova la sorgente successiva senza simulare la riproduzione. */
function erroreAudio(b, provider) {
  if (!b) return;
  Q.tried[provider] = true;
  playerError(provider === "file"
    ? "Il file MP3 non è disponibile: provo un'altra sorgente."
    : provider === "local"
      ? "Il file importato non è leggibile: provo un'altra sorgente."
      : "Lo stream non è disponibile: provo un'altra sorgente.");
  avvia(b, { autoplay: true });
}

/* ---------- coda ---------- */
const shuffled = (l, cur) => {
  const r = l.filter(x => x !== cur);
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return cur ? [cur, ...r] : r;
};

/** true se il brano passato è quello attualmente selezionato */
export const isCurrent = (b) => !!state.current && !!b && String(state.current[B.id]) === String(b[B.id]);

/** Avvia una coda: i brani senza alcuna sorgente vengono saltati. */
export function playList(list, i) {
  const cur = list[i];
  const l = list.filter(b => hasAudio(b));
  if (!l.length) return false;
  const c = l.includes(cur) ? cur : l[0];
  Q.orig = l.slice(); Q.list = state.shuffle ? shuffled(l, c) : l.slice(); Q.index = Q.list.indexOf(c);
  start(); return true;
}
/** Attiva/disattiva la riproduzione casuale e riordina la coda corrente. */
export function setShuffle(on) {
  const v = !!on;
  if (state.shuffle === v) { paintModes(); return; }
  state.shuffle = v;
  savePref("shuffle", v);
  if (Q.list.length) {
    const cur = Q.list[Q.index];
    Q.list = v ? shuffled(Q.orig, cur) : Q.orig.slice();
    Q.index = Q.list.indexOf(cur);
  }
  paintModes(); emit();
}
export function toggleShuffle() { setShuffle(!state.shuffle); }
export function toggleRepeat() { state.repeat = state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off"; emit(); }

async function start({ autoplay = true, startAt = 0 } = {}) {
  const b = Q.list[Q.index]; if (!b) return;
  Q.intent = autoplay;
  if (state.current && (Q.source === "audio" || Q.source === "youtube")) saveNow();
  Q.pendingRestore = null; Q.tried = {};
  state.current = b; Q.source = "none"; Q.req++;
  stopClock();
  try { audio.pause(); audio.removeAttribute("src"); } catch { /* non pronto */ }
  try { if (yt) yt.pauseVideo(); } catch { /* player non pronto */ }
  if (dock) dock.hidden = true;
  setPlaying(false);
  paintTrack(); emit();
  await avvia(b, { autoplay, startAt });
}

export function toggle() {
  if (!state.current) return;
  if (Q.source === "blocked") { start(); return; }
  if (Q.pendingRestore != null) {
    const t = Q.pendingRestore; Q.pendingRestore = null;
    start({ autoplay: true, startAt: t }); return;
  }
  if (Q.source === "audio") {
    if (audio.paused) {
      Q.intent = true;
      audio.play().then(() => setPlaying(true)).catch((err) => {
        if (err?.name === "NotAllowedError") { Q.intent = false; setPlaying(false); }
        else erroreAudio(state.current, Q.provider);
      });
    } else {
      Q.intent = false; audio.pause(); setPlaying(false);
    }
    return;
  }
  if (Q.source === "youtube") {
    if (state.playing) {
      Q.intent = false;
      try { yt.pauseVideo(); } catch { /* player non pronto */ }
      stopClock(); setPlaying(false);
    } else {
      Q.intent = true;
      try { yt.playVideo(); } catch { /* player non pronto */ }
      startClock();
    }
    return;
  }
  if (state.current) start();
}

const ammesso = (b) => !!b && hasAudio(b);
export function next() {
  if (!Q.list.length) return;
  for (let k = 1; k <= Q.list.length; k++) {
    const i = (Q.index + k) % Q.list.length;
    if (ammesso(Q.list[i])) { Q.index = i; start(); return; }
  }
}
export function prev() {
  if (time() > 3) return seek(0);
  if (!Q.list.length) return;
  for (let k = 1; k <= Q.list.length; k++) {
    const i = (Q.index - k + Q.list.length) % Q.list.length;
    if (ammesso(Q.list[i])) { Q.index = i; start(); return; }
  }
}
function ended() {
  if (state.repeat === "one") {
    seek(0);
    if (Q.source === "youtube") { try { yt.playVideo(); } catch { /* player non pronto */ } }
    else audio.play().catch(() => {});
    return;
  }
  if (Q.index < Q.list.length - 1 || state.repeat === "all") next();
  else {
    Q.intent = false; setPlaying(false);
    if (Q.source === "audio") { try { audio.currentTime = 0; } catch { /* ignora */ } }
    paintProgress();
  }
}
function seek(t) {
  if (Q.pendingRestore != null) { Q.pendingRestore = Math.max(0, t); paintProgress(); return; }
  if (Q.source === "youtube") { try { yt.seekTo(Math.max(0, t), true); } catch { /* player non pronto */ } }
  else if (Q.source === "audio") audio.currentTime = Math.max(0, t);
  paintProgress();
}
function setPlaying(v) {
  state.playing = v; paintState(); emit();
  if (navigator.mediaSession) navigator.mediaSession.playbackState = v ? "playing" : "paused";
}

/* ---------- aspetto ---------- */
const setRange = (el, p) => { if (!el) return; el.value = Math.round(p * 1000); el.style.setProperty("--p", (p * 100) + "%"); };
const time = () => {
  if (Q.pendingRestore != null) return Q.pendingRestore;
  if (Q.source === "youtube") { try { return yt.getCurrentTime() || 0; } catch { return 0; } }
  if (Q.source === "audio") return audio.currentTime || 0;
  return 0;
};
const dur = () => {
  if (Q.source === "youtube") {
    try { const d = yt.getDuration(); if (isFinite(d) && d > 0) return d; } catch { /* player non pronto */ }
  }
  if (Q.source === "audio" && isFinite(audio.duration) && audio.duration > 0) return audio.duration;
  return Number(state.current?.[B.durata]) || CONFIG.durataPredefinita;
};
function paintProgress() {
  if (!state.current) return;
  const d = dur() || 1, t = time(), p = Math.min(1, t / d);
  if (Q.source === "youtube" && state.current && d > 2) {
    if (Math.abs(Number(state.current[B.durata]) - d) > 1) setDurata(state.current[B.id], d);
  }
  setRange($("#barSeek"), p); setRange($("#fullSeek"), p);
  $("#barCur").textContent = fmt(t); $("#barDur").textContent = fmt(d);
  $("#fullCur").textContent = fmt(t); $("#fullLeft").textContent = "-" + fmt(Math.max(0, d - t));
  if ("mediaSession" in navigator && navigator.mediaSession.setPositionState && Number.isFinite(d) && d > 0) {
    try {
      navigator.mediaSession.setPositionState({ duration: d, playbackRate: 1, position: Math.min(Math.max(0, t), d) });
    } catch { /* posizione non supportata */ }
  }
}
function paintState() {
  const ic = state.playing ? icon("pause") : icon("play");
  $("#barPlay").innerHTML = ic; $("#fullPlay").innerHTML = ic;
  full.classList.toggle("is-on", state.playing);
  $("#barPlay").setAttribute("aria-label", state.playing ? "Pausa" : "Riproduci");
  $("#fullPlay").setAttribute("aria-label", state.playing ? "Pausa" : "Riproduci");
}
/** Aggiorna la scelta Normale / Casuale nella schermata brano. */
function paintModes() {
  const normal = $("#fullModeNormal"), casuale = $("#fullModeShuffle");
  if (!normal || !casuale) return;
  normal.classList.toggle("on", !state.shuffle);
  casuale.classList.toggle("on", state.shuffle);
  normal.setAttribute("aria-pressed", String(!state.shuffle));
  casuale.setAttribute("aria-pressed", String(state.shuffle));
}
export function paintTrack() {
  const b = state.current; if (!b) return;
  const a = artistaDi(b), st = coverStyle(b, "brano");
  bar.hidden = false;
  $("#barCover").setAttribute("style", st); $("#fullLabel").setAttribute("style", st);
  $("#barCover").textContent = "";
  const bf = $("#barFav"); bf.hidden = false; bf.dataset.id = b[B.id];
  const ff = $("#fullFav");
  if (ff) { ff.hidden = false; ff.dataset.id = b[B.id]; }
  $("#barTitle").textContent = b[B.titolo]; $("#barArtist").textContent = a ? a[A.nome] : "";
  $("#fullTitle").textContent = b[B.titolo];
  const fa = $("#fullArtist"); fa.textContent = a ? a[A.nome] : "Artista sconosciuto"; fa.href = a ? "#/artista/" + encodeURIComponent(a[A.id]) : "#/";
  const meta = [b[B.genere] ? genereNome(b[B.genere]) : "", b[B.anno] || ""].filter(Boolean).join(" · ");
  const bloccato = Q.source === "blocked";
  $("#fullFrom").textContent = bloccato ? "Brano non disponibile" : meta || "Ora in riproduzione";
  const importa = $("#fullImport"), nota = $("#missingNote");
  if (importa) importa.hidden = !bloccato;
  if (nota) nota.hidden = !bloccato;
  full.classList.toggle("is-blocked", bloccato);
  if (dock) dock.hidden = Q.source !== "youtube";
  paintState(); paintProgress();
  if ("mediaSession" in navigator) {
    const art = coverOfTrack(b);
    let artwork = [];
    if (art) {
      try { artwork = [{ src: new URL(art, location.href).href }]; } catch { /* URL non valido */ }
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: b[B.titolo], artist: a ? a[A.nome] : "", album: "JusTunes", artwork
      });
    } catch { /* metadati non supportati */ }
  }
}

/* ---------- ripresa ---------- */
function saveNow() {
  if (!state.current || Q.pendingRestore != null) return;
  if (Q.source === "audio") saveResume(state.current[B.id], audio.ended ? 0 : audio.currentTime || 0);
  else if (Q.source === "youtube") saveResume(state.current[B.id], time());
}
/** Ripristina l'ultimo brano in pausa; parte al primo tocco su play. */
export function restoreLast() {
  const r = loadResume(), b = r && branoById(r.id); if (!b || !hasAudio(b)) return;
  Q.orig = DB.brani.filter(hasAudio);
  Q.list = Q.orig.slice(); Q.index = Q.list.indexOf(b);
  if (Q.index < 0) return;
  Q.source = "none"; Q.pendingRestore = Math.max(0, Number(r.t) || 0);
  Q.provider = "none"; Q.intent = false;
  state.current = b; paintTrack(); setPlaying(false);
}

/** Mostra un brano senza alcuna sorgente: la barra invita a importare un file. */
export function showUnavailable(b, list = []) {
  if (!b) return;
  const coda = (Array.isArray(list) && list.length ? list : [b])
    .filter(x => hasAudio(x) || String(x[B.id]) === String(b[B.id]));
  const idx = coda.findIndex(x => String(x[B.id]) === String(b[B.id]));
  Q.orig = coda.slice(); Q.list = coda.slice(); Q.index = idx >= 0 ? idx : 0;
  Q.source = "blocked"; Q.provider = "none"; Q.intent = false; Q.pendingRestore = null; Q.tried = {};
  Q.req++;
  stopClock();
  try { audio.pause(); audio.removeAttribute("src"); } catch { /* non pronto */ }
  try { if (yt) yt.pauseVideo(); } catch { /* player non pronto */ }
  state.current = b;
  setPlaying(false);
  paintTrack(); emit();
}

/** Se il sistema ha messo in pausa l'audio passando in background, prova a riprenderlo. */
function riprendiSeNecessario() {
  if (!Q.intent) return;
  if (Q.source === "audio" && audio.paused) audio.play().catch(() => {});
  if (Q.source === "youtube") {
    try {
      const S = window.YT?.PlayerState || {};
      if (yt && yt.getPlayerState?.() !== S.PLAYING) { yt.playVideo(); startClock(); }
    } catch { /* player non pronto */ }
  }
}

export function openFull() {
  if (!state.current) return;
  full.hidden = false; full.classList.remove("closing");
  document.body.classList.add("full-open");
  $("#fullClose").focus();
}
export function closeFull() { full.hidden = true; document.body.classList.remove("full-open"); }

export function initPlayer() {
  // iOS/Safari: dichiara l'audio come riproduzione musicale, così continua
  // anche con lo schermo bloccato e con l'interruttore del silenzioso.
  if ("audioSession" in navigator) {
    try { navigator.audioSession.type = "playback"; } catch { /* API non disponibile */ }
  }
  $("#barPrev").innerHTML = icon("prev"); $("#barNext").innerHTML = icon("next");
  $("#fullPrev").innerHTML = icon("prev"); $("#fullNext").innerHTML = icon("next");
  $("#barPlay").innerHTML = icon("play"); $("#fullPlay").innerHTML = icon("play");
  $("#fullClose").innerHTML = icon("down"); $("#volIcon").innerHTML = icon("vol");
  $("#fullFav").innerHTML = icon("heart");
  $("#fullModeNormalIco").innerHTML = icon("straight");
  $("#fullModeShuffleIco").innerHTML = icon("shuffleArrows");
  paintModes();
  for (const btn of document.querySelectorAll("[data-playmode]")) {
    btn.addEventListener("click", () => setShuffle(btn.dataset.playmode === "shuffle"));
  }
  document.addEventListener("player:change", paintModes);
  document.addEventListener("localaudio:change", (e) => {
    if (!state.current) return;
    const ids = (e.detail?.ids || []).map(String);
    const cur = String(state.current[B.id]);
    if (ids.includes(cur)) {
      // Il file del brano corrente è appena stato importato o sostituito:
      // ricarica la sorgente (il file locale ha la priorità su MP3/Audius/YouTube).
      const bloccato = Q.source === "blocked";
      start({ autoplay: bloccato || state.playing });
    } else {
      paintTrack();
    }
  });

  if ("mediaSession" in navigator) {
    const ms = navigator.mediaSession;
    const handler = (act, fn) => { try { ms.setActionHandler(act, fn); } catch { /* azione non supportata */ } };
    handler("play", () => { if (!state.playing) toggle(); });
    handler("pause", () => { if (state.playing) toggle(); });
    handler("nexttrack", next);
    handler("previoustrack", prev);
    handler("seekbackward", (d) => seek(time() - (Number(d?.seekOffset) || 10)));
    handler("seekforward", (d) => seek(time() + (Number(d?.seekOffset) || 10)));
    handler("seekto", (d) => { if (Number.isFinite(d?.seekTime)) seek(d.seekTime); });
    handler("stop", () => {
      try { audio.pause(); } catch { /* non pronto */ }
      try { yt?.pauseVideo(); } catch { /* player non pronto */ }
      setPlaying(false);
    });
  }

  for (const id of ["barPlay", "fullPlay"]) $("#" + id).addEventListener("click", toggle);
  for (const id of ["barNext", "fullNext"]) $("#" + id).addEventListener("click", next);
  for (const id of ["barPrev", "fullPrev"]) $("#" + id).addEventListener("click", prev);
  $("#barOpen").addEventListener("click", openFull);
  $("#fullClose").addEventListener("click", closeFull);
  $("#fullArtist").addEventListener("click", closeFull);
  $("#fullImport")?.addEventListener("click", () => {
    if (state.current) document.dispatchEvent(new CustomEvent("player:need-file", { detail: String(state.current[B.id]) }));
  });
  for (const id of ["barSeek", "fullSeek"]) $("#" + id).addEventListener("input", (e) => seek(Number(e.target.value) / 1000 * (dur() || 0)));
  $("#vol").addEventListener("input", (e) => {
    volume = Number(e.target.value);
    audio.volume = volume;
    try { yt?.setVolume(Math.round(volume * 100)); } catch { /* player non pronto */ }
    e.target.style.setProperty("--p", volume * 100 + "%");
  });
  audio.volume = volume; $("#vol").style.setProperty("--p", volume * 100 + "%");

  audio.addEventListener("timeupdate", () => {
    if (Q.source !== "audio") return;
    paintProgress();
    if (Date.now() - Q.lastSave > 2000) { Q.lastSave = Date.now(); saveNow(); }
  });
  audio.addEventListener("loadedmetadata", () => {
    if (Q.source !== "audio") return;
    if (state.current && isFinite(audio.duration) && audio.duration > 0) setDurata(state.current[B.id], audio.duration);
    paintProgress();
  });
  audio.addEventListener("pause", saveNow);
  window.addEventListener("pagehide", saveNow);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      saveNow();
      // A schermo spento il browser può sospendere l'audio:
      // se l'utente stava ascoltando, prova a riprendere senza interrompere la coda.
      riprendiSeNecessario();
    } else {
      riprendiSeNecessario();
      paintProgress();
    }
  });
  audio.addEventListener("ended", ended);
  audio.addEventListener("play", () => { if (Q.source === "audio") setPlaying(true); });
  audio.addEventListener("pause", () => { if (Q.source === "audio" && !audio.ended) setPlaying(false); });
  audio.addEventListener("error", () => {
    if (Q.source !== "audio") return;
    erroreAudio(state.current, Q.provider);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeFull();
    if (e.code === "Space" && state.current && !/INPUT|TEXTAREA|BUTTON|A/.test(document.activeElement.tagName)) { e.preventDefault(); toggle(); }
  });
}

/* Riproduzione: file audio locale, poi Audius, poi YouTube in solo audio.
 * Il player YouTube vive nascosto in #ytPlayer: il video non si vede mai,
 * nella schermata brano gira il vinile con la copertina. */
import { A, B, CONFIG } from "./config.js";
import { $, fmt } from "./utils.js";
import { icon } from "./icons.js";
import { state, savePref } from "./state.js";
import { DB, artistaDi, branoById, hasAudio, hasVideo, isAdFree, setDurata, youtubeUrl, audioSrc, audiusStreamUrl, sourceType } from "./data.js";
import { saveResume, loadResume } from "./store.js";
import { coverStyle } from "./components.js";
import { coverOfTrack } from "./covers.js";

const audio = $("#audio");
const bar = $("#bar"), full = $("#full"), dock = $("#ytDock");
const Q = {
  restoring: false, lastSave: 0, orig: [], list: [], index: -1,
  source: "none",               // youtube | audio | sim | blocked | none
  provider: "file",             // file | audius (quando source === "audio")
  intent: false,                // l'utente vuole che la musica continui (anche a schermo spento)
  simTime: 0, simDur: 0, timer: null, clock: null,
  pendingRestore: null,         // secondo da cui ripartire al primo play
  tried: {}                     // sorgenti già tentate per il brano corrente
};
const emit = () => document.dispatchEvent(new CustomEvent("player:change"));
const playerError = (msg) => document.dispatchEvent(new CustomEvent("player:error", { detail: msg }));

/* ---------- YouTube IFrame API ---------- */
let yt = null, ytReadyPromise = null, ytCurrent = null, ytApiPromise = null, volume = 0.8, ytRequest = 0;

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
          autoplay: 1, controls: 1, rel: 0, playsinline: 1, modestbranding: 1,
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
  if (e.data === S.PLAYING) { Q.restoring = false; Q.intent = true; setPlaying(true); startClock(); }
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
  const codici = { 2: "link non valido", 5: "video non riproducibile in questo player", 100: "video non trovato", 101: "video non incorporabile", 150: "video non incorporabile" };
  const motivo = codici[e.data] || "errore " + e.data;
  const b = state.current, src = audioSrc(b), tipo = sourceType(b);
  Q.tried.youtube = true;
  if (tipo !== "youtube" && src && !Q.tried[tipo]) {
    playerError("YouTube: " + motivo + ". Provo l'audio senza pubblicità.");
    Q.source = "none";
    avviaAudio(b, tipo, src, { req: ++ytRequest });
    return;
  }
  if (b?.[B.audius] && !Q.tried.audius) {
    playerError("YouTube: " + motivo + ". Provo la sorgente Audius.");
    Q.source = "none";
    avviaAudio(b, "audius", audiusStreamUrl(b[B.audius]), { req: ++ytRequest });
    return;
  }
  playerError("YouTube: " + motivo + ". Apri il brano su YouTube per ascoltarlo.");
  blockYouTube();
}

/** Passa a un file locale o allo stream Audius (senza annunci). */
function avviaAudio(b, provider, src, { autoplay = true, req = ytRequest } = {}) {
  if (!src) { useSimulation(); return; }
  Q.tried[provider] = true;
  Q.source = "audio"; Q.provider = provider;
  try { yt?.pauseVideo(); } catch { /* player non pronto */ }
  dock.hidden = true;
  audio.src = src;
  Q.intent = autoplay;
  paintTrack();
  if (!autoplay) { setPlaying(false); return; }
  audio.play().then(() => { if (req === ytRequest) setPlaying(true); }).catch((err) => {
    if (err?.name === "NotAllowedError") { Q.intent = false; setPlaying(false); return; }
    erroreAudio(b, provider);
  });
}

/** Se una sorgente audio non funziona, prova la successiva senza mai simulare per errore di rete. */
function erroreAudio(b, provider) {
  if (!b) { useSimulation(); return; }
  Q.tried[provider] = true;
  if (b[B.audius] && !Q.tried.audius) {
    playerError(provider === "file" ? "File audio non disponibile: provo Audius." : "Audio non disponibile: provo Audius.");
    avviaAudio(b, "audius", audiusStreamUrl(b[B.audius]), { req: ++ytRequest });
    return;
  }
  if (b[B.youtube] && !Q.tried.youtube) {
    playerError("Audio non disponibile: provo YouTube in solo audio.");
    avviaVideo(b, { req: ++ytRequest });
    return;
  }
  playerError("Audio non disponibile: riprova o scegli un altro brano.");
  if (b[B.youtube]) blockYouTube(); else stopAudio();
}

function stopAudio() {
  stopClock(); stopSim();
  Q.intent = false;
  audio.pause(); audio.removeAttribute("src");
  Q.source = "none";
  setPlaying(false);
  $("#simNote").hidden = true;
  paintTrack();
}

/** Il video rifiuta l'incorporamento e non c'è un'altra sorgente: niente finta riproduzione. */
function blockYouTube() {
  stopClock(); stopSim();
  Q.intent = false;
  audio.pause(); audio.removeAttribute("src");
  Q.source = "blocked";
  dock.hidden = true;
  setPlaying(false);
  $("#simNote").hidden = true;
  paintTrack();
}

/* ---------- simulazione ---------- */
function stopClock() { clearInterval(Q.clock); Q.clock = null; }
function startClock() {
  stopClock();
  Q.clock = setInterval(() => { if (Q.source === "youtube" && state.playing) paintProgress(); }, 500);
}
function stopSim() { clearInterval(Q.timer); Q.timer = null; }
function runSim() {
  stopSim();
  Q.timer = setInterval(() => {
    Q.simTime += 0.25;
    if (Q.simTime >= Q.simDur) { Q.simTime = Q.simDur; ended(); }
    paintProgress();
  }, 250);
}
function useSimulation() {
  stopClock(); audio.removeAttribute("src"); Q.source = "sim"; Q.intent = true;
  dock.hidden = true;
  $("#simNote").hidden = false; $("#ytBlocked").hidden = true;
  setPlaying(true); runSim(); paintTrack();
}

/* ---------- coda ---------- */
const shuffled = (l, cur) => {
  const r = l.filter(x => x !== cur);
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return cur ? [cur, ...r] : r;
};

/** true se il brano passato è quello attualmente selezionato */
export const isCurrent = (b) => !!state.current && !!b && String(state.current[B.id]) === String(b[B.id]);

/** Avvia una coda: i brani non riproducibili vengono saltati. */
export function playList(list, i) {
  const cur = list[i];
  const l = list.filter(b => hasAudio(b) && (!state.adFreeOnly || isAdFree(b)));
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

/** Passa al primo brano senza pubblicità disponibile nella coda (o nel catalogo). */
export function playNextAdFree() {
  if (!Q.list.length) {
    const pool = DB.brani.filter(isAdFree);
    if (!pool.length) return false;
    Q.orig = pool.slice(); Q.list = pool.slice(); Q.index = 0; start(); return true;
  }
  for (let k = 1; k <= Q.list.length; k++) {
    const i = (Q.index + k) % Q.list.length;
    if (isAdFree(Q.list[i])) { Q.index = i; start(); return true; }
  }
  const pool = DB.brani.filter(isAdFree);
  if (!pool.length) return false;
  Q.orig = pool.slice(); Q.list = pool.slice(); Q.index = 0; start(); return true;
}

function avviaVideo(b, { autoplay = true, startAt = 0, req = ++ytRequest } = {}) {
  Q.tried.youtube = true;
  Q.source = "youtube"; Q.provider = "youtube";
  audio.pause(); audio.removeAttribute("src");
  dock.hidden = false;   // iframe fuori vista: serve solo per l'audio
  paintTrack();
  ensureYouTube(b[B.youtube], { autoplay, startAt }).then(() => {
    if (req !== ytRequest) return;
    paintTrack();
    if (!autoplay) { setPlaying(false); paintProgress(); }
  }).catch((err) => {
    if (req !== ytRequest) return;
    Q.source = "none";
    playerError("YouTube non disponibile: " + (err?.message || err));
    const tipo = sourceType(b), src = audioSrc(b);
    if (tipo !== "youtube" && src && !Q.tried[tipo]) {
      avviaAudio(b, tipo, src, { req: ++ytRequest });
      return;
    }
    if (b[B.audius] && !Q.tried.audius) {
      avviaAudio(b, "audius", audiusStreamUrl(b[B.audius]), { req: ++ytRequest });
      return;
    }
    blockYouTube();
  });
}

function start({ autoplay = true, startAt = 0 } = {}) {
  const b = Q.list[Q.index]; if (!b) return;
  Q.intent = autoplay;
  if (state.current && Q.source !== "none" && Q.source !== "sim") saveNow();
  stopSim(); stopClock();
  Q.restoring = false; Q.pendingRestore = null; Q.tried = {};
  state.current = b; Q.simTime = 0; Q.simDur = Number(b[B.durata]) || CONFIG.durataPredefinita;
  $("#simNote").hidden = true; $("#ytBlocked").hidden = true;
  const tipo = sourceType(b);
  const src = audioSrc(b);
  const req = ++ytRequest;

  audio.pause();
  if (tipo !== "youtube" && yt) { try { yt.pauseVideo(); } catch { /* non pronto */ } }
  setPlaying(false);
  paintTrack(); emit();

  if (tipo === "youtube") {
    avviaVideo(b, { autoplay, startAt, req });
  } else if (tipo === "file" || tipo === "audius") {
    avviaAudio(b, tipo, src, { autoplay, req });
  } else {
    Q.source = "none"; useSimulation();
  }
}

export function toggle() {
  if (!state.current) return;
  if (Q.source === "blocked") { start(); return; }   // riprova il video
  if (Q.pendingRestore != null) {
    const t = Q.pendingRestore; Q.pendingRestore = null;
    start({ autoplay: true, startAt: t }); return;
  }
  if (Q.source === "youtube") {
    if (!yt) return;
    if (state.playing) { Q.intent = false; yt.pauseVideo(); }
    else { Q.intent = true; yt.playVideo(); startClock(); }
    return;
  }
  if (Q.source === "sim") {
    if (state.playing) { Q.intent = false; stopSim(); setPlaying(false); }
    else { Q.intent = true; setPlaying(true); runSim(); }
    return;
  }
  if (Q.source === "none" && state.current) { start(); return; }
  if (Q.source === "audio" || (!Q.source && state.current)) {
    if (audio.paused) { Q.intent = true; audio.play().then(() => setPlaying(true)).catch(useSimulation); }
    else { Q.intent = false; audio.pause(); setPlaying(false); }
  }
}

const ammesso = (b) => !!b && hasAudio(b) && (!state.adFreeOnly || isAdFree(b));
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
  stopSim(); stopClock();
  if (state.repeat === "one") {
    if (Q.source === "youtube" && yt) { yt.seekTo(0, true); yt.playVideo(); }
    else if (Q.source === "sim") { Q.simTime = 0; runSim(); }
    else { seek(0); audio.play().catch(() => {}); }
    return;
  }
  if (Q.index < Q.list.length - 1 || state.repeat === "all") next();
  else {
    Q.intent = false; setPlaying(false); Q.simTime = 0;
    if (Q.source === "youtube" && yt) yt.seekTo(0, true);
    else if (Q.source === "audio") audio.currentTime = 0;
    paintProgress();
  }
}
function seek(t) {
  if (Q.pendingRestore != null) { Q.pendingRestore = Math.max(0, t); paintProgress(); return; }
  if (Q.source === "youtube" && yt) yt.seekTo(Math.max(0, t), true);
  else if (Q.source === "sim") Q.simTime = Math.min(t, Q.simDur);
  else if (Q.source === "audio") audio.currentTime = Math.max(0, t);
  paintProgress();
}
function setPlaying(v) {
  state.playing = v; paintState(); emit();
  if (navigator.mediaSession) navigator.mediaSession.playbackState = v ? "playing" : "paused";
}

/* ---------- aspetto ---------- */
const setRange = (el, p) => { el.value = Math.round(p * 1000); el.style.setProperty("--p", (p * 100) + "%"); };
const time = () => {
  if (Q.pendingRestore != null) return Q.pendingRestore;
  if (Q.source === "youtube" && yt) { try { return yt.getCurrentTime() || 0; } catch { return 0; } }
  if (Q.source === "sim") return Q.simTime;
  if (Q.source === "audio") return audio.currentTime || 0;
  return 0;
};
const dur = () => {
  if (Q.source === "youtube" && yt) { try { const d = yt.getDuration(); if (isFinite(d) && d > 0) return d; } catch { /* non pronto */ } }
  if (Q.source === "sim") return Q.simDur;
  if (Q.source === "audio" && isFinite(audio.duration) && audio.duration > 0) return audio.duration;
  return Number(state.current?.[B.durata]) || CONFIG.durataPredefinita;
};
function paintProgress() {
  const d = dur() || 1, t = time(), p = Math.min(1, t / d);
  if (Q.source === "youtube" && state.current && d > 2) {
    const b = state.current;
    if (Math.abs(Number(b[B.durata]) - d) > 1) setDurata(b[B.id], d);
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
  const daDove = {
    youtube: "YouTube · solo audio",
    audio: Q.provider === "audius" ? "Audius · senza pubblicità" : "File audio · senza pubblicità",
    sim: "Riproduzione simulata",
    blocked: "YouTube non disponibile"
  };
  const tipo = sourceType(b);
  $("#fullFrom").textContent = daDove[Q.source]
    || (tipo === "audius" ? "Audius · senza pubblicità"
      : tipo === "file" ? "File audio · senza pubblicità"
      : tipo === "youtube" ? "YouTube · solo audio" : "In riproduzione");
  dock.hidden = Q.source !== "youtube";
  const openYt = $("#fullOpenYT"), barYT = $("#barYT");
  for (const el of [openYt, barYT]) {
    if (hasVideo(b)) el.href = youtubeUrl(b);
  }
  // Mentre YouTube suona, al suo posto mostriamo l'opzione per continuare
  // in background con una sorgente senza pubblicità.
  openYt.hidden = !hasVideo(b) || Q.source === "youtube";
  barYT.hidden = !hasVideo(b);
  openYt.innerHTML = icon("external") + "<span>Apri su YouTube</span>";
  const bg = $("#fullBg");
  if (bg) bg.hidden = Q.source !== "youtube";
  $("#ytBlocked").hidden = Q.source !== "blocked";
  full.classList.toggle("is-blocked", Q.source === "blocked");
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
  if (!state.current || Q.source === "sim" || Q.pendingRestore != null) return;
  const t = Q.source === "youtube" ? time() : (audio.ended ? 0 : audio.currentTime || 0);
  saveResume(state.current[B.id], t);
}
/** Ripristina l'ultimo brano in pausa; parte al primo tocco su play. */
export function restoreLast() {
  const r = loadResume(), b = r && branoById(r.id); if (!b || !hasAudio(b)) return;
  Q.orig = DB.brani.filter(b => hasAudio(b) && (!state.adFreeOnly || isAdFree(b)));
  Q.list = Q.orig.slice(); Q.index = Q.list.indexOf(b);
  if (Q.index < 0) return;
  Q.source = "none"; Q.pendingRestore = Math.max(0, Number(r.t) || 0);
  Q.provider = sourceType(b); Q.intent = false;
  state.current = b; paintTrack(); setPlaying(false);
}

/** Se il sistema ha messo in pausa l'audio passando in background, prova a riprenderlo. */
function riprendiSeNecessario() {
  if (!Q.intent) return;
  if (Q.source === "audio" && audio.paused) audio.play().catch(() => {});
  if (Q.source === "youtube" && !state.playing) { try { yt?.playVideo(); } catch { /* player non pronto */ } }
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
  $("#barYT").innerHTML = icon("external");
  $("#fullFav").innerHTML = icon("heart");
  $("#fullBg")?.addEventListener("click", () => {
    state.adFreeOnly = true;
    savePref("adFreeOnly", true);
    playNextAdFree();
    document.dispatchEvent(new CustomEvent("prefs:change"));
  });
  paintModes();
  for (const btn of document.querySelectorAll("[data-playmode]")) {
    btn.addEventListener("click", () => setShuffle(btn.dataset.playmode === "shuffle"));
  }
  document.addEventListener("player:change", paintModes);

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
    handler("stop", () => { try { audio.pause(); yt?.pauseVideo(); } catch { /* non pronto */ } setPlaying(false); });
  }

  for (const id of ["barPlay", "fullPlay"]) $("#" + id).addEventListener("click", toggle);
  for (const id of ["barNext", "fullNext"]) $("#" + id).addEventListener("click", next);
  for (const id of ["barPrev", "fullPrev"]) $("#" + id).addEventListener("click", prev);
  $("#barOpen").addEventListener("click", openFull);
  $("#fullClose").addEventListener("click", closeFull);
  $("#fullArtist").addEventListener("click", closeFull);
  for (const id of ["barSeek", "fullSeek"]) $("#" + id).addEventListener("input", (e) => seek(Number(e.target.value) / 1000 * (dur() || 0)));
  $("#vol").addEventListener("input", (e) => {
    volume = Number(e.target.value);
    audio.volume = volume;
    if (yt) { try { yt.setVolume(Math.round(volume * 100)); } catch { /* non pronto */ } }
    e.target.style.setProperty("--p", volume * 100 + "%");
  });
  audio.volume = volume; $("#vol").style.setProperty("--p", volume * 100 + "%");

  audio.addEventListener("timeupdate", () => {
    if (Q.source !== "audio") return;
    paintProgress();
    if (Date.now() - Q.lastSave > 2000) { Q.lastSave = Date.now(); saveNow(); }
  });
  audio.addEventListener("pause", saveNow);
  window.addEventListener("pagehide", saveNow);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      saveNow();
      // A schermo spento il browser può sospendere l'elemento audio:
      // se l'utente stava ascoltando, prova a riprendere senza interrompere la coda.
      riprendiSeNecessario();
    } else {
      riprendiSeNecessario();
      paintProgress();
    }
  });
  audio.addEventListener("loadedmetadata", paintProgress);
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

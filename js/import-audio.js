/* Importazione dei file audio dell'utente.
 * I file scelti vengono abbinati ai brani del catalogo e salvati in IndexedDB
 * (js/local-audio.js). Niente upload: restano sul dispositivo e sono sempre
 * senza pubblicità, anche a schermo spento. */
import { $, esc } from "./utils.js";
import { A, B } from "./config.js";
import { DB, artistaDi, branoById, setDurata } from "./data.js";
import { icon } from "./icons.js";
import { hasLocalAudio, localAudioCount, localAudioBytes, putLocalAudio } from "./local-audio.js";

const AUDIO_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i;
const NOISE = new Set([
  "official", "video", "videoclip", "audio", "lyric", "lyrics", "visualizer", "visualiser",
  "hd", "hq", "4k", "8k", "remaster", "remastered", "remasterizzazione", "live", "feat",
  "ft", "prod", "topic", "music", "musica", "explicit", "clean", "version", "edit", "radio",
  "extended", "original", "mix", "the", "il", "la", "lo", "gli", "le", "di", "da", "in", "con"
]);

let pending = [];
let forceTrack = "";

const norm = (s) => String(s || "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/\.[a-z0-9]{1,6}$/i, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const tokens = (s) => norm(s).split(" ").filter(t => t.length > 1 && !NOISE.has(t));
const bytes = (n) => {
  n = Number(n) || 0;
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
  return (n / (1024 * 1024)).toFixed(1) + " MB";
};

/** Distanza approssimativa tra nome del file e brano del catalogo. */
function punteggio(nomeFile, b) {
  const f = norm(nomeFile), ft = new Set(tokens(nomeFile));
  const titoloPulito = String(b[B.titolo] || "").replace(/[\(\[].*?[\)\]]/g, " ");
  const titolo = norm(titoloPulito);
  const artista = norm(artistaDi(b)?.[A.nome] || "");
  if (!titolo) return 0;
  const tt = tokens(titoloPulito);
  if (!tt.length) return 0;

  let score = 0;
  if (f.includes(titolo)) score += 12;
  const colpi = tt.filter(t => ft.has(t)).length;
  score += (colpi / tt.length) * 8;

  if (artista) {
    if (f.includes(artista)) score += 5;
    else {
      const at = tokens(artistaDi(b)?.[A.nome] || "");
      const ac = at.filter(t => ft.has(t)).length;
      if (at.length) score += (ac / at.length) * 3;
    }
  }
  if (b[B.anno] && f.includes(String(b[B.anno]))) score += 1;
  return colpi >= Math.ceil(tt.length * 0.6) ? score : 0;
}

function abbina(nomeFile, usati) {
  let migliore = "", max = 0;
  for (const b of DB.brani) {
    const id = String(b[B.id]);
    if (usati.has(id)) continue;
    const s = punteggio(nomeFile, b);
    // A parità di punteggio preferisce i brani ancora senza file.
    const bonus = hasLocalAudio(id) ? 0 : 0.25;
    if (s + bonus > max) { max = s + bonus; migliore = id; }
  }
  return max >= 7 ? migliore : "";
}

function durataFile(file) {
  return new Promise((resolve) => {
    let url = "";
    let finito = false;
    const chiudi = (v) => {
      if (finito) return;
      finito = true;
      if (url) { try { URL.revokeObjectURL(url); } catch { /* ignora */ } }
      resolve(v);
    };
    try {
      url = URL.createObjectURL(file);
      const a = new Audio();
      a.preload = "metadata";
      a.onloadedmetadata = () => chiudi(Number.isFinite(a.duration) ? Math.round(a.duration) : null);
      a.onerror = () => chiudi(null);
      setTimeout(() => chiudi(null), 8000);
      a.src = url;
    } catch { chiudi(null); }
  });
}

function render() {
  const box = $("#importList"), save = $("#importSave"), err = $("#importError");
  if (!box) return;
  if (err) err.hidden = true;
  if (!pending.length) {
    box.innerHTML = `<p class="import-empty">Nessun file selezionato. Scegli uno o più MP3 dal telefono o dal computer.</p>`;
    if (save) save.disabled = true;
    return;
  }

  const usati = new Map();
  for (const p of pending) {
    if (!p.trackId) continue;
    usati.set(p.trackId, (usati.get(p.trackId) || 0) + 1);
  }

  box.innerHTML = pending.map((p, i) => {
    const opzioni = DB.brani.map(b => {
      const id = String(b[B.id]);
      const a = artistaDi(b);
      const extra = hasLocalAudio(id) ? " · già importato" : "";
      return `<option value="${esc(id)}"${p.trackId === id ? " selected" : ""}>${esc(b[B.titolo])}${a ? " — " + esc(a[A.nome]) : ""}${extra}</option>`;
    }).join("");
    const doppio = p.trackId && usati.get(p.trackId) > 1;
    return `<div class="import-row${doppio ? " is-duplicate" : ""}">
      <div class="import-file"><strong>${esc(p.file.name)}</strong><small>${bytes(p.file.size)}${p.duration ? " · " + Math.floor(p.duration / 60) + ":" + String(p.duration % 60).padStart(2, "0") : ""}</small></div>
      <label class="import-select"><span>Brano</span>
        <select data-import-match="${i}">
          <option value="">— Non abbinato —</option>
          ${opzioni}
        </select>
      </label>
    </div>`;
  }).join("");

  const assegnati = pending.filter(p => p.trackId).length;
  const dup = [...usati.values()].some(n => n > 1);
  if (save) save.disabled = assegnati === 0 || dup;
  const stato = $("#importStatus");
  if (stato) stato.textContent = dup
    ? "Due file puntano allo stesso brano: correggi l'abbinamento."
    : `${assegnati} di ${pending.length} file abbinati${assegnati < pending.length ? " · puoi abbinare a mano i restanti" : ""}.`;
}

function apri(trackId = "") {
  forceTrack = String(trackId || "");
  pending = [];
  const modal = $("#importModal");
  if (!modal) return;
  const input = $("#importFiles");
  if (input) {
    input.value = "";
    input.multiple = !forceTrack;
  }
  const b = forceTrack ? branoById(forceTrack) : null;
  const titolo = $("#importTitle"), guida = $("#importLead");
  if (titolo) titolo.textContent = b ? "Aggiungi il tuo MP3" : "Importa i tuoi MP3";
  if (guida) {
    guida.textContent = b
      ? `Scegli il file audio di “${b[B.titolo]}”. Resta su questo dispositivo: nessun caricamento online, nessuna pubblicità, riproduzione anche a schermo spento.`
      : "Scegli i file audio già presenti sul telefono o sul computer. JusTunes li abbina ai brani del catalogo: restano sul dispositivo, senza pubblicità e con riproduzione a schermo spento.";
  }
  const lead2 = $("#importDeviceInfo");
  if (lead2) lead2.textContent = localAudioCount()
    ? `Hai già ${localAudioCount()} file importati (${bytes(localAudioBytes())}) su questo dispositivo.`
    : "I file non vengono caricati su Supabase: sono tuoi e restano in questo browser/dispositivo.";
  modal.hidden = false;
  document.body.classList.add("modal-open");
  render();
  setTimeout(() => $("#importPick")?.focus(), 30);
}

function chiudi() {
  const modal = $("#importModal");
  if (modal) modal.hidden = true;
  document.body.classList.remove("modal-open");
  pending = [];
  forceTrack = "";
}

async function scegli(fileList) {
  const files = [...(fileList || [])].filter(f => f && (AUDIO_EXT.test(f.name) || String(f.type).startsWith("audio/")));
  if (!files.length) return;
  const err = $("#importError");
  if (err) err.hidden = true;
  pending = [];
  const usati = new Set();
  for (const file of files) {
    const trackId = forceTrack || abbina(file.name, usati);
    if (trackId) usati.add(trackId);
    pending.push({ file, trackId, duration: await durataFile(file) });
  }
  render();
}

async function salva() {
  const btn = $("#importSave"), err = $("#importError");
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  const testo = btn.textContent;
  btn.textContent = "Salvataggio…";
  try {
    let fatti = 0;
    const ids = [];
    for (const p of pending) {
      if (!p.trackId) continue;
      await putLocalAudio(p.trackId, p.file, p.duration);
      const b = branoById(p.trackId);
      if (b && p.duration && !(Number(b[B.durata]) > 0)) setDurata(p.trackId, p.duration);
      ids.push(String(p.trackId));
      fatti++;
    }
    chiudi();
    document.dispatchEvent(new CustomEvent("localaudio:change", { detail: { ids } }));
    document.dispatchEvent(new CustomEvent("app:toast", {
      detail: `${fatti} ${fatti === 1 ? "file audio pronto" : "file audio pronti"} all'ascolto, senza pubblicità.`
    }));
  } catch (ex) {
    if (err) { err.textContent = ex?.message || "Impossibile salvare i file audio."; err.hidden = false; }
    btn.disabled = false; btn.textContent = testo;
  }
}

/** Da chiamare una sola volta all'avvio. */
export function initAudioImport() {
  const close = $("#importClose");
  if (close) close.innerHTML = icon("close");
  const pick = $("#importPick");
  if (pick) pick.innerHTML = icon("plus") + " Scegli i file audio";
  document.addEventListener("click", (e) => {
    const one = e.target.closest("[data-import-track]");
    if (one) { e.preventDefault(); apri(one.dataset.importTrack); return; }
    if (e.target.closest("[data-import-all]")) { e.preventDefault(); apri(); }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "importFiles") scegli(e.target.files);
    if (e.target.matches("[data-import-match]")) {
      const i = Number(e.target.dataset.importMatch);
      if (pending[i]) pending[i].trackId = e.target.value;
      render();
    }
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("#importPick")) $("#importFiles")?.click();
    if (e.target.closest("#importClose") || e.target.closest("#importCancel")) chiudi();
    if (e.target.closest("#importSave")) salva();
  });
  document.addEventListener("keydown", (e) => {
    const modal = $("#importModal");
    if (e.key === "Escape" && modal && !modal.hidden) chiudi();
  });
  document.addEventListener("player:need-file", (e) => apri(e.detail));
}

export { apri as openImportAudio, chiudi as closeImportAudio };

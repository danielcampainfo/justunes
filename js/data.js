/* Caricamento e accesso ai dati.
 * Con Supabase configurato legge il database; altrimenti usa i JSON in data/
 * (modalità demo) più i brani aggiunti localmente dall'utente. */
import { CONFIG, A, B, P, supabaseConfigurato } from "./config.js";
import { safeUrl, fmt } from "./utils.js";
import { getSupabase } from "./supabase.js";
import { authState, currentUserId } from "./auth.js";
import { hasLocalAudio, localAudioList } from "./local-audio.js";

const K_DEMO_BRANI = "justunes.demo.brani.v1";
const K_DEMO_ARTISTI = "justunes.demo.artisti.v1";
const K_DEMO_PLAYLIST = "justunes.demo.playlist.v1";

export const DB = {};

const leggi = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage pieno */ } };
const slug = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "voce";
const nuovoId = (pre) => `${pre}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const supabaseAttivo = () => supabaseConfigurato && !!getSupabase();

function erroreTabella(nome, error) {
  throw new Error(`Errore nel caricamento di "${nome}": ${error.message}. Hai eseguito supabase/schema.sql?`);
}

/* ---------- caricamento ---------- */
export async function loadData() {
  if (supabaseAttivo() && authState.profile) await caricaSupabase();
  else await caricaLocale();
  normalizza();
  return DB;
}

async function caricaLocale() {
  const entries = Object.entries(CONFIG.files);
  const res = await Promise.all(entries.map(([, url]) =>
    fetch(url).then(r => { if (!r.ok) throw new Error("Impossibile caricare " + url); return r.json(); })));
  entries.forEach(([k], i) => { DB[k] = res[i]; });

  // brani/artisti/playlist aggiunti in modalità demo (restano in questo browser)
  const extraBrani = leggi(K_DEMO_BRANI, []);
  const extraArtisti = leggi(K_DEMO_ARTISTI, []);
  const extraPlaylist = leggi(K_DEMO_PLAYLIST, []);
  for (const a of extraArtisti) if (!DB.artisti.some(x => x[A.id] === a[A.id])) DB.artisti.push(a);
  for (const b of extraBrani) if (!DB.brani.some(x => x[B.id] === b[B.id])) DB.brani.push(b);
  for (const p of extraPlaylist) if (!DB.playlist.some(x => x[P.id] === p[P.id])) DB.playlist.push(p);
}

function rows(nome, { data, error }) {
  if (error) erroreTabella(nome, error);
  return data || [];
}

async function caricaSupabase() {
  const sb = getSupabase();
  const [artisti, generi, album, etichette, brani, playlist, playlistBrani, featuring, preferiti] = await Promise.all([
    sb.from("artisti").select("*").order("nome"),
    sb.from("generi").select("*").order("nome"),
    sb.from("album").select("*").order("titolo"),
    sb.from("etichette").select("*").order("nome"),
    sb.from("brani").select("*").order("titolo"),
    sb.from("playlist").select("*").order("data_creazione"),
    sb.from("playlist_brani").select("*").order("posizione"),
    sb.from("interpreta").select("*"),
    sb.from("preferiti").select("*").eq("utente_id", currentUserId())
  ]);

  DB.artisti = rows("artisti", artisti).map(a => ({
    ...a,
    bio: a.biografia || "",
    foto: a.immagine_profilo_url || ""
  }));
  DB.generi = rows("generi", generi);
  DB.album = rows("album", album);
  DB.etichette = rows("etichette", etichette);
  DB.brani = rows("brani", brani).map(b => ({
    ...b,
    durata_s: b.durata_secondi ?? b.durata_s ?? null,
    anno: b.anno_pubblicazione ?? b.anno ?? null,
    file: b.url_file_audio ?? b.file ?? "",
    youtube_id: b.youtube_id ?? "",
    audius_id: b.audius_id ?? ""
  }));
  DB.playlist = rows("playlist", playlist);
  DB.playlist_brani = rows("playlist_brani", playlistBrani);
  DB.featuring = rows("interpreta", featuring);
  DB.preferiti = rows("preferiti", preferiti);

  // playlist_brani -> brani_ids ordinati, così le view esistenti non cambiano
  const perPlaylist = new Map();
  for (const r of DB.playlist_brani) {
    if (!perPlaylist.has(r.playlist_id)) perPlaylist.set(r.playlist_id, []);
    perPlaylist.get(r.playlist_id).push(r);
  }
  for (const p of DB.playlist) {
    p.brani_ids = (perPlaylist.get(p[P.id]) || [])
      .sort((a, b) => (a.posizione ?? 0) - (b.posizione ?? 0))
      .map(r => r.brano_id);
  }
}

/** Piccole correzioni valide sia per i JSON sia per Supabase. */
function normalizza() {
  const albumArtist = new Map((DB.album || []).map(a => [a.id, a.artista_id]));
  for (const b of DB.brani) {
    if (!b[B.artista] && b[B.album]) b[B.artista] = albumArtist.get(b[B.album]) || "";
    if (b[B.youtube] == null) b[B.youtube] = "";
    if (b[B.audius] == null) b[B.audius] = "";
  }
  for (const p of DB.playlist) {
    if (!Array.isArray(p[P.brani])) {
      const righe = (DB.playlist_brani || []).filter(r => r.playlist_id === p[P.id])
        .sort((a, b) => (a.posizione ?? 0) - (b.posizione ?? 0));
      p[P.brani] = righe.map(r => r.brano_id);
    }
  }
  // "Senza pubblicità" non serve più: tutto il catalogo parte subito. La
  // vecchia "I miei brani" torna visibile come "La mia collezione", così i
  // venti brani inclusi restano in una cartella riconoscibile.
  const senzaPub = (p) => /senza\s+pubblicita/.test(String(p[P.nome] || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase());
  DB.playlist = (DB.playlist || []).filter(p => String(p[P.id]) !== "p6" && !senzaPub(p));
  const fileInclusi = (DB.brani || []).filter(b => !!safeUrl(b[B.file])).map(b => b[B.id]);
  let collezione = DB.playlist.find(p => String(p[P.id]) === "p1");
  if (!collezione && fileInclusi.length) {
    collezione = {
      [P.id]: "p1", [P.nome]: "La mia collezione",
      [P.descrizione]: "La tua raccolta personale: ogni brano parte con un solo tocco.",
      [P.copertina]: "", [P.pubblica]: true, [P.data]: "2024-01-15", [P.utente]: null,
      [P.brani]: fileInclusi
    };
    DB.playlist.unshift(collezione);
  }
  if (collezione) {
    collezione[P.nome] = "La mia collezione";
    collezione[P.descrizione] = "La tua raccolta personale: ogni brano parte con un solo tocco.";
    collezione[P.pubblica] = true;
    collezione[P.utente] = null;
    if (!Array.isArray(collezione[P.brani]) || !collezione[P.brani].length) {
      if (fileInclusi.length) collezione[P.brani] = fileInclusi;
    }
  }
  DB.artisti.sort((a, b) => String(a[A.nome]).localeCompare(String(b[A.nome]), "it"));
  DB.brani.sort((a, b) => String(a[B.titolo]).localeCompare(String(b[B.titolo]), "it"));
}

/* ---------- accesso ---------- */
const same = (a, b) => String(a) === String(b);
export const artistaById = (id) => DB.artisti.find(a => same(a[A.id], id));
export const branoById = (id) => DB.brani.find(b => same(b[B.id], id));
export const playlistById = (id) => DB.playlist.find(p => same(p[P.id], id));
export const artistaDi = (b) => artistaById(b?.[B.artista]);
export const braniDi = (a) => DB.brani.filter(b => same(b[B.artista], a[A.id]));
export const braniPlaylist = (p) => (p?.[P.brani] || []).map(branoById).filter(Boolean);
export const genereById = (id) => (DB.generi || []).find(g => same(g.id, id));
export const genereNome = (id) => genereById(id)?.nome || String(id || "");
export const generi = () => [...new Set(DB.brani.map(b => b[B.genere]).filter(Boolean))].map(genereNome);
export const generiDb = () => DB.generi || [];

/** Stream Audius (senza pubblicità). */
export const audiusStreamUrl = (id) => {
  const v = String(id || "").trim();
  return v ? `https://api.audius.co/v1/tracks/${encodeURIComponent(v)}/stream?app_name=JusTunes` : "";
};

/** Sorgente audio del brano, in ordine di preferenza:
 * file importato → MP3 incluso → Audius → YouTube. */
export const sourceType = (b) => {
  if (!b) return "none";
  if (hasLocalAudio(b[B.id])) return "local";
  if (safeUrl(b[B.file])) return "file";
  if (b[B.audius]) return "audius";
  if (b[B.youtube]) return "youtube";
  return "none";
};
export const audioSrc = (b) => {
  const file = safeUrl(b?.[B.file]);
  return file || audiusStreamUrl(b?.[B.audius]);
};
export const hasAudio = (b) => sourceType(b) !== "none";
export const hasVideo = (b) => !!b?.[B.youtube];
export const youtubeUrl = (b) => b?.[B.youtube]
  ? "https://www.youtube.com/watch?v=" + encodeURIComponent(b[B.youtube]) : "";

/** Legge la durata reale dai file audio (se non indicata), così non va scritta a mano */
export function fillDurations() {
  for (const rec of localAudioList()) {
    const b = branoById(rec.trackId);
    if (b && !(Number(b[B.durata]) > 0) && Number(rec.duration) > 0) b[B.durata] = Math.round(Number(rec.duration));
  }
  DB.brani.forEach(b => {
    const src = safeUrl(b[B.file]);
    if (!src || Number(b[B.durata]) > 0) return;
    const a = new Audio(); a.preload = "metadata";
    a.addEventListener("loadedmetadata", () => {
      if (!isFinite(a.duration)) return;
      setDurata(b[B.id], Math.round(a.duration));
    });
    a.src = src;
  });
}

export function setDurata(id, secondi) {
  const b = branoById(id); if (!b || !Number.isFinite(Number(secondi))) return;
  b[B.durata] = Math.round(Number(secondi));
  document.querySelectorAll(`[data-dur="${CSS.escape(String(id))}"]`).forEach(el => { el.textContent = fmt(b[B.durata]); });
}

/* ---------- scrittura: artisti e brani ---------- */
async function trovaOCreaArtista(nome) {
  nome = String(nome || "").trim(); if (!nome) return null;
  const esistente = DB.artisti.find(a => String(a[A.nome]).toLowerCase() === nome.toLowerCase());
  if (esistente) return esistente;

  const artista = {
    [A.id]: nuovoId("a"), [A.nome]: nome, [A.bio]: "", [A.paese]: "", [A.foto]: "", [A.tipo]: "solista"
  };
  if (!supabaseAttivo()) {
    DB.artisti.push(artista);
    const extra = leggi(K_DEMO_ARTISTI, []); extra.push(artista); scrivi(K_DEMO_ARTISTI, extra);
    return artista;
  }
  const sb = getSupabase();
  const { data, error } = await sb.from("artisti").insert({
    id: artista[A.id], nome: artista[A.nome], biografia: "", immagine_profilo_url: "",
    tipo: "solista", creato_da: currentUserId()
  }).select().single();
  if (error) throw new Error("Impossibile creare l'artista: " + error.message);
  const creato = { ...data, bio: data.biografia || "", foto: data.immagine_profilo_url || "" };
  DB.artisti.push(creato);
  return creato;
}

/** Aggiunge un brano al catalogo. artistaNome viene usato solo se artistaId è vuoto. */
export async function aggiungiBrano({ titolo, youtubeId, artistaId, artistaNome, genereId, anno, durata, copertina }) {
  titolo = String(titolo || "").trim();
  youtubeId = String(youtubeId || "").trim();
  if (!titolo) throw new Error("Il titolo è obbligatorio.");
  if (!/^[\w-]{11}$/.test(youtubeId)) throw new Error("Il link YouTube non è valido.");
  if (DB.brani.some(b => b[B.youtube] === youtubeId)) throw new Error("Questo video è già presente nel catalogo.");

  let artista = artistaId ? artistaById(artistaId) : await trovaOCreaArtista(artistaNome);
  if (!artista && artistaNome) artista = await trovaOCreaArtista(artistaNome);
  const id = nuovoId("b");
  const brano = {
    [B.id]: id,
    [B.titolo]: titolo,
    [B.artista]: artista?.[A.id] || "",
    [B.durata]: durata ? Math.round(Number(durata)) : null,
    [B.anno]: anno ? Number(anno) : null,
    [B.file]: "",
    [B.youtube]: youtubeId,
    [B.copertina]: String(copertina || "").trim(),
    [B.album]: null,
    [B.genere]: genereId || "",
    [B.numero]: null,
    [B.esplicito]: false,
    [B.bpm]: null
  };

  if (!supabaseAttivo()) {
    DB.brani.push(brano);
    const extra = leggi(K_DEMO_BRANI, []); extra.push(brano); scrivi(K_DEMO_BRANI, extra);
  } else {
    const sb = getSupabase();
    const { data, error } = await sb.from("brani").insert({
      id: brano[B.id], titolo: brano[B.titolo], artista_id: brano[B.artista] || null,
      durata_secondi: brano[B.durata], anno_pubblicazione: brano[B.anno], url_file_audio: "",
      youtube_id: youtubeId, copertina: brano[B.copertina] || "", genere_id: brano[B.genere] || null,
      creato_da: currentUserId()
    }).select().single();
    if (error) throw new Error("Impossibile salvare il brano: " + error.message);
    Object.assign(brano, {
      ...data,
      durata_s: data.durata_secondi ?? brano[B.durata],
      anno: data.anno_pubblicazione ?? brano[B.anno],
      file: data.url_file_audio ?? "",
      youtube_id: data.youtube_id ?? youtubeId
    });
    DB.brani.push(brano);
  }
  DB.brani.sort((a, b) => String(a[B.titolo]).localeCompare(String(b[B.titolo]), "it"));
  return brano;
}

/** Crea una playlist dell'utente corrente. */
export async function creaPlaylist({ nome, descrizione = "", pubblica = false }) {
  nome = String(nome || "").trim();
  if (!nome) throw new Error("Il nome della playlist è obbligatorio.");
  const id = nuovoId("p");
  const playlist = {
    [P.id]: id, [P.nome]: nome, [P.descrizione]: descrizione,
    [P.copertina]: "", [P.pubblica]: !!pubblica, [P.data]: new Date().toISOString(),
    [P.utente]: currentUserId(), [P.brani]: []
  };
  if (!supabaseAttivo()) {
    DB.playlist.push(playlist);
    const extra = leggi(K_DEMO_PLAYLIST, []); extra.push(playlist); scrivi(K_DEMO_PLAYLIST, extra);
  } else {
    const sb = getSupabase();
    const { data, error } = await sb.from("playlist").insert({
      id, nome, descrizione, pubblica: !!pubblica, utente_id: currentUserId()
    }).select().single();
    if (error) throw new Error("Impossibile creare la playlist: " + error.message);
    Object.assign(playlist, data, { brani_ids: [] });
    DB.playlist.push(playlist);
  }
  return playlist;
}

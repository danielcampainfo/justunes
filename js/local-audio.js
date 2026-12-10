/* File audio importati dall'utente.
 * I file veri e propri restano in IndexedDB (nessun upload, nessun costo di
 * banda): in localStorage salviamo solo l'elenco dei brani coperti, così le
 * viste possono sapere subito quali brani sono pronti da ascoltare. */
const DB_NAME = "justunes-audio";
const DB_VERSION = 1;
const STORE = "files";
const K_META = "justunes.localAudio.v1";

const leggiMeta = () => {
  try {
    const v = JSON.parse(localStorage.getItem(K_META) || "[]");
    return Array.isArray(v) ? v.filter(x => x && x.trackId) : [];
  } catch { return []; }
};

let meta = leggiMeta();
const ids = new Set(meta.map(x => String(x.trackId)));
const urls = new Map();

function salvaMeta() {
  try { localStorage.setItem(K_META, JSON.stringify(meta)); } catch { /* spazio pieno */ }
}

function aggiornaIds() {
  ids.clear();
  for (const x of meta) ids.add(String(x.trackId));
}

/** true se per quel brano esiste un file importato su questo dispositivo. */
export const hasLocalAudio = (id) => ids.has(String(id));

/** Metadati del file importato per un brano (o null). */
export const localAudioMeta = (id) => meta.find(x => String(x.trackId) === String(id)) || null;

/** Elenco dei file importati, dal più recente. */
export const localAudioList = () => meta.slice().sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
export const localAudioCount = () => meta.length;
export const localAudioBytes = () => meta.reduce((n, x) => n + (Number(x.size) || 0), 0);

function apriDb() {
  return new Promise((ok, ko) => {
    if (!("indexedDB" in window)) { ko(new Error("Questo browser non supporta l'archivio locale dei file.")); return; }
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { ko(e); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "trackId" });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => ko(req.error || new Error("Impossibile aprire l'archivio locale."));
  });
}

function transazione(db, mode, fn) {
  return new Promise((ok, ko) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let result;
    try { result = fn(store); } catch (e) { ko(e); return; }
    tx.oncomplete = () => ok(result);
    tx.onerror = () => ko(tx.error || new Error("Errore nell'archivio locale."));
    tx.onabort = () => ko(tx.error || new Error("Operazione annullata."));
  });
}

async function leggiRecord(trackId) {
  const db = await apriDb();
  try {
    return await new Promise((ok, ko) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(String(trackId));
      req.onsuccess = () => ok(req.result || null);
      req.onerror = () => ko(req.error || new Error("File non leggibile."));
    });
  } finally { db.close(); }
}

/** URL temporaneo (blob:) per riprodurre il file importato. */
export async function getLocalAudioUrl(trackId) {
  const key = String(trackId);
  if (urls.has(key)) return urls.get(key);
  const rec = await leggiRecord(key);
  if (!rec?.blob) {
    // metadati rimasti da un'altra sessione o file cancellato dal browser
    if (ids.has(key)) {
      meta = meta.filter(x => String(x.trackId) !== key);
      aggiornaIds(); salvaMeta();
    }
    return "";
  }
  const url = URL.createObjectURL(rec.blob);
  urls.set(key, url);
  return url;
}

/** Salva (o sostituisce) il file audio di un brano. */
export async function putLocalAudio(trackId, file, duration = null) {
  const key = String(trackId);
  if (!file || !file.size) throw new Error("Il file audio è vuoto.");
  const rec = {
    trackId: key,
    blob: file,
    name: file.name || "audio",
    type: file.type || "",
    size: file.size,
    addedAt: Date.now(),
    duration: Number.isFinite(Number(duration)) && Number(duration) > 0 ? Math.round(Number(duration)) : null
  };
  const db = await apriDb();
  try {
    await transazione(db, "readwrite", (store) => store.put(rec));
  } catch (e) {
    if (e?.name === "QuotaExceededError") throw new Error("Spazio esaurito sul dispositivo: libera spazio e riprova, oppure importa meno file alla volta.");
    throw e;
  } finally { db.close(); }

  const vecchio = urls.get(key);
  if (vecchio) { try { URL.revokeObjectURL(vecchio); } catch { /* ignora */ } urls.delete(key); }
  meta = meta.filter(x => String(x.trackId) !== key);
  meta.push({ trackId: key, name: rec.name, size: rec.size, type: rec.type, addedAt: rec.addedAt, duration: rec.duration });
  aggiornaIds(); salvaMeta();
  return rec;
}

/** Rimuove il file importato di un brano. */
export async function removeLocalAudio(trackId) {
  const key = String(trackId);
  const db = await apriDb();
  try { await transazione(db, "readwrite", (store) => store.delete(key)); }
  finally { db.close(); }
  const u = urls.get(key);
  if (u) { try { URL.revokeObjectURL(u); } catch { /* ignora */ } urls.delete(key); }
  meta = meta.filter(x => String(x.trackId) !== key);
  aggiornaIds(); salvaMeta();
  return true;
}

/** Chiede al browser di non svuotare l'archivio quando lo spazio è poco. */
export async function initLocalAudio() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch { /* il browser può rifiutare */ }
  return { count: localAudioCount(), bytes: localAudioBytes() };
}

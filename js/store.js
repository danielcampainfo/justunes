/* Dati personali dell'utente: brani preferiti e punto di ripresa.
 * Con Supabase i preferiti stanno nella tabella "preferiti" (RLS per utente).
 * In modalità demo restano nel browser, separati per account locale. */
import { supabaseConfigurato } from "./config.js";
import { getSupabase } from "./supabase.js";
import { currentUserId, isDemo } from "./auth.js";

const K_FAV = "justunes.preferiti.v2";
const K_FAV_VECCHI = "justunes.preferiti.v1";
const K_RES = "justunes.ripresa.v1";

const read = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* spazio pieno o storage bloccato */ } };

let cache = new Set();
let utente = null;
const chiaveLocale = () => `${K_FAV}.${utente || "anon"}`;

/** Carica i preferiti dell'utente corrente. Va chiamata dopo il login. */
export async function loadPreferiti() {
  utente = currentUserId();
  cache = new Set();
  if (!utente) return cache;

  if (isDemo() || !supabaseConfigurato) {
    const salvati = read(chiaveLocale(), null);
    if (Array.isArray(salvati)) {
      cache = new Set(salvati.map(String));
    } else {
      // migra i preferiti della vecchia versione (senza account) al primo accesso
      const vecchi = read(K_FAV_VECCHI, []);
      cache = new Set((Array.isArray(vecchi) ? vecchi : []).map(String));
      write(chiaveLocale(), [...cache]);
    }
    return cache;
  }

  const sb = getSupabase();
  const { data, error } = await sb.from("preferiti").select("brano_id").eq("utente_id", utente);
  if (error) {
    console.warn("Preferiti non caricati:", error.message);
    return cache;
  }
  cache = new Set((data || []).map(r => String(r.brano_id)));
  return cache;
}

export const favIds = () => new Set(cache);
export const isFav = (id) => cache.has(String(id));

/** Aggiunge/toglie un preferito; restituisce true se ora è tra i preferiti */
export function toggleFav(id) {
  const k = String(id), on = !cache.has(k);
  on ? cache.add(k) : cache.delete(k);
  if (isDemo() || !supabaseConfigurato) {
    write(chiaveLocale(), [...cache]);
  } else {
    const sb = getSupabase();
    const q = on
      ? sb.from("preferiti").insert({ utente_id: utente, brano_id: k })
      : sb.from("preferiti").delete().eq("utente_id", utente).eq("brano_id", k);
    q.then(({ error }) => {
      if (!error) return;
      on ? cache.delete(k) : cache.add(k);
      window.dispatchEvent(new CustomEvent("favorites:error", { detail: error.message }));
    });
  }
  return on;
}

/** Ripresa: ultimo brano e secondo raggiunto, separati per account */
const chiaveRipresa = () => `${K_RES}.${utente || "anon"}`;
export const saveResume = (id, t) => write(chiaveRipresa(), { id: String(id), t: Math.max(0, Math.floor(t || 0)) });
export const loadResume = () => {
  const r = read(chiaveRipresa(), null) || read(K_RES, null);
  return r && r.id ? r : null;
};

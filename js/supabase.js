/* Client Supabase (libreria UMD caricata da index.html prima dei moduli).
 * Se le credenziali non sono configurate, getClient() restituisce null e
 * l'app usa la modalità demo locale. */
import { SUPABASE_URL, SUPABASE_ANON_KEY, supabaseConfigurato } from "./config.js";

let client = null;
let errore = "";

export function getSupabase() {
  if (!supabaseConfigurato) return null;
  if (client) return client;
  const lib = window.supabase;
  if (!lib || typeof lib.createClient !== "function") {
    errore = "Libreria Supabase non caricata (js/vendor/supabase.min.js).";
    return null;
  }
  client = lib.createClient(SUPABASE_URL.trim().replace(/\/$/, ""), SUPABASE_ANON_KEY.trim(), {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "justunes.supabase.auth"
    }
  });
  return client;
}

export const supabaseErrore = () => errore;

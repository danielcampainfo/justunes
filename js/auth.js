/* Autenticazione: Supabase Auth quando configurato, altrimenti demo locale.
 * La sessione Supabase viene salvata dalla libreria nel browser: alla riapertura
 * dell'app initAuth() la ritrova e l'accesso non viene richiesto di nuovo. */
import { supabaseConfigurato } from "./config.js";
import { getSupabase } from "./supabase.js";

const K_DEMO_UTENTI = "justunes.demo.utenti.v1";
const K_DEMO_SESSIONE = "justunes.demo.sessione.v1";

export const authState = {
  user: null,       // utente Supabase { id, email, ... } oppure account demo
  profile: null,    // { id, nome, cognome, email, avatar_url, data_registrazione }
  demo: !supabaseConfigurato,
  ready: false
};

export const isDemo = () => authState.demo;
export const currentProfile = () => authState.profile;
export const currentUserId = () => authState.user?.id || null;
export const supabaseAttivo = () => supabaseConfigurato && !!getSupabase();
export const onLogout = (fn) => window.addEventListener("auth:logout", fn);

/* ---------- demo locale ---------- */
const leggi = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage pieno */ } };
const nuovoId = (pre = "u") => (crypto.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2))).replace(/-/g, "").slice(0, 16).replace(/^/, pre + "_");

async function hashPassword(testo) {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(testo));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  // fallback solo per la demo (contesto non HTTPS): non è una protezione reale
  let h = 0;
  for (const c of testo) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return "demo_" + h.toString(16);
}

const pulisciProfilo = (u) => ({
  id: u.id,
  nome: u.nome || "",
  cognome: u.cognome || "",
  email: u.email || "",
  avatar_url: u.avatar_url || "",
  data_registrazione: u.data_registrazione || new Date().toISOString()
});

function demoSession() {
  const s = leggi(K_DEMO_SESSIONE, null);
  if (!s?.userId) return null;
  const utente = leggi(K_DEMO_UTENTI, []).find(u => u.id === s.userId);
  if (!utente) { localStorage.removeItem(K_DEMO_SESSIONE); return null; }
  return utente;
}

/* ---------- profilo Supabase ---------- */
async function caricaProfilo(user) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase non è configurato correttamente.");
  const { data, error } = await sb.from("utenti").select("*").eq("id", user.id).maybeSingle();
  if (error) throw new Error("Impossibile leggere il profilo: " + error.message);
  if (data) return pulisciProfilo({ ...data, email: data.email || user.email });

  // Il trigger handle_new_user di solito crea già la riga; questo è un fallback.
  const fallback = {
    id: user.id,
    nome: user.user_metadata?.nome || "",
    cognome: user.user_metadata?.cognome || "",
    email: user.email || ""
  };
  const { data: creato, error: e2 } = await sb.from("utenti").upsert(fallback, { onConflict: "id" }).select().single();
  return pulisciProfilo(e2 ? fallback : creato);
}

function messaggioErrore(error) {
  const m = String(error?.message || error || "").toLowerCase();
  if (m.includes("invalid login credentials")) return "Email o password non corretti.";
  if (m.includes("already registered") || m.includes("user already exists")) return "Esiste già un account con questa email.";
  if (m.includes("email not confirmed")) return "Devi prima confermare la tua email: controlla la posta.";
  if (m.includes("password should be") || m.includes("weak password")) return "La password deve avere almeno 6 caratteri.";
  if (m.includes("unable to validate email") || m.includes("invalid email")) return "Inserisci un indirizzo email valido.";
  if (m.includes("rate limit") || m.includes("too many")) return "Troppi tentativi: aspetta qualche minuto e riprova.";
  if (m.includes("fetch") || m.includes("network") || m.includes("failed to fetch")) return "Nessuna connessione a Supabase. Controlla la rete e la configurazione.";
  return error?.message || "Operazione non riuscita. Riprova.";
}

/* ---------- API ---------- */
export async function initAuth() {
  authState.demo = !supabaseConfigurato;
  if (!supabaseConfigurato) {
    const utente = demoSession();
    authState.user = utente ? { id: utente.id, email: utente.email } : null;
    authState.profile = utente ? pulisciProfilo(utente) : null;
    authState.ready = true;
    return authState.profile;
  }

  const sb = getSupabase();
  if (!sb) throw new Error("Libreria Supabase non caricata. Controlla js/vendor/supabase.min.js.");

  const { data: { session }, error } = await sb.auth.getSession();
  if (error) throw new Error(messaggioErrore(error));
  if (session?.user) {
    authState.user = session.user;
    authState.profile = await caricaProfilo(session.user);
  }

  sb.auth.onAuthStateChange((event, sessione) => {
    if (event === "SIGNED_OUT" && authState.user) {
      authState.user = null; authState.profile = null;
      window.dispatchEvent(new CustomEvent("auth:logout"));
    }
    if (event === "TOKEN_REFRESHED" && sessione?.user) authState.user = sessione.user;
  });

  authState.ready = true;
  return authState.profile;
}

export async function accedi(email, password) {
  email = String(email || "").trim().toLowerCase();
  if (!email || !password) throw new Error("Inserisci email e password.");

  if (authState.demo) {
    const utente = leggi(K_DEMO_UTENTI, []).find(u => u.email === email);
    if (!utente) throw new Error("Nessun account demo con questa email. Registrati prima.");
    if (utente.passHash !== await hashPassword(password)) throw new Error("Email o password non corretti.");
    scrivi(K_DEMO_SESSIONE, { userId: utente.id });
    authState.user = { id: utente.id, email: utente.email };
    authState.profile = pulisciProfilo(utente);
    return { profile: authState.profile };
  }

  const sb = getSupabase();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(messaggioErrore(error));
  authState.user = data.user;
  authState.profile = await caricaProfilo(data.user);
  return { profile: authState.profile };
}

export async function registrati({ nome, cognome, email, password }) {
  nome = String(nome || "").trim();
  cognome = String(cognome || "").trim();
  email = String(email || "").trim().toLowerCase();
  if (!nome || !cognome) throw new Error("Inserisci nome e cognome.");
  if (!email) throw new Error("Inserisci la tua email.");
  if (String(password || "").length < 6) throw new Error("La password deve avere almeno 6 caratteri.");

  if (authState.demo) {
    const utenti = leggi(K_DEMO_UTENTI, []);
    if (utenti.some(u => u.email === email)) throw new Error("Esiste già un account demo con questa email.");
    const utente = {
      id: nuovoId("u"), nome, cognome, email,
      passHash: await hashPassword(password),
      data_registrazione: new Date().toISOString()
    };
    utenti.push(utente); scrivi(K_DEMO_UTENTI, utenti);
    scrivi(K_DEMO_SESSIONE, { userId: utente.id });
    authState.user = { id: utente.id, email: utente.email };
    authState.profile = pulisciProfilo(utente);
    return { profile: authState.profile };
  }

  const sb = getSupabase();
  const { data, error } = await sb.auth.signUp({
    email, password,
    options: { data: { nome, cognome } }
  });
  if (error) throw new Error(messaggioErrore(error));
  if (!data.session) return { needsConfirm: true, email };
  authState.user = data.user;
  authState.profile = await caricaProfilo(data.user);
  return { profile: authState.profile };
}

export async function esci() {
  if (authState.demo) {
    localStorage.removeItem(K_DEMO_SESSIONE);
  } else {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
  }
  authState.user = null;
  authState.profile = null;
}

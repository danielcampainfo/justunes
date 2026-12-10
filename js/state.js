/* Stato condiviso tra i moduli (evita dipendenze circolari).
 * Le preferenze dell'utente restano nel browser, separate dall'account. */
const K_PREF = "justunes.prefs.v1";

function leggiPreferenze() {
  try { return JSON.parse(localStorage.getItem(K_PREF) || "{}") || {}; } catch { return {}; }
}
const preferenze = leggiPreferenze();
// La vecchia modalità "solo senza pubblicità" non esiste più: tutto il
// catalogo è ad-free, quindi la preferenza salvata viene rimossa.
if ("adFreeOnly" in preferenze) {
  delete preferenze.adFreeOnly;
  try { localStorage.setItem(K_PREF, JSON.stringify(preferenze)); } catch { /* storage bloccato */ }
}

export const state = {
  current: null,        // brano in riproduzione (oggetto dal JSON)
  playing: false,
  repeat: "off",       // off | all | one
  shuffle: !!preferenze.shuffle,
  libFilter: "playlist" // filtro della libreria: playlist | artisti | brani
};

/** Salva una preferenza in localStorage senza interrompere l'app se lo storage è bloccato. */
export function savePref(name, value) {
  try {
    const p = leggiPreferenze();
    p[name] = value;
    localStorage.setItem(K_PREF, JSON.stringify(p));
  } catch { /* storage pieno o bloccato */ }
}

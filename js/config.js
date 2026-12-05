/* Configurazione: Supabase, file dati (entità del database) e nomi dei campi.
 * I dati in data/*.json sono l'esportazione statica delle tabelle relazionali
 * descritte in supabase/schema.sql. Le chiavi esterne usano "*_id".
 * L'accesso al database passa da js/data.js e js/auth.js. */

/* ------------------------------------------------------------------
 * SUPABASE
 * 1. Crea un progetto su https://supabase.com
 * 2. Esegui supabase/schema.sql e supabase/seed.sql nel SQL Editor
 * 3. Settings → API → copia Project URL e anon public key qui sotto
 *
 * L'anon key è pubblica: la sicurezza dei dati è garantita dalle policy
 * RLS nel file schema.sql. Non mettere mai qui la service_role key.
 * Se lasci i segnaposto l'app parte in MODALITÀ DEMO locale.
 * ------------------------------------------------------------------ */
export const SUPABASE_URL = "https://xxsxgzqarvbpnrorqvcz.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_MvU92DlHV675VWBL1dqbiw_tZQQYSbT";

export const supabaseConfigurato = Boolean(
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(SUPABASE_URL.trim()) &&
  SUPABASE_ANON_KEY.trim().length > 40 &&
  !/INCOLLA_QUI/i.test(SUPABASE_ANON_KEY)
);

export const CONFIG = {
  /* una entità per file (i nomi corrispondono alle tabelle) */
  files: {
    artisti:            "data/artisti.json",
    artisti_solisti:    "data/artisti_solisti.json",
    artisti_gruppi:     "data/artisti_gruppi.json",
    generi:             "data/generi.json",
    etichette:          "data/etichette.json",
    album:              "data/album.json",
    brani:              "data/brani.json",
    featuring:          "data/featuring.json",
    contratti:          "data/contratti.json",
    piani:              "data/piani.json",
    utenti:             "data/utenti.json",
    dispositivi:        "data/dispositivi.json",
    playlist:           "data/playlist.json",
    playlist_brani:     "data/playlist_brani.json",
    preferiti:          "data/preferiti.json",
    segue:              "data/segue.json",
    ascolti:            "data/ascolti.json",
    recensioni:         "data/recensioni.json"
  },
  /* nomi dei campi usati dall'app (adattabili allo schema senza toccare le view) */
  campi: {
    artista:  { id: "id", nome: "nome", bio: "bio", paese: "paese", foto: "foto", tipo: "tipo" },
    brano:    { id: "id", titolo: "titolo", artista: "artista_id", durata: "durata_s", genere: "genere_id",
                album: "album_id", anno: "anno", file: "file", youtube: "youtube_id", audius: "audius_id",
                copertina: "copertina", numero: "numero_traccia", esplicito: "esplicito", bpm: "bpm" },
    album:    { id: "id", titolo: "titolo", artista: "artista_id", anno: "anno", tipo: "tipo", copertina: "copertina", etichetta: "etichetta_id" },
    genere:   { id: "id", nome: "nome", descrizione: "descrizione", colore: "colore" },
    etichetta:{ id: "id", nome: "nome", paese: "paese", anno: "anno_fondazione" },
    playlist: { id: "id", nome: "nome", descrizione: "descrizione", brani: "brani_ids", copertina: "copertina", pubblica: "pubblica", data: "data_creazione", utente: "utente_id" },
    playlistBrano: { playlist: "playlist_id", brano: "brano_id", posizione: "posizione", data: "data_aggiunta" },
    utente:   { id: "id", nome: "nome", cognome: "cognome", email: "email", data: "data_registrazione", avatar: "avatar_url" },
    piano:    { id: "id", nome: "nome", prezzo: "prezzo_mensile", limite: "limite_playlist", qualita: "qualita_audio", pubblicita: "pubblicita" }
  },
  artistaIgnoto: "ignoto",   // eventuale artista segnaposto: per questi brani non si cercano copertine online
  utenteCorrente: "u1",      // utente demo (senza login, dati salvati nel browser)
  durataPredefinita: 180     // secondi, usata solo se la durata non è nota
};

export const B = CONFIG.campi.brano;
export const A = CONFIG.campi.artista;
export const P = CONFIG.campi.playlist;
export const AL = CONFIG.campi.album;
export const G = CONFIG.campi.genere;
export const E = CONFIG.campi.etichetta;

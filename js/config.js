/* Configurazione: file dati (entità del database) e nomi dei campi.
 * I dati in data/*.json sono l'esportazione statica delle tabelle relazionali
 * descritte in database/schema.sql. Le chiavi esterne usano "*_id".
 * L'API di accesso ai dati è in js/api.js. */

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
                album: "album_id", anno: "anno", file: "file", copertina: "copertina", numero: "numero_traccia", esplicito: "esplicito", bpm: "bpm" },
    album:    { id: "id", titolo: "titolo", artista: "artista_id", anno: "anno", tipo: "tipo", copertina: "copertina", etichetta: "etichetta_id" },
    genere:   { id: "id", nome: "nome", descrizione: "descrizione", colore: "colore" },
    etichetta:{ id: "id", nome: "nome", paese: "paese", anno: "anno_fondazione" },
    playlist: { id: "id", nome: "nome", descrizione: "descrizione", brani: "brani_ids", copertina: "copertina", pubblica: "pubblica", data: "data_creazione", utente: "utente_id" },
    playlistBrano: { playlist: "playlist_id", brano: "brano_id", posizione: "posizione", data: "data_aggiunta" },
    utente:   { id: "id", username: "username", email: "email", piano: "piano_id", data: "data_registrazione", avatar: "avatar" },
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

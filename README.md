# JusTunes

Player musicale in stile vintage (vanilla JS, PWA installabile) con catalogo su **Supabase**, account utente e tre sorgenti audio:

1. **MP3 locali** nella cartella `audio/` — nessun annuncio;
2. **stream Audius** — nessun annuncio;
3. **YouTube in solo audio** — solo per i brani non disponibili altrove; il video resta nascosto.

La grafica riprende il progetto originale: palette vinile, sidebar, pannello artista e giradischi a tutto schermo con la copertina del brano che gira sul disco.

**Demo online:** <https://danielcampainfo.github.io/justunes/> — già collegata al database Supabase; registrati per creare il tuo account.

> **Stato di questa copia:** è collegata al progetto Supabase `JusTunes`. Registrazione, login, preferiti e catalogo usano il database reale. La modalità demo si attiva solo se le chiavi in `js/config.js` vengono rimosse.

---

## Avvio rapido

Con le chiavi Supabase già presenti in `js/config.js`, l'app usa il database reale. Se le rimuovi, funziona lo stesso in modalità demo: al primo avvio puoi creare un account locale di prova e il catalogo viene letto dai JSON in `data/`.

Serve un piccolo server perché i browser bloccano `fetch` da `file://`:

```bash
python -m http.server 8765
```

Apri <http://localhost:8765>. Crea un account: la sessione e i preferiti restano in quel browser.

> Usa `localhost`, non `127.0.0.1`: quando la pagina è servita da un indirizzo IP, YouTube può rifiutare l'incorporamento dei video. Con `localhost` (e sul sito pubblicato) il player funziona regolarmente.

## Collegare Supabase (database reale)

### 1. Crea il progetto

1. Vai su <https://supabase.com> e crea un progetto (piano gratuito).
2. Apri **SQL Editor**.

### 2. Crea le tabelle e carica il catalogo

Per un progetto nuovo esegui i file in quest'ordine:

1. `supabase/schema.sql` — tabelle, relazioni, indici, trigger del profilo e policy RLS.
2. `supabase/seed.sql` — catalogo completo: **88 brani**, 59 artisti, 47 album, 6 playlist, 114 righe in `playlist_brani`, 10 generi e 6 etichette.

Lo script è pensato per un progetto nuovo. Se lo riesegui su un progetto già popolato, le righe esistenti non vengono duplicate (`on conflict do nothing`).

Se il progetto è già installato con il catalogo precedente (49 brani), esegui invece:

- `supabase/aggiungi-catalogo-2026.sql` — aggiunge la colonna `audius_id`, i nuovi generi/etichette/artisti/album, le 15 tracce di Neffa, le 14 hit e i 10 brani Audius. Non tocca gli account.

> **Se compare l'errore** `column "id" referenced in foreign key constraint does not exist`, nel progetto Supabase sono rimaste tabelle create a metà da un tentativo precedente. Esegui `supabase/installa-da-zero.sql`: elimina solo le tabelle JusTunes e reinstalla schema e catalogo da zero (gli account di `auth.users` non vengono toccati).

### 3. Copia le chiavi API

In Supabase: **Project Settings → API**.

- **Project URL**: `https://xxxxxxxx.supabase.co`
- **anon public key**: la chiave pubblica (JWT che inizia con `eyJ...` oppure la chiave *publishable* che inizia con `sb_publishable_...`)

Apri `js/config.js` e sostituisci i segnaposto:

```js
export const SUPABASE_URL = "https://xxxxxxxx.supabase.co";
export const SUPABASE_ANON_KEY = "eyJ... oppure sb_publishable_...";
```

L'anon key è pubblica per design: la protezione dei dati è affidata alle policy **RLS** di `schema.sql`. **Non inserire mai la `service_role` key** nel frontend.

### 4. Imposta l'accesso

In Supabase: **Authentication → Providers → Email**.

- Per un accesso immediato dopo la registrazione, disattiva **Confirm email** (in sviluppo è comodo; in produzione puoi tenerlo attivo).
- Se lasci la conferma attiva, dopo la registrazione l'app mostra il messaggio «controlla la tua email»; l'utente dovrà confermare l'indirizzo prima di accedere.
- La sessione Supabase viene salvata nel browser: alla riapertura l'app non richiede di nuovo la password.

Al primo login l'app legge il profilo dalla tabella `utenti`; il trigger `handle_new_user` lo crea automaticamente da `auth.users` usando nome e cognome passati in registrazione.

### 5. Ricarica l'app

Da questo momento:

- il catalogo viene letto da Supabase;
- preferiti e playlist appartengono all'account;
- i brani aggiunti con «Aggiungi» finiscono nel catalogo condiviso;
- in caso di errore di rete l'app lo segnala, senza perdere la sessione.

---

## Come funziona il catalogo

| Tabella | Uso nell'app |
| --- | --- |
| `utenti` | profilo collegato a `auth.users` (nome, cognome, email, avatar) |
| `artisti` | artisti, biografia, paese, tipo |
| `generi` | generi musicali |
| `etichette` | etichette discografiche |
| `album` | album/singoli, collegati ad artista ed etichetta |
| `brani` | catalogo: YouTube, Audius, MP3 locale, durata, anno, copertina |
| `playlist` | playlist pubbliche o private, con proprietario |
| `playlist_brani` | relazione N:M playlist ↔ brani, con posizione |
| `interpreta` | relazione N:M brani ↔ artisti (featuring) |
| `preferiti` | relazione N:M utenti ↔ brani |
| `segue` | utenti ↔ artisti seguiti |
| `salva` | utenti ↔ playlist salvate |
| `ascolti` | storico ascolti (base per classifiche) |
| `recensioni` | voti e recensioni degli utenti |

### Campi principali di `brani`

- `url_file_audio` → `file` nell'app: percorso MP3 locale (es. `audio/All_Mine.mp3`). Ha la priorità.
- `audius_id`: ID della traccia Audius; lo stream è `https://api.audius.co/v1/tracks/<id>/stream?app_name=JusTunes`.
- `youtube_id`: ID video YouTube di 11 caratteri, usato solo se non ci sono MP3 o Audius.
- `durata_secondi`, `anno_pubblicazione`: metadati.
- `copertina`: se vuota, l'app usa la miniatura YouTube `https://i.ytimg.com/vi/<id>/mqdefault.jpg` (16:9, senza bande nere) oppure una sfumatura generata.
- `creato_da`: utente che ha aggiunto il brano con il form.

### Catalogo 2026

Il catalogo attuale contiene:

- **88 brani**, 59 artisti, 47 album, 6 playlist;
- l'album **«Neffa e i Messaggeri della Dopa»** (1996, 15 tracce);
- **14 hit del momento** (snapshot della classifica Spotify Italia del 2 dicembre 2026, fonte kworb);
- **10 brani Audius** selezionati tra i trending, riproducibili senza pubblicità;
- **30 brani senza pubblicità** in totale: 20 MP3 locali + 10 Audius;
- **58 brani disponibili solo su YouTube**.

Le hit sono uno snapshot statico, non una classifica aggiornata automaticamente. Per aggiornarle basta modificare `data/brani.json` e `data/playlist_brani.json` (o il database) e incrementare la versione del service worker.

## Senza pubblicità: come funziona

Il player sceglie la sorgente in questo ordine:

1. **MP3 locale** (`url_file_audio`);
2. **stream Audius** (`audius_id`);
3. **YouTube in solo audio** (`youtube_id`).

La sorgente tecnica non viene mostrata accanto ai brani: le righe del catalogo riportano solo titolo, artista, genere, anno e durata. La schermata a tutto schermo mostra genere e anno; il link **Apri su YouTube** compare soltanto come ultimo fallback, se il brano non può essere riprodotto nell'app.

Se una sorgente audio fallisce, il player passa automaticamente alla successiva (MP3 → Audius → YouTube) senza simulare la riproduzione. Il player YouTube è nascosto: l'audio continua, ma sullo schermo si vede solo il vinile con la copertina.

Dove trovare i brani senza pubblicità:

- la sezione **Senza pubblicità** in home;
- la playlist **Senza pubblicità** (`#/playlist/p6`);
- il filtro **Solo senza pubblicità** nei risultati di ricerca;
- la **modalità senza pubblicità** nel Profilo o dal pulsante in home: nasconde i 58 brani solo YouTube e lascia in catalogo i 30 MP3/Audius. La scelta resta salvata nel browser.

### Riproduzione a schermo spento

I brani **MP3 locali** e gli stream **Audius** usano l'elemento audio del browser, quindi continuano con lo schermo bloccato e mostrano i controlli nella schermata di blocco (Media Session: titolo, artista, copertina, play/pausa, avanti/indietro, seek). Su iPhone viene impostata anche `navigator.audioSession.type = "playback"`.

I brani disponibili **solo su YouTube** usano il player ufficiale incorporato: per limiti di YouTube/iframe possono fermarsi quando il telefono si blocca. In quel caso la schermata brano mostra **Continua in background senza pubblicità**: attiva la modalità senza pubblicità e passa a un brano MP3/Audius, così la musica non si interrompe. Non è possibile far continuare lo stesso video YouTube in background senza usare l'app YouTube o Premium.

> **Limite di YouTube:** gli annunci sono inseriti da YouTube nel suo player. JusTunes non può rimuoverli legalmente. Per i 58 brani disponibili solo su YouTube restano possibili pre-roll/mid-roll. Le mitigazioni sono **Brave Shields** o **YouTube Premium**, non una funzione dell'app. La modalità senza pubblicità elimina il problema usando solo MP3 e Audius.

## Dati salvati, profilo e Supabase

La pagina **Profilo e dati** (`#/profilo`, raggiungibile dalla sidebar o dal menu utente) mostra:

- nome, email, data di registrazione e ID dell'account;
- numero di preferiti, playlist visibili, brani in catalogo e brani senza pubblicità;
- le **preferenze di riproduzione**: modalità senza pubblicità e spiegazione della riproduzione a schermo spento;
- i link diretti alla Dashboard Supabase;
- query SQL copiabili per vedere i propri dati.

### Dove sono i dati su Supabase

Apri la Dashboard del progetto e usa queste sezioni:

| Cosa | Dove |
| --- | --- |
| Account registrati (email, data, ultimo accesso) | **Authentication → Users** |
| Profilo (nome, cognome, avatar) | **Table Editor → `utenti`** |
| Preferiti | **Table Editor → `preferiti`** |
| Playlist e brani delle playlist | **Table Editor → `playlist`, `playlist_brani`** |
| Catalogo | **Table Editor → `brani`, `artisti`, `album`, `generi`** |
| Query personalizzate | **SQL Editor** |

Le policy RLS mostrano a ogni utente solo le proprie righe personali; il catalogo è pubblico in lettura. La chiave `publishable` nel frontend è prevista: la sicurezza non dipende dal nasconderla.

In **modalità demo** (chiavi Supabase rimosse) account, preferiti e playlist restano nel `localStorage` del browser e non compaiono nella Dashboard.

## Schema ER e schema logico

Immagini pronte per la documentazione:

- **Schema ER concettuale:** [`docs/schema-er.png`](docs/schema-er.png) · [`docs/schema-er.svg`](docs/schema-er.svg)
- **Schema logico completo:** [`docs/schema-logico.png`](docs/schema-logico.png) · [`docs/schema-logico.svg`](docs/schema-logico.svg)

Lo schema logico mostra tutte le **14 tabelle**, le colonne, i tipi, le chiavi primarie (`PK`) e le chiavi esterne (`FK`), con le relazioni in notazione crow's foot. Lo schema ER mostra le 7 entità principali e le 14 relazioni, con le cardinalità.

I sorgenti modificabili sono `docs/schema-er.mmd` e `docs/schema-logico.mmd` (Mermaid). Per rigenerare le immagini puoi incollarli in <https://mermaid.live> e esportare PNG/SVG. Le immagini in `docs/` aggiungono titolo, legenda e sfondo vintage al diagramma Mermaid.

### Riprodurre lo schema su buildER

1. Apri <https://signortynam.github.io/buildER/>.
2. Scegli **Importa SQL (.sql)** e carica `supabase/schema-buildER.sql`.
3. Seleziona il dialetto **PostgreSQL**, poi **Analizza codice**.
4. Controlla l'anteprima logica, premi **Avanti** e infine **Importa**.
5. Nella vista **Concettuale** puoi trascinare entità e attributi per sistemare il layout; con **Esporta** salvi PNG, JPEG o SVG.

`schema-buildER.sql` contiene solo i `CREATE TABLE` (la beta di buildER accetta solo quelli). Lo schema completo per Supabase, con indici, trigger e RLS, resta `supabase/schema.sql`.

## Aggiungere un brano da YouTube

1. Accedi.
2. Premi il pulsante **+** nell'header.
3. Incolla un link `youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…` o `youtube.com/embed/…`.
4. Premi **Compila**: titolo e anteprima vengono letti da YouTube oEmbed.
5. Scegli artista, genere e anno; salva.

Il brano viene salvato in Supabase se configurato, altrimenti in `localStorage` (demo). Se il video non è incorporabile, il player lo dice e mostra **Apri su YouTube**; per i brani con MP3 o Audius passa automaticamente all'audio senza pubblicità.

## Struttura

```
index.html                     pagina unica (routing a hash)
manifest.json                  configurazione PWA
sw.js                          service worker (shell offline, cache v13)
css/                           palette, layout, componenti, player, form, auth
js/main.js                     avvio, routing, eventi, PWA
js/config.js                   URL/chiave Supabase e nomi dei campi
js/supabase.js                 client Supabase
js/auth.js                     login, registrazione, sessione, demo locale
js/auth-ui.js                  schermata di accesso e menu utente
js/data.js                     caricamento Supabase/JSON, priorità sorgenti audio
js/views.js                    pagine (home, ricerca, profilo, playlist…)
js/components.js               componenti HTML e badge sorgente
js/player.js                   MP3 → Audius → YouTube, coda e ripresa
js/store.js                    preferiti per utente e punto di ripresa
js/add-track.js                form di import da YouTube
data/*.json                    catalogo demo (88 brani)
supabase/schema.sql            schema completo Supabase
supabase/seed.sql              catalogo completo (88 brani)
supabase/aggiungi-catalogo-2026.sql  migrazione per un DB già installato
supabase/installa-da-zero.sql  reinstallazione completa
supabase/schema-buildER.sql    solo CREATE TABLE, per buildER
docs/schema-er.*               immagine e sorgente Mermaid dello schema ER
docs/schema-logico.*           immagine e sorgente Mermaid dello schema logico
scripts/                       generatori dei dati e del catalogo
audio/                         MP3 locali (senza pubblicità)
img/covers/                    copertine personalizzate
```

## Pagine

- **Home**: tessere, playlist, artisti, brani popolari, sezione Senza pubblicità e catalogo.
- **Artisti** e dettaglio artista.
- **Playlist** e dettaglio playlist.
- **Ricerca** per brano, artista, playlist e genere, con filtro senza pubblicità.
- **Preferiti** dell'account.
- **Profilo e dati**: riepilogo account, statistiche, preferenze di riproduzione, link alla Dashboard Supabase e query SQL.
- **Libreria** (sidebar; su telefono è una tab).
- **Aggiungi brano** da YouTube.
- **Giradischi**: schermata a tutto schermo con il vinile e la copertina che gira, cuore dei preferiti e scelta **Riproduzione: Normale / Casuale**, con frecce dritte per Normale e incrociate per Casuale.

## Deploy

### GitHub Pages

1. Carica il contenuto della cartella in una repository pubblica.
2. **Settings → Pages** → *Deploy from a branch* → `main` / root.
3. Apri l'URL generato. Aggiungi quel dominio in Supabase → **Authentication → URL Configuration** (Site URL e Redirect URLs).

Dopo un aggiornamento del codice, il service worker passa alla cache `justunes-v13`. Se il browser mostra ancora la versione vecchia, ricarica con Ctrl+F5 o svuota la cache del sito.

### Altri host statici

Netlify, Vercel, Cloudflare Pages o qualsiasi hosting statico: non serve un backend, Supabase è chiamato direttamente dal browser.

## Risoluzione dei problemi

| Messaggio / problema | Cosa controllare |
| --- | --- |
| «Supabase non è configurato…» / modalità demo | `SUPABASE_URL` e `SUPABASE_ANON_KEY` in `js/config.js`; ricarica con Ctrl+F5 |
| «Errore nel caricamento di "brani"…» | Hai eseguito `supabase/schema.sql` e `supabase/seed.sql`? Il progetto è in pausa? |
| Il catalogo è fermo a 49 brani | Esegui `supabase/aggiungi-catalogo-2026.sql` (o `installa-da-zero.sql`) e ricarica |
| «Impossibile leggere il profilo» | Trigger `handle_new_user` e tabella `utenti`; controlla i log Supabase |
| Audius non parte | Lo stream richiede rete e un ID valido; il player passa a YouTube se disponibile |
| «Questo brano non può essere riprodotto qui» | Il proprietario ha disabilitato la riproduzione incorporata: usa **Apri su YouTube** in Brave |
| L'audio YouTube non parte | Premi play (autoplay bloccato), controlla Shields di Brave, verifica la connessione |
| Login dice «conferma la tua email» | Conferma l'email oppure disattiva *Confirm email* in Supabase (solo sviluppo) |
| Preferito non salvato | RLS `preferiti` e sessione attiva; controlla la console |
| Il profilo non mostra i dati | Sei in modalità demo? I dati demo sono nel `localStorage`, non in Supabase |

## Note

- I 20 MP3 locali e i 10 stream Audius sono senza pubblicità. Gli altri 58 brani usano YouTube in solo audio e possono avere annunci inseriti da YouTube.
- La riproduzione audio dei brani YouTube dipende dalle autorizzazioni del proprietario e dall'area geografica.
- La modalità demo non è pensata per la produzione: password hashate solo localmente e dati nel `localStorage`.
- Usa solo musica di cui hai i diritti o con licenza appropriata.

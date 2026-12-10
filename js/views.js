/* Pagine dell'app: ogni funzione restituisce l'HTML della vista */
import { A, B, P, SUPABASE_URL } from "./config.js";
import { esc } from "./utils.js";
import { icon } from "./icons.js";
import { state } from "./state.js";
import { DB, artistaById, artistaDi, braniDi, braniPlaylist, playlistById, generi, generiDb, genereNome, hasAudio } from "./data.js";
import { favIds } from "./store.js";
import { currentProfile, isDemo } from "./auth.js";
import { localAudioCount, localAudioBytes } from "./local-audio.js";
import { cover, favBtn, trackList, artistCard, playlistCard, trackCard, tile, libRow, favCard, favTile } from "./components.js";

const enc = encodeURIComponent;
const saluto = () => { const h = new Date().getHours(); return h < 12 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera"; };
const bytes = (n) => {
  n = Number(n) || 0;
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
  return (n / (1024 * 1024)).toFixed(1) + " MB";
};

export function home() {
  const brani = DB.brani;
  const tiles = [favTile(), ...DB.playlist.map(p => tile(p, "playlist")), ...brani.map(b => tile(b, "brano"))].slice(0, 6);
  const nome = currentProfile()?.nome;
  const daCompletare = brani.filter(b => !hasAudio(b)).length;
  const boxImport = daCompletare
    ? `<section class="section import-banner"><div class="import-banner-copy">
        <p class="eyebrow">La tua musica</p>
        <h2>Completa il catalogo con i tuoi MP3</h2>
        <p class="page-lead">${daCompletare} brani non hanno ancora un file audio. Scegli i tuoi MP3: JusTunes li abbina ai brani e li riproduce senza pubblicità, anche a schermo spento. I file restano su questo dispositivo e non vengono caricati online.</p>
      </div>
      <button class="btn-primary" type="button" data-import-all>${icon("plus")} Importa i tuoi MP3</button></section>`
    : "";
  return `<h1 class="greeting">${saluto()}${nome ? ", " + esc(nome) : ""}</h1>
    <div class="tiles">${tiles.join("")}</div>
    ${boxImport}
    <section class="section"><div class="section-head"><h2>Playlist per te</h2><a href="#/playlist">Mostra tutto</a></div>
      <div class="cards">${favCard()}${DB.playlist.map(playlistCard).join("")}</div></section>
    <section class="section"><div class="section-head"><h2>I tuoi artisti</h2><a href="#/artisti">Mostra tutto</a></div>
      <div class="cards">${DB.artisti.map(artistCard).join("")}</div></section>
    <section class="section"><div class="section-head"><h2>Brani popolari</h2></div>
      <div class="cards">${brani.slice(0, 8).map(trackCard).join("")}</div></section>
    <section class="section"><div class="section-head"><h2>Tutti i brani</h2></div>${trackList(brani, "home")}</section>`;
}

export function artisti() {
  return `<h1 class="greeting">Artisti</h1><div class="cards">${DB.artisti.map(artistCard).join("")}</div>`;
}

export function artista(id) {
  const a = artistaById(id);
  if (!a) return `<div class="empty">Artista non trovato. <a href="#/artisti"><u>Torna agli artisti</u></a></div>`;
  const l = braniDi(a);
  return `<div class="detail round">${cover(a, "artista")}
      <div><p class="eyebrow">Artista${a[A.paese] ? " · " + esc(a[A.paese]) : ""}</p><h1>${esc(a[A.nome])}</h1><p>${esc(a[A.bio] || "")}</p></div></div>
    ${l.length ? `<div class="actions"><button class="fab" data-playall="artista:${esc(a[A.id])}" aria-label="Riproduci tutto">${icon("play")}</button></div>` : ""}
    <section><div class="section-head"><h2>Brani</h2></div>${trackList(l, "artista:" + a[A.id])}</section>`;
}

export function playlist(id) {
  if (!id) return `<h1 class="greeting">Playlist</h1><div class="cards">${favCard()}${DB.playlist.map(playlistCard).join("")}</div>`;
  const p = playlistById(id);
  if (!p) return `<div class="empty">Playlist non trovata. <a href="#/playlist"><u>Torna alle playlist</u></a></div>`;
  const l = braniPlaylist(p);
  return `<div class="detail">${cover(p, "playlist")}
      <div><p class="eyebrow">Playlist</p><h1>${esc(p[P.nome])}</h1><p>${esc(p[P.descrizione] || "")}</p></div></div>
    ${l.length ? `<div class="actions"><button class="fab" data-playall="playlist:${esc(p[P.id])}" aria-label="Riproduci tutto">${icon("play")}</button></div>` : ""}
    <section>${trackList(l, "playlist:" + p[P.id])}</section>`;
}

const matches = (q, ...vals) => vals.some(v => String(v ?? "").toLowerCase().includes(q));
export function cercaRisultati(q) {
  q = q.toLowerCase();
  return {
    brani: DB.brani.filter(b => matches(q, b[B.titolo], genereNome(b[B.genere]), (artistaDi(b) || {})[A.nome])),
    artisti: DB.artisti.filter(a => matches(q, a[A.nome], a[A.paese])),
    playlist: DB.playlist.filter(p => matches(q, p[P.nome], p[P.descrizione]))
  };
}
export function cerca(q) {
  q = (q || "").trim();
  if (!q) {
    const gen = generi();
    return `<h1 class="greeting">Cerca</h1>` + (gen.length
      ? `<section><div class="section-head"><h2>Sfoglia per genere</h2></div><div class="genres">${gen.map(g =>
        `<a class="genre" style="background:${genreBg(g)}" href="#/cerca/${enc(g)}">${esc(g)}</a>`).join("")}</div></section>`
      : `<div class="empty">Scrivi qualcosa nella barra di ricerca.</div>`);
  }
  const r = cercaRisultati(q);
  const none = (t) => `<div class="empty">${t}</div>`;
  return `<h1 class="greeting" style="font-size:1.8rem">Risultati per “${esc(q)}”</h1>
    <section><div class="section-head"><h2>Brani</h2></div>${r.brani.length ? trackList(r.brani, "cerca:" + q) : none("Nessun brano.")}</section>
    <section class="section"><div class="section-head"><h2>Artisti</h2></div>${r.artisti.length ? `<div class="cards">${r.artisti.map(artistCard).join("")}</div>` : none("Nessun artista.")}</section>
    <section class="section"><div class="section-head"><h2>Playlist</h2></div>${r.playlist.length ? `<div class="cards">${r.playlist.map(playlistCard).join("")}</div>` : none("Nessuna playlist.")}</section>`;
}
const GBG = ["#7f5539", "#9c6644", "#b08968", "#6b4630", "#8a5a3c", "#a47551"];
const genreBg = (g) => GBG[[...g].reduce((s, c) => s + c.charCodeAt(0), 0) % GBG.length];

export function preferiti() {
  const f = favIds(), l = DB.brani.filter(b => f.has(String(b[B.id])));
  return `<div class="detail"><div class="cov fav-cover">${icon("heartfill")}</div>
      <div><small>Playlist</small><h1>I miei preferiti</h1><p>${l.length} ${l.length === 1 ? "brano" : "brani"}</p></div></div>
    ${l.length ? `<div class="actions"><button class="fab" data-playall="preferiti" aria-label="Riproduci tutto">${icon("play")}</button></div>
    <section>${trackList(l, "preferiti")}</section>` : `<div class="empty">Non hai ancora preferiti. Premi il cuore accanto a un brano per aggiungerlo.</div>`}`;
}

export function profilo() {
  const p = currentProfile() || {};
  const nome = [p.nome, p.cognome].filter(Boolean).join(" ").trim() || String(p.email || "").split("@")[0] || "Utente";
  const iniziali = ((p.nome?.[0] || "") + (p.cognome?.[0] || "")).toUpperCase()
    || (p.email?.[0] || "U").toUpperCase();
  const demo = isDemo();
  const f = favIds();
  const playlistVisibili = DB.playlist.filter(x => x[P.pubblica] || !x[P.utente] || String(x[P.utente]) === String(p.id)).length;
  const pronti = DB.brani.filter(hasAudio).length;
  const importati = localAudioCount();
  const spazio = bytes(localAudioBytes());
  const data = p.data_registrazione ? new Date(p.data_registrazione) : null;
  const dataTxt = data && !isNaN(data) ? data.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" }) : "—";
  const ref = (SUPABASE_URL.match(/https:\/\/([a-z0-9-]+)\.supabase\.co/i) || [])[1] || "";
  const dash = ref ? `https://supabase.com/dashboard/project/${ref}` : "https://supabase.com/dashboard";

  const sql = `-- Il tuo profilo
select * from public.utenti where id = auth.uid();

-- I tuoi preferiti
select b.titolo, a.nome as artista, pr.data_aggiunta
from public.preferiti pr
join public.brani b on b.id = pr.brano_id
left join public.artisti a on a.id = b.artista_id
where pr.utente_id = auth.uid()
order by pr.data_aggiunta desc;

-- Le tue playlist
select * from public.playlist where utente_id = auth.uid();`;

  const demoBox = demo
    ? `<div class="auth-demo" style="margin-bottom:18px"><strong>Modalità demo locale</strong><span>Supabase non è configurato: account, preferiti e playlist sono nel <code>localStorage</code> di questo browser. Non compaiono nella Dashboard Supabase.</span></div>`
    : "";

  const fileBox = importati
    ? `Hai <strong>${importati}</strong> ${importati === 1 ? "file importato" : "file importati"} (${spazio}) su questo dispositivo.`
    : "Non hai ancora importato file audio. Puoi aggiungere gli MP3 dei brani che vuoi ascoltare.";

  return `<div class="profile-hero panel">
      <div class="profile-avatar">${esc(iniziali)}</div>
      <div><p class="eyebrow">Profilo</p><h1>${esc(nome)}</h1><p>${esc(p.email || "")}</p>
        <p class="profile-meta">Account creato il ${esc(dataTxt)} · ID <code>${esc(p.id || "—")}</code></p></div>
    </div>
    ${demoBox}
    <div class="profile-stats">
      <a class="panel stat" href="#/preferiti"><strong>${f.size}</strong><span>Preferiti</span></a>
      <a class="panel stat" href="#/playlist"><strong>${playlistVisibili}</strong><span>Playlist visibili</span></a>
      <div class="panel stat"><strong>${DB.brani.length}</strong><span>Brani in catalogo</span></div>
      <div class="panel stat"><strong>${pronti}</strong><span>Pronti all'ascolto</span></div>
    </div>
    <section class="section"><div class="section-head"><h2>La tua musica</h2></div>
      <div class="profile-setting panel">
        <div><strong>File audio sul dispositivo</strong>
          <p>${fileBox} Restano in questo browser e non vengono caricati su Supabase: nessuna pubblicità e riproduzione anche a schermo spento.</p></div>
        <button class="btn-primary" type="button" data-import-all>${icon("plus")} Importa i tuoi MP3</button>
      </div>
      <div class="profile-setting panel">
        <div><strong>Riproduzione a schermo spento</strong>
          <p>I brani con un file sul dispositivo (MP3 del catalogo o file importati) e gli stream Audius continuano in background. Per i brani ancora senza file, importa il tuo MP3: dopo l'importazione si comportano come gli altri.</p></div>
      </div>
    </section>
    <section class="section"><div class="section-head"><h2>Dove sono salvati i dati</h2></div>
      <p class="page-lead">Con Supabase attivo i dati vivono nel database del progetto. Apri la Dashboard, scegli il progetto JusTunes e usa queste sezioni.</p>
      <div class="profile-grid">
        <article class="panel data-card"><h3>1. Account</h3><p><strong>Authentication → Users</strong> elenca gli account registrati (email, data di creazione, ultimo accesso).</p>
          <a class="btn-ghost" href="${dash}/auth/users" target="_blank" rel="noopener">Apri Authentication ${icon("external")}</a></article>
        <article class="panel data-card"><h3>2. Profilo e preferiti</h3><p><strong>Table Editor</strong> → <code>utenti</code> per nome e cognome; <code>preferiti</code> per i cuori; <code>playlist</code> e <code>playlist_brani</code> per le playlist.</p>
          <a class="btn-ghost" href="${dash}/editor" target="_blank" rel="noopener">Apri Table Editor ${icon("external")}</a></article>
        <article class="panel data-card"><h3>3. File audio</h3><p>I file importati restano nel browser (IndexedDB) di questo dispositivo e non passano da Supabase. I brani con MP3 incluso o stream Audius sono già pronti per tutti.</p>
          <button class="btn-ghost" type="button" data-import-all>Importa i tuoi MP3 ${icon("plus")}</button></article>
      </div>
    </section>
    <section class="section"><div class="section-head"><h2>Query SQL di esempio</h2><button class="btn-small" type="button" data-copy="${esc(sql)}">Copia</button></div>
      <pre class="code-block">${esc(sql)}</pre>
      <p class="form-help">Il progetto è <code>${esc(ref || "non configurato")}</code>. La chiave usata dal sito è pubblica; la sicurezza è garantita dalle policy RLS, non dal nascondere la chiave.</p>
    </section>`;
}

/* Libreria: usata nella sidebar e, su telefono, come pagina #/libreria */
export function libraryChips() {
  return [["playlist", "Playlist"], ["artisti", "Artisti"], ["brani", "Brani"]]
    .map(([k, t]) => `<button class="chip${state.libFilter === k ? " active" : ""}" data-lib="${k}">${t}</button>`).join("");
}
export function libraryItems() {
  const f = state.libFilter;
  if (f === "playlist") {
    const fav = libRow({ id: "__preferiti" }, "preferiti");
    return fav + (DB.playlist.length ? DB.playlist.map(i => libRow(i, "playlist")).join("") : "");
  }
  const list = f === "artisti" ? DB.artisti : DB.brani;
  return list.length ? list.map(i => libRow(i, f)).join("") : `<div class="empty" style="margin:8px">Vuoto.</div>`;
}
export function libreria() {
  return `<h1 class="greeting">La tua libreria</h1><div class="chips" style="padding:0 0 12px" id="libChipsPage">${libraryChips()}</div><div class="lib-big" id="libListPage">${libraryItems()}</div>`;
}

/* Pannello destro: info sul brano e sull'artista */
export function rightPanel() {
  const b = state.current;
  const a = b ? artistaDi(b) : DB.artisti[0];
  const rep = state.repeat, on = (x) => x ? " on" : "";
  const player = `<div class="mp3"><div class="mp3-stars"></div>
    ${b ? cover(b, "brano", "mp3-cover") : `<div class="cov mp3-cover mp3-empty">${icon("note")}</div>`}
    <div class="mp3-text">${b ? favBtn(b, "mp3-fav") : ""}<h3>${b ? esc(b[B.titolo]) : "Nessun brano"}</h3><p>${b && a ? esc(a[A.nome]) : "Scegli un brano"}</p></div>
    <div class="mp3-ctl">
      <button class="mp3-btn small${on(rep !== "off")}" data-act="repeat" aria-label="Ripeti: ${rep}">${icon(rep === "one" ? "repeat1" : "repeat")}</button>
      <button class="mp3-btn" data-act="prev" aria-label="Precedente">${icon("prev")}</button>
      <button class="mp3-btn key main" data-act="toggle" aria-label="Riproduci / Pausa">${icon(state.playing ? "pause" : "play")}</button>
      <button class="mp3-btn" data-act="next" aria-label="Successivo">${icon("next")}</button>
      <button class="mp3-btn small${on(state.shuffle)}" data-act="shuffle" aria-label="Casuale">${icon("shuffle")}</button>
    </div></div>
    ${b && !hasAudio(b) ? `<button class="rp-open" type="button" data-import-track="${esc(b[B.id])}">${icon("plus")} Aggiungi il tuo MP3</button>` : ""}`;
  const about = a ? `<div class="rp-about">${cover(a, "artista", "rp-about-img")}
      <div class="rp-about-body"><div class="rp-label">Informazioni sull'artista</div><h4>${esc(a[A.nome])}</h4>
      <p>${esc(a[A.bio] || "")}</p><p>${braniDi(a).length} brani${a[A.paese] ? " · " + esc(a[A.paese]) : ""}</p></div></div>` : "";
  return player + about;
}

/* Aggiunta di un brano al catalogo */
export function aggiungi() {
  const gen = generiDb();
  const artistiOrdinati = [...DB.artisti].sort((a, b) => String(a[A.nome]).localeCompare(String(b[A.nome]), "it"));
  return `<div class="form-page">
    <p class="eyebrow">Catalogo</p>
    <h1 class="greeting">Aggiungi un brano</h1>
    <p class="page-lead">Incolla il link di un video per compilare titolo e copertina. Il brano entra nel catalogo condiviso; per ascoltarlo senza pubblicità aggiungi il tuo file audio dal Profilo o dal pulsante qui sotto.</p>
    <form class="panel form-panel" id="addTrackForm" novalidate>
      <label class="field field-wide"><span>Link del video (solo per i metadati)</span>
        <div class="input-row">
          <input id="ytUrl" type="url" inputmode="url" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off" required>
          <button class="btn-small" id="ytFetch" type="button">Compila</button>
        </div>
      </label>
      <div class="yt-preview" id="ytPreview" hidden>
        <img id="ytThumb" alt="Anteprima del video" loading="lazy">
        <div><strong id="ytPreviewTitle"></strong><small id="ytPreviewChannel"></small></div>
      </div>
      <div class="form-grid">
        <label class="field"><span>Titolo *</span><input id="ytTitle" type="text" placeholder="Titolo del brano" required></label>
        <label class="field"><span>Artista</span><input id="ytArtist" type="text" list="ytArtisti" placeholder="Cerca o scrivi un nuovo artista" autocomplete="off"></label>
        <label class="field"><span>Genere</span><select id="ytGenre"><option value="">— Scegli —</option>${gen.map(g => `<option value="${esc(g.id)}">${esc(g.nome)}</option>`).join("")}</select></label>
        <label class="field"><span>Anno</span><input id="ytYear" type="number" min="1900" max="2100" placeholder="Es. 2024"></label>
      </div>
      <datalist id="ytArtisti">${artistiOrdinati.map(a => `<option value="${esc(a[A.nome])}"></option>`).join("")}</datalist>
      <p class="form-help">Se l'artista non esiste viene creato automaticamente. La durata viene letta dal file audio importato.</p>
      <p class="form-help">JusTunes riproduce file audio importati, MP3 inclusi e stream Audius: nessun annuncio. Il link video serve solo a recuperare titolo e copertina.</p>
      <p class="form-error" id="addError" role="alert" hidden></p>
      <p class="form-ok" id="addOk" role="status" hidden></p>
      <div class="form-actions">
        <button class="btn-primary" id="addSubmit" type="submit">Salva nel catalogo</button>
        <button class="btn-ghost" type="button" data-import-all>${icon("plus")} Importa un MP3</button>
      </div>
    </form>
  </div>`;
}

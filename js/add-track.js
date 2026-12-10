/* Form per aggiungere un brano al catalogo (metadati dal link YouTube). */
import { $ } from "./utils.js";
import { DB, aggiungiBrano } from "./data.js";
import { A, B } from "./config.js";

let timer;

const videoId = (valore) => {
  const s = String(valore || "").trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\./, "").replace(/^music\./, "");
    if (host === "youtu.be") return (u.pathname.split("/")[1] || "").slice(0, 11);
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
      const m = u.pathname.match(/\/(?:embed|shorts|live|v)\/([\w-]{11})/);
      if (m) return m[1];
    }
  } catch { /* non è un URL */ }
  return "";
};

const messaggioOembed = async (id) => {
  const watch = "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
  const urls = [
    "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(watch),
    "https://noembed.com/embed?url=" + encodeURIComponent(watch)
  ];
  for (const url of urls) {
    try {
      const r = await fetch(url, { mode: "cors" });
      if (!r.ok) continue;
      const d = await r.json();
      if (d?.title) return { titolo: d.title, canale: d.author_name || "" };
    } catch { /* prova il prossimo */ }
  }
  return null;
};

function aggiornaLinkRicerca() {
  const link = $("#ytSearchLink");
  if (!link) return;
  const q = [$("#ytTitle")?.value, $("#ytArtist")?.value].filter(Boolean).join(" ").trim() || "musica";
  link.href = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
}

async function mostraAnteprima() {
  const box = $("#ytPreview"), thumb = $("#ytThumb"), titolo = $("#ytPreviewTitle"), canale = $("#ytPreviewChannel");
  if (!box) return;
  const id = videoId($("#ytUrl")?.value);
  if (!id) { box.hidden = true; return; }
  box.hidden = false; box.classList.add("is-loading");
  thumb.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  titolo.textContent = "Video YouTube";
  canale.textContent = id;
  const meta = await messaggioOembed(id);
  if (!box.isConnected) return;
  box.classList.remove("is-loading");
  if (meta) {
    titolo.textContent = meta.titolo;
    canale.textContent = meta.canale || "YouTube";
    if (!$("#ytTitle").value.trim()) $("#ytTitle").value = meta.titolo;
    aggiornaLinkRicerca();
  }
}

function errore(msg) {
  const box = $("#addError"), ok = $("#addOk");
  if (!box) return;
  box.textContent = msg; box.hidden = false; if (ok) ok.hidden = true;
}

async function invia(form) {
  const btn = $("#addSubmit");
  if (!btn || btn.disabled) return;
  const id = videoId($("#ytUrl").value);
  const titolo = $("#ytTitle").value.trim();
  if (!id) return errore("Incolla un link YouTube valido (watch, youtu.be, shorts o embed).");
  if (!titolo) return errore("Inserisci il titolo del brano.");

  const artistaNome = $("#ytArtist").value.trim();
  const esistente = artistaNome
    ? DB.artisti.find(a => String(a[A.nome]).toLowerCase() === artistaNome.toLowerCase())
    : null;
  const anno = $("#ytYear").value ? Number($("#ytYear").value) : null;
  const genereId = $("#ytGenre").value || "";

  btn.disabled = true; btn.textContent = "Salvataggio…";
  try {
    const b = await aggiungiBrano({
      titolo, youtubeId: id, artistaId: esistente?.[A.id] || "", artistaNome,
      genereId, anno
    });
    const ok = $("#addOk");
    ok.textContent = "Brano salvato nel catalogo. Importa il tuo MP3 per ascoltarlo.";
    ok.hidden = false;
    const err = $("#addError"); if (err) err.hidden = true;
    setTimeout(() => {
      const a = b[B.artista] ? DB.artisti.find(x => x[A.id] === b[B.artista]) : null;
      location.hash = a ? "#/artista/" + encodeURIComponent(a[A.id]) : "#/";
    }, 700);
  } catch (ex) {
    errore(ex?.message || "Impossibile salvare il brano.");
    btn.disabled = false; btn.textContent = "Salva nel catalogo";
  }
}

/** Da chiamare una sola volta all'avvio: funziona anche quando il router ricrea il form. */
export function initAddTrack() {
  document.addEventListener("click", (e) => {
    if (e.target.closest("#ytFetch")) mostraAnteprima();
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "ytUrl") {
      const box = $("#addError"); if (box) box.hidden = true;
      clearTimeout(timer);
      timer = setTimeout(mostraAnteprima, 450);
    }
    if (e.target.id === "ytTitle" || e.target.id === "ytArtist") {
      const box = $("#addError"); if (box) box.hidden = true;
      aggiornaLinkRicerca();
    }
  });
  document.addEventListener("submit", (e) => {
    if (e.target.id !== "addTrackForm") return;
    e.preventDefault();
    invia(e.target);
  });
}

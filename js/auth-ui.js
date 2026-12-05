/* Interfaccia di accesso, registrazione e menu utente. */
import { $, $$, esc } from "./utils.js";
import { icon } from "./icons.js";
import { isDemo, accedi, registrati, esci } from "./auth.js";

const auth = $("#auth"), boot = $("#boot"), app = $("#app");
let onAuthenticated = null;
let mode = "login";

const errBox = $("#authError"), okBox = $("#authOk"), submit = $("#authSubmit");
const title = $("#authTitle"), sub = $("#authSub");

function setMode(nuovo) {
  mode = nuovo;
  $$(".auth-tab").forEach(b => {
    const on = b.dataset.authMode === mode;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", String(on));
  });
  $("#authNames").hidden = mode !== "signup";
  $("#authNome").required = mode === "signup";
  $("#authCognome").required = mode === "signup";
  $("#authPassword").autocomplete = mode === "signup" ? "new-password" : "current-password";
  submit.textContent = mode === "signup" ? "Crea account" : "Accedi";
  title.textContent = mode === "signup" ? "Crea il tuo account" : "Bentornato";
  sub.textContent = mode === "signup"
    ? "Bastano pochi secondi: poi la musica è tua."
    : "Accedi per ritrovare i tuoi preferiti e le tue playlist.";
  errBox.hidden = true; okBox.hidden = true;
}

function mostraErrore(msg) {
  errBox.textContent = msg; errBox.hidden = false; okBox.hidden = true;
}
function mostraOk(msg) {
  okBox.textContent = msg; okBox.hidden = false; errBox.hidden = true;
}
function busy(v) {
  submit.disabled = v;
  submit.textContent = v ? "Attendi…" : (mode === "signup" ? "Crea account" : "Accedi");
}

export function initAuthUI(opts = {}) {
  onAuthenticated = opts.onAuthenticated || (() => {});
  $("#authEye").innerHTML = icon("eye");
  $("#btnAdd").innerHTML = icon("plus");
  $("#btnLogout").innerHTML = icon("logout") + "<span>Esci dall'account</span>";
  $("#userProfileLink").innerHTML = icon("user") + "<span>Profilo e dati</span>";

  if (isDemo()) {
    $("#authDemo").hidden = false;
    $("#authNote").textContent = "Stai usando la modalità demo locale: crea un account di prova per vedere il flusso completo. I dati restano in questo browser.";
  } else {
    $("#authNote").textContent = "Se hai già un account, la sessione resta attiva: non ti verrà chiesto di accedere a ogni visita.";
  }

  $$(".auth-tab").forEach(b => b.addEventListener("click", () => setMode(b.dataset.authMode)));

  $("#authEye").addEventListener("click", () => {
    const p = $("#authPassword"), show = p.type === "password";
    p.type = show ? "text" : "password";
    $("#authEye").setAttribute("aria-label", show ? "Nascondi password" : "Mostra password");
    $("#authEye").classList.toggle("on", show);
  });

  $("#authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    errBox.hidden = true; okBox.hidden = true;
    const email = $("#authEmail").value.trim();
    const password = $("#authPassword").value;
    if (!email) return mostraErrore("Inserisci la tua email.");
    if (!password) return mostraErrore("Inserisci la password.");
    busy(true);
    try {
      if (mode === "signup") {
        const r = await registrati({
          nome: $("#authNome").value, cognome: $("#authCognome").value, email, password
        });
        if (r.needsConfirm) {
          setMode("login");
          $("#authEmail").value = email;
          $("#authPassword").value = "";
          mostraOk("Account creato! Controlla la tua email e conferma l'indirizzo, poi accedi.");
          return;
        }
        mostraOk("Account creato. Benvenuto su JusTunes!");
        setTimeout(() => onAuthenticated(r.profile), 250);
      } else {
        const r = await accedi(email, password);
        mostraOk("Accesso eseguito. Buon ascolto!");
        setTimeout(() => onAuthenticated(r.profile), 200);
      }
    } catch (ex) {
      mostraErrore(ex?.message || "Operazione non riuscita. Riprova.");
    } finally {
      busy(false);
    }
  });

  $("#authEmail").addEventListener("input", () => { errBox.hidden = true; });
  $("#authPassword").addEventListener("input", () => { errBox.hidden = true; });

  /* menu utente */
  $("#userBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    const pop = $("#userPop"), open = pop.hidden;
    pop.hidden = !open;
    $("#userBtn").setAttribute("aria-expanded", String(open));
  });
  $("#userProfileLink").addEventListener("click", () => {
    $("#userPop").hidden = true;
    $("#userBtn").setAttribute("aria-expanded", "false");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#userMenu")) {
      $("#userPop").hidden = true;
      $("#userBtn").setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { $("#userPop").hidden = true; $("#userBtn").setAttribute("aria-expanded", "false"); }
  });
  $("#btnLogout").addEventListener("click", async () => {
    try { await esci(); } finally { location.hash = "#/"; location.reload(); }
  });

  setMode("login");
}

export function setUserUI(profile) {
  const nome = [profile?.nome, profile?.cognome].filter(Boolean).join(" ").trim();
  const iniziali = ((profile?.nome?.[0] || "") + (profile?.cognome?.[0] || "")).toUpperCase()
    || (profile?.email?.[0] || "U").toUpperCase();
  const display = nome || profile?.email?.split("@")[0] || "Utente";
  $("#userAvatar").textContent = iniziali;
  $("#userPopAvatar").textContent = iniziali;
  $("#userName").textContent = display;
  $("#userPopName").textContent = display;
  $("#userPopEmail").textContent = profile?.email || "";
  $("#userMenu").hidden = false;
  $("#btnAdd").hidden = false;
}

export function showAuth(message = "") {
  app.hidden = true;
  boot.hidden = true;
  auth.hidden = false;
  $("#userMenu").hidden = true;
  if (message) mostraErrore(message);
  setTimeout(() => $("#authEmail").focus(), 80);
}

export function hideAuth() {
  auth.hidden = true;
  app.hidden = false;
  $("#userMenu").hidden = false;
  setTimeout(() => $("#main").focus(), 80);
}

export function hideBoot() { boot.hidden = true; }

export function showBootError(message) {
  boot.hidden = false;
  app.hidden = true;
  boot.innerHTML = `<div class="boot-error"><strong>Ops, qualcosa non va.</strong><p>${esc(message)}</p><button class="auth-submit" type="button" id="bootRetry">Riprova</button></div>`;
  $("#bootRetry").addEventListener("click", () => location.reload());
}

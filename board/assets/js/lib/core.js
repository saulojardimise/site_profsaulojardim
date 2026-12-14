// ============================================================
// CORE — funções usadas por todas as telas do Board.
// ============================================================
import { APP_NAME } from "../config.js";
import { DEMO, fb } from "./firebase.js";
import { ehProfessor } from "../../../../assets/js/lib/auth.js";

/** Todos os Boards são do professor do site (ele pode entrar por mais de um e-mail). */
export const DONO = "professor";

export { APP_NAME, DEMO };

const params = new URLSearchParams(location.search);
export const param = (k) => params.get(k);

/** Aberto dentro de outro site (iframe) ou com ?embed=1: sem cabeçalho e rodapé. */
export const EMBED = params.get("embed") === "1" || (() => { try { return window.self !== window.top; } catch { return true; } })();

// localStorage pode falhar (aba anônima, iframe bloqueado…)
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const icon = (id) => `<svg aria-hidden="true"><use href="assets/icons/sprite.svg#${id}"/></svg>`;
export const setTitle = (t) => { document.title = t ? `${t} · ${APP_NAME}` : APP_NAME; };

/** Avisa o site que incorporou o Board (iframe) do que aconteceu. Não manda nada pessoal. */
export function avisarSite(evento, dados = {}) {
  if (window.parent === window) return;
  try { window.parent.postMessage({ origem: "board", evento, ...dados }, "*"); } catch {}
}

/** Endereço público de uma tela do Board (para links e iframes). */
export function enderecoDe(pagina, query = {}) {
  const u = new URL(pagina, location.href);
  u.search = new URLSearchParams(query).toString();
  u.hash = "";
  return u.href;
}

// ---------- Usuário ----------
const DEMO_PROF = { id: "demo-prof", nome: "Professor(a) de teste", email: "", anonimo: false };

/** Usuário logado agora (ou null). professor = entrou com Google (não anônimo). */
export async function usuario() {
  if (DEMO) return store.get("demo_logado") ? DEMO_PROF : null;
  const { auth } = await fb();
  const u = auth.currentUser;
  if (!u) return null;
  const prof = ehProfessor(u);
  // quem não é o professor entra como "aluno" (anonimo: true para o Board)
  return { id: prof ? DONO : u.uid, nome: u.displayName || "", email: u.email || "", foto: u.photoURL || "", anonimo: !prof };
}

export async function entrarComGoogle() {
  if (DEMO) { store.set("demo_logado", "1"); return DEMO_PROF; }
  const { auth, A } = await fb();
  const prov = new A.GoogleAuthProvider();
  prov.setCustomParameters({ prompt: "select_account" });
  await A.signInWithPopup(auth, prov);
  return usuario();
}

/** Aluno: entra sem senha (só se ainda não houver ninguém logado neste navegador). */
export async function garantirLogin() {
  if (DEMO) return { id: "demo-aluno", anonimo: true };
  const { auth } = await fb();
  // sem login anônimo: o aluno precisa entrar na Área do aluno com o e-mail institucional
  if (!auth.currentUser) throw Object.assign(new Error("login"), { code: "board/login-necessario" });
  return usuario();
}

export async function sair() {
  if (DEMO) store.del("demo_logado");
  else await (await fb()).auth.signOut();
  location.replace("../index.html");
}

// ---------- Avisos na tela ----------
let toastTimer;
export function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}

export function friendlyError(err) {
  const code = String(err?.code || "");
  const m = (err?.message || String(err || "")).toLowerCase();
  const map = {
    "auth/popup-closed-by-user": "A janela de login foi fechada antes de terminar.",
    "auth/popup-blocked": "O navegador bloqueou a janela de login. Permita pop-ups para este site.",
    "auth/unauthorized-domain": "Este endereço ainda não foi autorizado no Firebase (Authentication → Configurações → Domínios autorizados).",
    "auth/operation-not-allowed": "Esse tipo de login não está ativado no Firebase (Authentication → Método de login).",
    "auth/admin-restricted-operation": "O login anônimo não está ativado no Firebase (Authentication → Método de login → Anônimo).",
    "auth/network-request-failed": "Sem conexão. Verifique sua internet.",
    "board/login-necessario": "Entre na Área do aluno com o seu e-mail institucional e abra este Board de novo.",
    "permission-denied": "Sem permissão para isso. Este Board pode estar fechado ou o link estar errado.",
    "unavailable": "Sem conexão com o servidor. Verifique sua internet e tente de novo.",
    "not-found": "Não encontrado.",
    "resource-exhausted": "Limite diário do plano gratuito atingido. Tente novamente amanhã.",
    "failed-precondition": "O banco de dados ainda não foi criado no Firebase (Firestore Database → Criar banco de dados).",
  };
  if (map[code]) return map[code];
  if (m.includes("fetch") || m.includes("network") || m.includes("offline")) return "Sem conexão. Verifique sua internet.";
  const detail = err?.message ? ` (${String(err.message).slice(0, 90)})` : "";
  return `Algo deu errado. Tente novamente.${detail}`;
}

/** Copia um texto e avisa. */
export async function copiar(texto, aviso = "Copiado.") {
  try { await navigator.clipboard.writeText(texto); toast(aviso); }
  catch {
    const t = document.createElement("textarea");
    t.value = texto; document.body.appendChild(t); t.select();
    try { document.execCommand("copy"); toast(aviso); } catch { toast("Não consegui copiar. Selecione e copie manualmente."); }
    t.remove();
  }
}

// ---------- App instalável ----------
export function registerSW() {
  if (EMBED || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

/** Tira a tela de "carregando" e aplica o modo incorporado. */
export function pronto() {
  document.body.classList.remove("is-loading");
  document.body.classList.toggle("is-embed", EMBED);
}

// Login com Google (janela popup; se o navegador bloquear, usa redirecionamento).
import { fb } from "./firebase.js";
import { PROFESSOR_EMAIL } from "../config.js";

/** Chama cb(user | null) sempre que o login muda. */
export async function observarUsuario(cb) {
  const { auth, au } = await fb();
  return au.onAuthStateChanged(auth, cb);
}

export async function entrarComGoogle() {
  const { auth, au } = await fb();
  const provedor = new au.GoogleAuthProvider();
  provedor.setCustomParameters({ prompt: "select_account" });
  try {
    return await au.signInWithPopup(auth, provedor);
  } catch (e) {
    if (e?.code === "auth/popup-blocked" || e?.code === "auth/operation-not-supported-in-this-environment") {
      return au.signInWithRedirect(auth, provedor);
    }
    throw e;
  }
}

export async function sair() {
  const { auth, au } = await fb();
  await au.signOut(auth);
}

export const ehProfessor = (user) =>
  !!user && !!PROFESSOR_EMAIL && String(user.email || "").toLowerCase() === PROFESSOR_EMAIL.toLowerCase();

/** Mensagem amigável para erros de login. */
export function erroLogin(e) {
  const c = e?.code || "";
  if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return "";
  if (c === "auth/unauthorized-domain") return "Este endereço ainda não está autorizado no Firebase (Authentication → Domínios autorizados).";
  if (c === "auth/network-request-failed") return "Sem conexão. Verifique a internet e tente de novo.";
  return "Não foi possível entrar agora. Tente de novo.";
}

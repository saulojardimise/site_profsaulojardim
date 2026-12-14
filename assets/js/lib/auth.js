// Login com Google (janela popup; se o navegador bloquear, usa redirecionamento).
import { fb } from "./firebase.js";
import { PROFESSOR_EMAILS, DOMINIOS_ALUNO } from "../config.js";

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
  !!user && PROFESSOR_EMAILS.map((e) => e.toLowerCase()).includes(String(user.email || "").toLowerCase());

/** O e-mail é de um domínio institucional aceito? */
export const emailInstitucional = (email) => {
  const dom = String(email || "").toLowerCase().split("@")[1] || "";
  return DOMINIOS_ALUNO.includes(dom);
};
/** "@id.uff.br, @isecensa.edu.br ou @pq.uenf.br" */
export const listaDominios = () => {
  const l = DOMINIOS_ALUNO.map((d) => "@" + d);
  return l.length > 1 ? `${l.slice(0, -1).join(", ")} ou ${l[l.length - 1]}` : l[0] || "";
};

/** Mensagem amigável para erros de login. */
export function erroLogin(e) {
  const c = e?.code || "";
  if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return "";
  if (c === "auth/unauthorized-domain") return "Este endereço ainda não está autorizado no Firebase (Authentication → Domínios autorizados).";
  if (c === "auth/network-request-failed") return "Sem conexão. Verifique a internet e tente de novo.";
  return "Não foi possível entrar agora. Tente de novo.";
}

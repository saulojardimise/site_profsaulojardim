// Perfil do professor (foto, nome, contato, apresentação), guardado em config/site.
// A foto do perfil aparece só onde é a conta do professor (avatar do topo e Meu perfil);
// a foto, o nome da marca e o subtítulo do site não mudam.
import { fb, modoDemo } from "./firebase.js";

const CHAVE = "sj-perfil-prof-v1";
export const PADRAO = { nome: "Prof. Saulo Jardim", subtitulo: "Ensino, pesquisa e extensão", foto: "", email: "", lattes: "", apresentacao: "" };
let atual = null;

const doCache = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || "null"); } catch { return null; } };
const fotoValida = (f) => /^data:image\/(jpeg|png|webp);base64,/.test(f || "");

/** Lê o perfil (cache primeiro; depois o banco). */
export async function lerPerfilProfessor() {
  if (modoDemo) return { ...PADRAO };
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "config", "site"));
  const p = { ...PADRAO, ...(s.exists() ? s.data().perfil || {} : {}) };
  try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* ok */ }
  return p;
}

export async function salvarPerfilProfessor(p) {
  const { db, fs } = await fb();
  const limpo = {
    nome: String(p.nome || PADRAO.nome).trim().slice(0, 80),
    foto: fotoValida(p.foto) ? p.foto : "",
    email: String(p.email || "").trim().slice(0, 120),
    lattes: String(p.lattes || "").trim().slice(0, 300),
    apresentacao: String(p.apresentacao || "").slice(0, 4000),
  };
  await fs.setDoc(fs.doc(db, "config", "site"), { perfil: limpo }, { merge: true });
  try { localStorage.setItem(CHAVE, JSON.stringify(limpo)); } catch { /* ok */ }
  atual = limpo; aplicar();
  return limpo;
}

/** Troca, na página, a foto padrão do professor e os textos do cabeçalho. */
function aplicar(raiz = document) {
  const p = atual; if (!p) return;
  raiz.querySelectorAll("img.avatar-topo, img[data-foto-prof]").forEach((img) => {
    if (fotoValida(p.foto)) { if (img.src !== p.foto) { img.src = p.foto; img.dataset.fotoProf = "1"; } }
    else if (img.dataset.fotoProf) { img.src = "assets/img/saulo-perfil.jpg"; delete img.dataset.fotoProf; } // voltou à foto original
  });
  const nome = p.nome || PADRAO.nome;
  raiz.querySelectorAll(".marca-nome").forEach((el) => {
    if ((el.dataset.nomeProf || el.textContent.trim() === PADRAO.nome) && el.textContent !== nome) { el.dataset.nomeProf = "1"; el.textContent = nome; }
  });
}

/** Chamado por todas as páginas: aplica do cache na hora, confere no banco e reaplica quando a página muda. */
export function iniciarPerfilProfessor() {
  atual = doCache();
  aplicar();
  let agendado = false;
  new MutationObserver(() => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; aplicar(); });
  }).observe(document.body, { childList: true, subtree: true });
  lerPerfilProfessor().then((p) => { atual = p; aplicar(); }).catch(() => {});
}

// Dados da área do aluno: cadastro, turmas, aulas da turma, avisos, notas e progresso.
import { fb } from "./firebase.js";
import { hojeISO } from "./ui.js";

const lista = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

// ---------- cadastro ----------
export async function meuCadastro(uid) {
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "alunos", uid));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

export async function criarCadastro(user, { nome, turma }) {
  const { db, fs } = await fb();
  const dados = {
    nome: String(nome).trim().slice(0, 80),
    email: user.email,
    turma: String(turma || "").slice(0, 60),
    status: "pendente",
    criado_em: fs.serverTimestamp(),
  };
  if (user.photoURL) dados.foto = String(user.photoURL).slice(0, 500);
  await fs.setDoc(fs.doc(db, "alunos", user.uid), dados);
  return { id: user.uid, ...dados };
}

export async function turmasAtivas() {
  const { db, fs } = await fb();
  const snap = await fs.getDocs(fs.collection(db, "turmas"));
  return lista(snap).filter((t) => t.ativa !== false).sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
}

export async function turma(id) {
  if (!id) return null;
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "turmas", id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

// ---------- aulas da turma (publicadas) ----------
export async function aulasDaTurma(turmaId) {
  const { db, fs } = await fb();
  const snap = await fs.getDocs(fs.query(fs.collection(db, "aulas"), fs.where("status", "==", "publicada")));
  return lista(snap)
    .filter((a) => !a.turma || a.turma === "todas" || a.turma === turmaId)
    .sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0) || String(a.data).localeCompare(String(b.data)));
}

// ---------- avisos (gerais + da turma) ----------
export async function avisosDaTurma(turmaId, max = 20) {
  const { db, fs } = await fb();
  const col = fs.collection(db, "avisos");
  const consultas = [fs.getDocs(fs.query(col, fs.where("turma", "==", "todas")))];
  if (turmaId) consultas.push(fs.getDocs(fs.query(col, fs.where("turma", "==", turmaId))));
  const res = await Promise.all(consultas);
  return res.flatMap(lista)
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")))
    .slice(0, max);
}

// ---------- notas ----------
export async function minhasNotas(uid) {
  const { db, fs } = await fb();
  const snap = await fs.getDocs(fs.query(fs.collection(db, "notas"), fs.where("aluno", "==", uid)));
  return lista(snap).sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
}

// ---------- progresso: aulas vistas e atividades entregues ----------
export async function meuProgresso(uid) {
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "progresso", uid));
  const d = s.exists() ? s.data() : {};
  return { aulasVistas: d.aulasVistas || {}, feitas: d.feitas || {} };
}

export async function salvarProgresso(uid, progresso) {
  const { db, fs } = await fb();
  await fs.setDoc(fs.doc(db, "progresso", uid), {
    aulasVistas: progresso.aulasVistas || {},
    feitas: progresso.feitas || {},
    atualizado_em: fs.serverTimestamp(),
  });
}

/**
 * Atividades da v1: materiais de aula que têm prazo (ex.: uma lista ou um Board para entregar).
 * Cada uma ganha uma chave "aulaId:índice" para o aluno marcar como entregue.
 */
export function atividadesDasAulas(aulas, feitas = {}) {
  const hoje = hojeISO();
  const itens = [];
  for (const a of aulas) {
    (a.materiais || []).forEach((m, i) => {
      if (!m?.prazo) return;
      const chave = `${a.id}:${i}`;
      const prazo = String(m.prazo).slice(0, 10);
      itens.push({
        chave, aula: a, material: m, prazo,
        entregue: !!feitas[chave],
        dias: Math.round((new Date(prazo + "T12:00") - new Date(hoje + "T12:00")) / 86400000),
      });
    });
  }
  return itens.sort((x, y) => Number(x.entregue) - Number(y.entregue) || x.prazo.localeCompare(y.prazo));
}

// ---------- perfil ----------
export async function atualizarNome(uid, nome) {
  const { db, fs } = await fb();
  await fs.updateDoc(fs.doc(db, "alunos", uid), { nome: String(nome).trim().slice(0, 80) });
}

// ---------- minhas anotações (só o próprio aluno lê e escreve) ----------
const colAnot = (fs, db, uid) => fs.collection(db, "anotacoes", uid, "itens");

export async function minhasAnotacoes(uid) {
  const { db, fs } = await fb();
  const snap = await fs.getDocs(colAnot(fs, db, uid));
  return lista(snap).sort((a, b) => String(b.atualizado || "").localeCompare(String(a.atualizado || "")));
}

/** Cria (sem id) ou atualiza (com id) uma anotação. */
export async function salvarAnotacao(uid, { id, titulo, texto, aula }) {
  const { db, fs } = await fb();
  const agora = new Date().toISOString();
  const dados = { titulo: String(titulo || "").trim().slice(0, 120), texto: String(texto || "").slice(0, 20000), aula: String(aula || "").slice(0, 60), atualizado: agora };
  if (id) { await fs.setDoc(fs.doc(db, "anotacoes", uid, "itens", id), dados, { merge: true }); return id; }
  const r = await fs.addDoc(colAnot(fs, db, uid), { ...dados, criado: agora });
  return r.id;
}

export async function apagarAnotacao(uid, id) {
  const { db, fs } = await fb();
  await fs.deleteDoc(fs.doc(db, "anotacoes", uid, "itens", id));
}

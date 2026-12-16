// Dados da área do aluno: cadastro, turmas, aulas da turma, avisos, notas e progresso.
import { fb } from "./firebase.js";
import { INSTITUICAO_POR_DOMINIO } from "../config.js";
import { mesclar } from "./programacao.js";
import { hojeISO } from "./ui.js";

const lista = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

// ---------- cadastro ----------
export async function meuCadastro(uid) {
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "alunos", uid));
  return s.exists() ? normalizarAluno({ id: s.id, ...s.data() }) : null;
}

/**
 * Cadastros feitos na versão anterior guardavam as disciplinas em "turmas" (ou "turma") com um "status" geral.
 * Aqui eles viram aprovadas / pendentes / recusadas, como no formato atual.
 */
export function normalizarAluno(a) {
  const legado = (Array.isArray(a.turmas) ? a.turmas : a.turma ? [a.turma] : []).filter(Boolean);
  const st = a.status;
  return {
    ...a,
    aprovadas: Array.isArray(a.aprovadas) ? a.aprovadas : st === "aprovado" ? legado : [],
    pendentes: Array.isArray(a.pendentes) ? a.pendentes : st === "aprovado" || st === "recusado" ? [] : legado,
    recusadas: Array.isArray(a.recusadas) ? a.recusadas : st === "recusado" ? legado : [],
  };
}

/** Primeiro acesso. "aprovadas" só pode ter turmas do pré-cadastro do e-mail (as regras conferem). */
export async function criarCadastro(user, { nome, aprovadas = [], pendentes = [], nascimento, matricula, curso, telefone, foto }) {
  const { db, fs } = await fb();
  const dados = {
    nome: String(nome).trim().slice(0, 80),
    email: user.email,
    nascimento: String(nascimento || "").slice(0, 10),
    matricula: String(matricula || "").trim().slice(0, 30),
    curso: String(curso || "").trim().slice(0, 80),
    telefone: String(telefone || "").trim().slice(0, 20),
    aprovadas: aprovadas.map(String).slice(0, 10),
    pendentes: pendentes.map(String).filter((t) => !aprovadas.includes(t)).slice(0, 10),
    recusadas: [],
    criado_em: fs.serverTimestamp(),
  };
  const f = foto || user.photoURL;
  if (f) dados.foto = String(f).slice(0, 200000);
  await fs.setDoc(fs.doc(db, "alunos", user.uid), dados);
  return { id: user.uid, ...dados };
}

// ---------- pré-cadastro ----------
export async function meuPrecadastro(email) {
  const { db, fs } = await fb();
  try {
    const s = await fs.getDoc(fs.doc(db, "precadastros", String(email).toLowerCase()));
    return s.exists() ? { id: s.id, ...s.data() } : null;
  } catch (e) { console.error(e); return null; }
}
export async function marcarPrecadastroAtivado(email) {
  const { db, fs } = await fb();
  await fs.updateDoc(fs.doc(db, "precadastros", String(email).toLowerCase()), { status: "ativado", ativado_em: fs.serverTimestamp() });
}
/** Aluno que já tinha cadastro e depois foi pré-cadastrado: entra nas turmas do pré-cadastro. */
export async function aplicarPrecadastro(uid, aluno, turmas) {
  const { db, fs } = await fb();
  const aprovadas = [...new Set([...(aluno.aprovadas || []), ...turmas])];
  const pendentes = (aluno.pendentes || []).filter((t) => !aprovadas.includes(t));
  await fs.updateDoc(fs.doc(db, "alunos", uid), { aprovadas, pendentes });
  Object.assign(aluno, { aprovadas, pendentes });
}
/** Pedir acesso a mais uma turma. */
export async function solicitarTurma(uid, aluno, turmaIds) {
  const { db, fs } = await fb();
  const pendentes = [...new Set([...(aluno.pendentes || []), ...[].concat(turmaIds)])].slice(0, 10);
  await fs.updateDoc(fs.doc(db, "alunos", uid), { pendentes, aprovadas: aluno.aprovadas || [] });
  aluno.pendentes = pendentes;
}

/** "ana@id.uff.br" → "UFF" */
export const instituicaoDoEmail = (email) => INSTITUICAO_POR_DOMINIO[String(email || "").toLowerCase().split("@")[1] || ""] || "";

/**
 * Turmas abertas. Com e-mail, só as da instituição daquele e-mail
 * (turmas sem instituição definida aparecem para todos).
 */
export async function turmasAtivas(email) {
  const { db, fs } = await fb();
  const snap = await fs.getDocs(fs.collection(db, "turmas"));
  const inst = email ? instituicaoDoEmail(email).toLowerCase() : "";
  return lista(snap)
    .filter((t) => t.ativa !== false)
    .filter((t) => !inst || !t.instituicao || String(t.instituicao).toLowerCase() === inst)
    .sort((a, b) => String(a.disciplina || a.nome).localeCompare(String(b.disciplina || b.nome), "pt-BR"));
}

/** Turmas em que o aluno está APROVADO (a aprovação é por turma). */
export const idsTurmas = (aluno) => (Array.isArray(aluno?.aprovadas) ? aluno.aprovadas : []).filter(Boolean);

export async function lerTurmas(ids) {
  if (!ids.length) return [];
  const { db, fs } = await fb();
  const res = await Promise.all(ids.map((id) => fs.getDoc(fs.doc(db, "turmas", id)).catch(() => null)));
  return res.filter((s) => s && s.exists()).map((s) => ({ id: s.id, ...s.data() }));
}

// ---------- aulas das disciplinas do aluno (publicadas) ----------
export async function aulasDasTurmas(ids) {
  ids = [...ids];
  if (!ids.length) return [];
  const { db, fs } = await fb();
  // turma encerrada: as aulas vêm do registro do semestre (não mudam mais)
  const hist = await Promise.all(ids.map((id) => fs.getDoc(fs.doc(db, "historico", id)).then((s) => (s.exists() ? s.data() : null)).catch(() => null)));
  const fixas = hist.flatMap((h, i) => (h ? h.aulas.filter((a) => a.liberada).map((a) => mesclar({ ...a, disciplinaId: h.disciplina.id, disciplina: h.disciplina.nome },
    { turma: ids[i], aula: a.id, status: "liberada", folha: a.folha, folhaMaterial: a.folhaMaterial })) : []));
  ids = ids.filter((_, i) => !hist[i]);
  const col = fs.collection(db, "programacao");
  const progs = (await Promise.all(ids.map((id) => fs.getDocs(fs.query(col, fs.where("turma", "==", id), fs.where("status", "==", "liberada"))).then(lista).catch((e) => { console.error(e); return []; })))).flat();
  const aulas = await lerAulasBiblioteca([...new Set(progs.map((p) => p.aula))]);
  return [...fixas, ...progs.map((p) => { const a = aulas.find((x) => x.id === p.aula); return a ? mesclar(a, p) : null; }).filter(Boolean)]
    .sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0));
}

/** Aulas da biblioteca pelo id. */
export async function lerAulasBiblioteca(ids) {
  if (!ids.length) return [];
  const { db, fs } = await fb();
  const res = await Promise.all(ids.map((id) => fs.getDoc(fs.doc(db, "aulas", id)).catch(() => null)));
  return res.filter((s) => s && s.exists()).map((s) => ({ id: s.id, ...s.data() }));
}

// ---------- avisos (gerais + das disciplinas do aluno) ----------
export async function avisosDasTurmas(ids, max = 20) {
  const { db, fs } = await fb();
  const col = fs.collection(db, "avisos");
  const consultas = [fs.getDocs(fs.query(col, fs.where("turma", "==", "todas")))];
  for (const id of ids) consultas.push(fs.getDocs(fs.query(col, fs.where("turma", "==", id))));
  const res = await Promise.all(consultas);
  return res.flatMap(lista)
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")))
    .slice(0, max);
}

// ---------- listas publicadas das turmas do aluno ----------
export async function listasDasTurmas(ids) {
  if (!ids.length) return [];
  const { db, fs } = await fb();
  const col = fs.collection(db, "listas");
  const res = await Promise.all(ids.map((id) => fs.getDocs(fs.query(col, fs.where("turma", "==", id), fs.where("status", "==", "publicada"))).catch((e) => { console.error(e); return { docs: [] }; })));
  return res.flatMap(lista);
}
export async function lerLista(id) {
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "listas", id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}
/** Gabarito: só chega depois da data de liberação (antes disso, as regras recusam). */
export async function lerGabarito(id) {
  const { db, fs } = await fb();
  try { const s = await fs.getDoc(fs.doc(db, "gabaritos", id)); return s.exists() ? s.data() : null; }
  catch { return null; }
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
export function atividadesDasAulas(aulas, feitas = {}, listas = []) {
  const hoje = hojeISO();
  const dias = (prazo) => Math.round((new Date(prazo + "T12:00") - new Date(hoje + "T12:00")) / 86400000);
  const itens = [];
  for (const a of aulas) {
    (a.materiais || []).forEach((m, i) => {
      if (!m?.prazo) return;
      const chave = `${a.id}:${m._i ?? i}`;
      const prazo = String(m.prazo).slice(0, 10);
      itens.push({ chave, aula: a, material: m, prazo, entregue: !!feitas[chave], dias: dias(prazo), turma: a.turma });
    });
  }
  for (const l of listas) {
    if (!l.prazo) continue;
    const chave = `lista:${l.id}`;
    const prazo = String(l.prazo).slice(0, 10);
    const aula = aulas.find((a) => a.id === l.aula) || { id: "", numero: null, titulo: "" };
    itens.push({ chave, aula, lista: l, material: { tipo: "lista", titulo: l.titulo, url: `aluno-lista.html?id=${encodeURIComponent(l.id)}` }, prazo, entregue: !!feitas[chave], dias: dias(prazo), turma: l.turma });
  }
  return itens.sort((x, y) => Number(x.entregue) - Number(y.entregue) || x.prazo.localeCompare(y.prazo));
}

// ---------- perfil ----------
/** O aluno pode mudar nome, foto, curso e telefone (matrícula, nascimento e turma, só o professor). */
export async function atualizarPerfil(uid, { nome, foto, curso, telefone }) {
  const { db, fs } = await fb();
  const d = {};
  if (nome !== undefined) d.nome = String(nome).trim().slice(0, 80);
  if (foto !== undefined) d.foto = String(foto).slice(0, 200000);
  if (curso !== undefined) d.curso = String(curso).trim().slice(0, 80);
  if (telefone !== undefined) d.telefone = String(telefone).trim().slice(0, 20);
  await fs.updateDoc(fs.doc(db, "alunos", uid), d);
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

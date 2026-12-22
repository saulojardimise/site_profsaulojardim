// Dados do painel do professor (o professor lê e escreve tudo; as regras conferem o e-mail).
import { fb } from "./firebase.js";
import { emailInstitucional } from "./auth.js";
import { normalizarAluno } from "./aluno-dados.js";
import { mesclar, idProgramacao, ajustarNaTurma } from "./programacao.js";

const lista = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
const agoraISO = () => new Date().toISOString();
const uniq = (a) => [...new Set(a.filter(Boolean))];

async function todos(colecao) {
  const { db, fs } = await fb();
  return lista(await fs.getDocs(fs.collection(db, colecao)));
}
async function gravar(colecao, id, dados, { merge = false } = {}) {
  const { db, fs } = await fb();
  if (id) { await fs.setDoc(fs.doc(db, colecao, id), dados, merge ? { merge: true } : undefined); return id; }
  const r = await fs.addDoc(fs.collection(db, colecao), dados);
  return r.id;
}
async function apagar(colecao, id) {
  const { db, fs } = await fb();
  await fs.deleteDoc(fs.doc(db, colecao, id));
}
async function atualizar(colecao, id, dados) {
  const { db, fs } = await fb();
  await fs.updateDoc(fs.doc(db, colecao, id), dados);
}

// ---------- turmas ----------
export const listarTurmas = async () => (await todos("turmas"))
  .sort((a, b) => String(a.instituicao || "").localeCompare(String(b.instituicao || ""), "pt-BR")
    || String(a.disciplina || "").localeCompare(String(b.disciplina || ""), "pt-BR")
    || String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
export function salvarTurma(id, t) {
  const d = {
    instituicao: String(t.instituicao || "").trim().slice(0, 80),
    disciplinaId: String(t.disciplinaId || ""),
    disciplina: String(t.disciplina || "").trim().slice(0, 120),
    nome: String(t.nome || "").trim().slice(0, 80),
    semestre: String(t.semestre || "").trim().slice(0, 20),
    ativa: t.ativa !== false,
    criado_em: t.criado_em || agoraISO(),
  };
  d.programa = String(t.programa || "").trim().slice(0, 20000); // conteúdo programático (cópia da disciplina)
  if (t.encerrada_em) d.encerrada_em = String(t.encerrada_em);
  // dias e horário da turma
  if (t.agenda) {
    const dias = (t.agenda.dias || []).map(String).filter((x) => /^[1-6]$/.test(x)).slice(0, 6);
    const hh = (x) => (/^\d{2}:\d{2}$/.test(x || "") ? x : "");
    d.agenda = { dias, horarios: Object.fromEntries(dias.map((x) => [x, { ini: hh(t.agenda.horarios?.[x]?.ini), fim: hh(t.agenda.horarios?.[x]?.fim) }])) };
  }
  return gravar("turmas", id, d);
}
export const apagarTurma = (id) => apagar("turmas", id);

// ---------- turma encerrada: registro fixo do semestre ----------
// historico/<turma>: { disciplina: {id, nome, descricao}, programa, aulas: [...], encerrada_em }
// As aulas ficam como estavam (título, materiais, Board da turma, liberada ou não), sem a imagem de capa.
export async function encerrarTurma(t, { disciplina, aulas, programacao }) {
  const progDe = (aulaId) => programacao.find((p) => p.turma === t.id && p.aula === aulaId);
  const agora = agoraISO();
  const registro = {
    disciplina: { id: disciplina?.id || t.disciplinaId || "", nome: disciplina?.nome || t.disciplina || "", descricao: disciplina?.descricao || "" },
    programa: t.programa || disciplina?.programa || "",
    aulas: aulas.map((a) => {
      const p = progDe(a.id) || {};
      const aj = ajustarNaTurma(a, p);
      return {
        id: a.id, numero: a.numero ?? 0, titulo: a.titulo || "", descricao: a.descricao || "", cor: a.cor || "marinho",
        board: aj.board ? { material: aj.board.material, paginas: aj.board.paginas || 0, titulo: aj.board.titulo || "" } : null,
        materiais: aj.materiais.map((m) => ({ tipo: m.tipo, titulo: m.titulo || "", url: m.url || "", ...(m.arquivo ? { arquivo: m.arquivo, nome: m.nome || "" } : {}) })),
        liberada: p.status === "liberada", folha: aj.board ? p.folha || "" : "", folhaMaterial: aj.board ? p.folhaMaterial || "" : "",
      };
    }),
    encerrada_em: agora,
  };
  await gravar("historico", t.id, registro);
  Object.assign(t, { ativa: false, encerrada_em: agora, disciplina: registro.disciplina.nome, programa: registro.programa });
  await salvarTurma(t.id, t);
  return registro;
}
export async function reabrirTurma(t) {
  await apagar("historico", t.id).catch(() => {});
  t.ativa = true; delete t.encerrada_em;
  await salvarTurma(t.id, t);
}
export async function lerHistorico(turma) {
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "historico", turma));
  return s.exists() ? s.data() : null;
}
/** "Introdução à Economia · Turma A · 2027.1" */
export const rotuloTurma = (t) => (t ? [t.disciplina, t.nome, t.semestre].filter(Boolean).join(" · ") : "Turma removida");
/** "Turma A" quando a disciplina tem mais de uma turma; senão, a própria disciplina. */
export const nomeCurtoTurma = (t) => (t ? t.nome || t.disciplina || "" : "");

// ---------- alunos ----------
export const listarAlunos = async () => (await todos("alunos")).map(normalizarAluno).sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));

/** Muda as listas de turmas do aluno e devolve o aluno atualizado. */
async function mudarTurmas(aluno, { aprovar = [], recusar = [], remover = [] }) {
  const aprovadas = uniq([...aluno.aprovadas.filter((t) => !remover.includes(t) && !recusar.includes(t)), ...aprovar]);
  const pendentes = aluno.pendentes.filter((t) => !aprovar.includes(t) && !recusar.includes(t));
  const recusadas = uniq([...aluno.recusadas.filter((t) => !aprovar.includes(t)), ...recusar]);
  await atualizar("alunos", aluno.id, { aprovadas, pendentes, recusadas });
  Object.assign(aluno, { aprovadas, pendentes, recusadas });
  return aluno;
}
export const aprovarEm = (aluno, turmas) => mudarTurmas(aluno, { aprovar: [].concat(turmas) });
export const recusarEm = (aluno, turmas) => mudarTurmas(aluno, { recusar: [].concat(turmas) });
export const removerDaTurma = (aluno, turma) => mudarTurmas(aluno, { remover: [turma] });
export async function bloquearAluno(aluno, bloqueado) {
  await atualizar("alunos", aluno.id, { bloqueado: !!bloqueado });
  aluno.bloqueado = !!bloqueado;
}
export async function corrigirAluno(aluno, dados) {
  const d = {};
  for (const k of ["nome", "matricula", "nascimento", "curso", "telefone"]) if (dados[k] !== undefined) d[k] = String(dados[k]).trim();
  await atualizar("alunos", aluno.id, d);
  Object.assign(aluno, d);
}

// ---------- pré-cadastros (id = e-mail em minúsculas) ----------
export const listarPrecadastros = async () => (await todos("precadastros"))
  .sort((a, b) => String(a.email).localeCompare(String(b.email)));

/**
 * Pré-cadastra um e-mail nas turmas indicadas (soma às que já existirem).
 * Se o aluno já tiver cadastro, ele é aprovado na hora nessas turmas e o pré-cadastro vira "ativado".
 */
export async function preCadastrar({ email, nome = "", turmas }, alunos, existentes = []) {
  const e = String(email || "").trim().toLowerCase();
  if (!emailInstitucional(e)) throw new Error("dominio");
  const anterior = existentes.find((p) => p.id === e);
  const todasT = uniq([...(anterior?.turmas || []), ...turmas]).slice(0, 10);
  const aluno = alunos.find((a) => String(a.email || "").toLowerCase() === e);
  const d = {
    email: e, nome: String(nome || anterior?.nome || "").trim().slice(0, 80), turmas: todasT,
    status: aluno ? "ativado" : (anterior?.status || "aguardando"),
    criado_em: anterior?.criado_em || agoraISO(),
  };
  if (aluno) { d.ativado_em = agoraISO(); await aprovarEm(aluno, todasT); }
  await gravar("precadastros", e, d);
  return { ...d, id: e, alunoJaCadastrado: !!aluno };
}
export const apagarPrecadastro = (email) => apagar("precadastros", String(email).toLowerCase());

// ---------- biblioteca: disciplinas e aulas (permanentes, sem semestre) ----------
export const listarDisciplinas = async () => (await todos("disciplinas"))
  .sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
export function salvarDisciplina(id, d, anterior) {
  return gravar("disciplinas", id, {
    nome: String(d.nome || "").trim().slice(0, 120), descricao: String(d.descricao || "").slice(0, 2000),
    programa: String(d.programa || "").trim().slice(0, 20000),
    instituicoes: [...new Set((d.instituicoes || []).map((x) => String(x).trim().slice(0, 80)).filter(Boolean))].slice(0, 10),
    criado_em: anterior?.criado_em || agoraISO(), atualizado_em: agoraISO(),
  });
}
export const apagarDisciplina = (id) => apagar("disciplinas", id);
export const INSTITUICOES = ["UFF", "UENF", "ISECENSA"];
/** Instituições da disciplina; disciplinas antigas sem a lista usam as das turmas ligadas a ela. */
export const instDaDisciplina = (d, turmas = []) => (!d ? [] : d.instituicoes?.length ? d.instituicoes
  : [...new Set(turmas.filter((t) => t.disciplinaId && t.disciplinaId === d.id).map((t) => t.instituicao).filter(Boolean))]);

/** Aulas da biblioteca (todas as disciplinas). */
export const listarBiblioteca = async () => (await todos("aulas"))
  .filter((a) => a.disciplinaId) // aulas no formato antigo (presas a uma turma) ficam de fora
  .sort((a, b) => String(a.disciplinaId).localeCompare(String(b.disciplinaId)) || (a.numero ?? 0) - (b.numero ?? 0));
export function salvarAulaBiblioteca(id, a, anterior) {
  const d = {
    disciplinaId: a.disciplinaId, disciplina: String(a.disciplina || "").slice(0, 120),
    numero: Number(a.numero) || 0, titulo: String(a.titulo || "").trim().slice(0, 160),
    descricao: String(a.descricao || "").slice(0, 5000), cor: a.cor === "cobalto" ? "cobalto" : "marinho",
    board: a.board ? { material: a.board.material, paginas: Number(a.board.paginas) || 0, capa: String(a.board.capa || "").slice(0, 120000), titulo: String(a.board.titulo || "").slice(0, 160) } : null,
    materiais: (a.materiais || []).slice(0, 30).map((m) => ({ tipo: m.tipo, titulo: String(m.titulo || "").slice(0, 120), url: String(m.url || "").trim().slice(0, 1000),
      ...(m.arquivo ? { arquivo: String(m.arquivo), nome: String(m.nome || "").slice(0, 160) } : {}) })),
    criado_em: anterior?.criado_em || agoraISO(), atualizado_em: agoraISO(),
  };
  return gravar("aulas", id, d);
}
export const apagarAulaBiblioteca = (id) => apagar("aulas", id);

// ---------- arquivos enviados (notebook .ipynb do Colab), guardados no próprio Firestore ----------
// arquivos/<id>: { nome, tipo, tamanho, partes, criado_em }; arquivos/<id>/partes/<i>: { t } (até 300 mil caracteres cada)
const PARTE = 300000; // caracteres: mesmo com acentos (até 3 bytes) fica abaixo do limite de 1 MB por documento
export const LIMITE_NOTEBOOK = 8 * 1024 * 1024;
/** Lê, confere e grava um .ipynb. Devolve { id, nome, tamanho }. */
export async function enviarNotebook(arquivo, { aoProgresso } = {}) {
  if (!/\.ipynb$/i.test(arquivo.name)) throw Object.assign(new Error("tipo"), { code: "nb/tipo" });
  if (arquivo.size > LIMITE_NOTEBOOK) throw Object.assign(new Error("grande"), { code: "nb/grande" });
  const texto = await arquivo.text();
  let nb; try { nb = JSON.parse(texto); } catch { throw Object.assign(new Error("json"), { code: "nb/invalido" }); }
  if (!Array.isArray(nb?.cells)) throw Object.assign(new Error("cells"), { code: "nb/invalido" });
  const partes = [];
  for (let i = 0; i < texto.length; i += PARTE) partes.push(texto.slice(i, i + PARTE));
  const { db, fs } = await fb();
  const ref = fs.doc(fs.collection(db, "arquivos"));
  for (let i = 0; i < partes.length; i++) {
    await fs.setDoc(fs.doc(db, "arquivos", ref.id, "partes", String(i)), { t: partes[i] });
    aoProgresso?.((i + 1) / partes.length);
  }
  // o documento principal por último: só existe quando todas as partes já estão gravadas
  await fs.setDoc(ref, { nome: arquivo.name.slice(0, 160), tipo: "ipynb", tamanho: arquivo.size, partes: partes.length, criado_em: agoraISO() });
  return { id: ref.id, nome: arquivo.name.slice(0, 160), tamanho: arquivo.size };
}
export async function apagarArquivo(id) {
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "arquivos", id)).catch(() => null);
  const n = s?.exists() ? Number(s.data().partes) || 0 : 0;
  await fs.deleteDoc(fs.doc(db, "arquivos", id));
  for (let i = 0; i < Math.max(n, 1); i++) await fs.deleteDoc(fs.doc(db, "arquivos", id, "partes", String(i))).catch(() => {});
}
export const linkNotebook = (id) => `notebook.html?id=${encodeURIComponent(id)}`;

// ---------- programação da turma (semestre) ----------
export const listarProgramacao = () => todos("programacao");
export function salvarProgramacao(p) {
  const d = {
    turma: p.turma, aula: p.aula, disciplinaId: p.disciplinaId || "",
    status: p.status === "liberada" ? "liberada" : "oculta",
    data: p.data || "", hora: String(p.hora || "").slice(0, 40),
    prazos: Object.fromEntries(Object.entries(p.prazos || {}).filter(([, v]) => v)),
    folha: p.folha || "", folhaMaterial: p.folhaMaterial || "",
    // ajustes só desta turma
    ocultos: (p.ocultos || []).map(String).slice(0, 50),
    extras: (p.extras || []).slice(0, 30).map((m) => ({ tipo: m.tipo, titulo: String(m.titulo || "").slice(0, 120), url: String(m.url || "").trim().slice(0, 1000),
      ...(m.arquivo ? { arquivo: String(m.arquivo), nome: String(m.nome || "").slice(0, 160) } : {}) })),
    semBoard: !!p.semBoard,
    atualizado_em: agoraISO(),
  };
  return gravar("programacao", idProgramacao(p.turma, p.aula), d);
}
export const apagarProgramacao = (turma, aula) => apagar("programacao", idProgramacao(turma, aula));

/**
 * Aulas "mescladas" de todas as turmas (aula da biblioteca + programação da turma),
 * no formato que Início, Listas, Entregas e Notas já usam: { id, turma, data, status, materiais… }.
 */
export async function listarAulas() {
  const [bib, prog] = await Promise.all([listarBiblioteca(), listarProgramacao()]);
  return prog.map((p) => { const a = bib.find((x) => x.id === p.aula); return a ? mesclar(a, p) : null; })
    .filter(Boolean)
    .sort((a, b) => String(a.turma).localeCompare(String(b.turma)) || (a.numero ?? 0) - (b.numero ?? 0));
}

// ---------- frequência (quem abriu o Board da turma durante a aula) ----------
// frequencia/<folha>__<uid>: { folha, turma, aluno, nome, primeira, ultima } — gravado pelo aluno
export async function frequenciaDaTurma(turma) {
  const { db, fs } = await fb();
  return lista(await fs.getDocs(fs.query(fs.collection(db, "frequencia"), fs.where("turma", "==", turma))));
}

// ---------- avisos ----------
export const listarAvisos = async () => (await todos("avisos"))
  .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
/** Publica para "todas" ou para cada turma escolhida (um aviso por turma, do mesmo grupo). */
export async function publicarAviso({ titulo, texto, turmas }) {
  const grupo = `g${Date.now().toString(36)}`;
  const data = agoraISO();
  const destinos = turmas === "todas" ? ["todas"] : turmas;
  await Promise.all(destinos.map((t) => gravar("avisos", null, {
    turma: t, titulo: String(titulo || "").trim().slice(0, 120), texto: String(texto).trim().slice(0, 2000), data, grupo, criado_em: data,
  })));
}
export const apagarAviso = (id) => apagar("avisos", id);

// ---------- banco de questões ----------
export const listarQuestoes = async () => (await todos("questoes"))
  .sort((a, b) => String(b.atualizado_em || "").localeCompare(String(a.atualizado_em || "")));
export function salvarQuestao(id, q, anterior) {
  const multipla = q.tipo === "multipla";
  return gravar("questoes", id, {
    disciplina: String(q.disciplina || "").trim().slice(0, 120), tema: String(q.tema || "").trim().slice(0, 120),
    dificuldade: ["facil", "media", "dificil"].includes(q.dificuldade) ? q.dificuldade : "media",
    tipo: multipla ? "multipla" : "discursiva", enunciado: String(q.enunciado || "").slice(0, 10000),
    alternativas: multipla ? (q.alternativas || []).slice(0, 5).map((x) => String(x || "").slice(0, 2000)) : [],
    correta: multipla ? Number(q.correta) : null, resolucao: String(q.resolucao || "").slice(0, 10000),
    criado_em: anterior?.criado_em || agoraISO(), atualizado_em: agoraISO(),
  });
}
export const apagarQuestao = (id) => apagar("questoes", id);

// ---------- listas e gabaritos ----------
export const listarListas = async () => (await todos("listas"))
  .sort((a, b) => String(b.atualizado_em || "").localeCompare(String(a.atualizado_em || "")));
/**
 * Salva a lista (com as questões copiadas SEM a resposta) e o gabarito à parte,
 * que só abre para o aluno depois de "libera_em".
 */
export async function salvarLista(id, l, questoesBanco, anterior) {
  const { fs } = await fb();
  const escolhidas = l.questoes.map((qid) => questoesBanco.find((q) => q.id === qid)).filter(Boolean);
  const libera = l.libera_em ? fs.Timestamp.fromDate(new Date(l.libera_em)) : null;
  const dados = {
    titulo: String(l.titulo || "").trim().slice(0, 160), turma: l.turma, aula: l.aula || "",
    instrucoes: String(l.instrucoes || "").slice(0, 5000), prazo: l.prazo || "", libera_em: libera,
    status: l.status === "publicada" ? "publicada" : "rascunho",
    questoes: escolhidas.map((q) => ({ id: q.id, tipo: q.tipo, enunciado: q.enunciado, alternativas: q.alternativas || [] })),
    ids: escolhidas.map((q) => q.id),
    criado_em: anterior?.criado_em || agoraISO(), atualizado_em: agoraISO(),
  };
  const novoId = await gravar("listas", id, dados);
  await gravar("gabaritos", novoId, {
    turma: l.turma, libera_em: libera,
    respostas: escolhidas.map((q) => ({ id: q.id, correta: q.tipo === "multipla" ? q.correta : null, resolucao: q.resolucao || "" })),
  });
  return novoId;
}
export async function apagarLista(id) { await apagar("listas", id); await apagar("gabaritos", id).catch(() => {}); }

// ---------- notas e progresso ----------
export async function notasDaTurma(turma) {
  const { db, fs } = await fb();
  return lista(await fs.getDocs(fs.query(fs.collection(db, "notas"), fs.where("turma", "==", turma))));
}
export const idNota = (atividadeId, uid) => `${String(atividadeId).replace(/[/:]/g, "_")}__${uid}`;
export function salvarNota({ aluno, turma, atividade, atividadeId, valor, feedback }) {
  return gravar("notas", idNota(atividadeId, aluno), {
    aluno, turma, atividade: String(atividade).slice(0, 160), atividadeId: String(atividadeId),
    valor: Number(valor), feedback: String(feedback || "").slice(0, 4000), data: agoraISO().slice(0, 10), criado_em: agoraISO(),
  });
}
export const apagarNota = (atividadeId, uid) => apagar("notas", idNota(atividadeId, uid));
export async function progressoDe(uid) {
  const { db, fs } = await fb();
  try { const s = await fs.getDoc(fs.doc(db, "progresso", uid)); return s.exists() ? s.data() : {}; } catch { return {}; }
}

/** Atividades de uma turma: materiais de aula com prazo e listas (com prazo). */
export function atividadesDaTurma(turma, aulas, listas) {
  const itens = [];
  aulas.filter((a) => a.turma === turma).forEach((a) => (a.materiais || []).forEach((m, i) => {
    if (m.prazo) itens.push({ id: `${a.id}:${m._i ?? i}`, titulo: m.titulo || "Atividade", prazo: m.prazo, origem: `Aula ${a.numero ?? ""} · ${a.titulo}`, publicada: a.status === "publicada" });
  }));
  listas.filter((l) => l.turma === turma && l.prazo).forEach((l) => itens.push({ id: `lista:${l.id}`, titulo: l.titulo, prazo: l.prazo, origem: "Lista de exercícios", publicada: l.status === "publicada" }));
  return itens.sort((a, b) => String(a.prazo).localeCompare(String(b.prazo)));
}

export const listarNotas = () => todos("notas");
/** Progresso de todos os alunos: { uid: { aulasVistas, feitas } } */
export async function listarProgresso() {
  const l = await todos("progresso").catch(() => []);
  return Object.fromEntries(l.map((p) => [p.id, p]));
}
/** Pendências de correção: atividade entregue pelo aluno e ainda sem nota. */
export function paraCorrigir(alunos, turmas, aulas, listas, progresso, notas) {
  const comNota = new Set(notas.map((n) => idNota(n.atividadeId, n.aluno)));
  const itens = [];
  for (const t of turmas) {
    const ativs = atividadesDaTurma(t.id, aulas, listas);
    for (const a of alunos.filter((x) => x.aprovadas.includes(t.id))) {
      const feitas = progresso[a.id]?.feitas || {};
      for (const at of ativs) if (feitas[at.id] && !comNota.has(idNota(at.id, a.id))) itens.push({ aluno: a, turma: t, atividade: at });
    }
  }
  return itens;
}

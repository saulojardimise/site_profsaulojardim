// ============================================================
// FOLHAS — a cópia de um material para um aluno (ou uma turma).
// O material original nunca é preenchido: cada folha nasce em branco.
// Quem tem o link da folha (o id dela) pode abrir e escrever enquanto ela
// estiver aberta; só o professor dono muda o estado (iniciar, concluir…).
//
// folhas/<id>:               { dono, material, titulo, capa, aluno_nome, sessoes: [ISO],
//                              preparada, concluida, reabrir, liberado_ate, iniciado_em,
//                              criado_em, atualizado_em }
// folhas/<id>/estado/<pNNN>: { n, campos: {campoId: texto}, cores, tams, textos: {id: {x,y,t}},
//                              tracos: {id: {tipo,cor,d}}, selos: {id: {x,y,tipo,s}} }
// folhas/<id>/imagens/<id>:  { n, x, y, w, ar, src }  (imagem colada pelo professor)
// folhas/<id>/presenca/aluno: { pagina, ativo, em }
// folhas/<id>/presenca/video: { k, estado, t, cc, em }  (vídeo do YouTube: a turma acompanha o professor)
// folhas/<id>/presenca/aula:  { foiPara, em }  (o professor passou para outro Board da turma)
// liberado_ate = o n (identidade) da última página que a turma vê depois de concluído
// O estado fica por página e em "mapas" (não listas): professor e aluno
// escrevem ao mesmo tempo e o banco junta as mudanças sem um apagar o outro.
// ============================================================
import { DEMO, store, DONO } from "./core.js";
import { fb, iso } from "./firebase.js";

const pid = (n) => `p${String(n).padStart(3, "0")}`;

// ---------- Modo demonstração ----------
const KEY = "demo_folhas_v1";
const demoList = () => { try { return JSON.parse(store.get(KEY)) || []; } catch { return []; } };
const demoSave = (l) => store.set(KEY, JSON.stringify(l));

const daBase = (d) => {
  const a = d.data();
  return { id: d.id, dono: a.dono || "", material: a.material, titulo: a.titulo || "Board", capa: a.capa || "",
    aluno_nome: a.aluno_nome || "", turma: a.turma || "", sessoes: Array.isArray(a.sessoes) ? a.sessoes : [],
    concluida: !!a.concluida, liberado_ate: a.liberado_ate ?? null, preparada: !!a.preparada, reabrir: !!a.reabrir,
    iniciado_em: iso(a.iniciado_em) || "", criado_em: iso(a.criado_em) || "", atualizado_em: iso(a.atualizado_em) || "" };
};
const ordenar = (l) => l.sort((a, b) => (b.criado_em || "").localeCompare(a.criado_em || ""));

// ---------- Conversão entre a lousa (listas) e o banco (mapas por página) ----------
/** Estado da lousa → { n: {campos, textos, tracos} } só com o que é de cada página. */
export function porPagina(estado, paginas) {
  const r = {};
  for (const p of paginas) {
    const campos = {}, cores = {}, tams = {};
    for (const c of p.campos || []) {
      const v = estado.campos?.[c.id]; if (v) campos[c.id] = v;
      if (v && estado.cores?.[c.id]) cores[c.id] = estado.cores[c.id];
      if (estado.tams?.[c.id] && estado.tams[c.id] !== 1) tams[c.id] = estado.tams[c.id];
    }
    const textos = {}, tracos = {}, selos = {};
    for (const t of estado.textos || []) if (t.n === p.n && t.t) {
      const o = { x: t.x, y: t.y, t: t.t };
      if (t.s && t.s !== 1) o.s = t.s;
      if (t.c) o.c = t.c;
      textos[t.id] = o;
    }
    for (const t of estado.tracos || []) if (t.n === p.n) tracos[t.id] = t.s && t.s !== 1 ? { tipo: t.tipo, cor: t.cor, d: t.d, s: t.s } : { tipo: t.tipo, cor: t.cor, d: t.d };
    for (const t of estado.selos || []) if (t.n === p.n) selos[t.id] = { x: t.x, y: t.y, tipo: t.tipo, s: t.s || 1 };
    r[p.n] = { campos, cores, tams, textos, tracos, selos };
  }
  return r;
}
/** Página do banco → pedaço do estado da lousa. */
export function daPagina(n, pg) {
  return {
    campos: { ...(pg?.campos || {}) },
    cores: { ...(pg?.cores || {}) },
    tams: { ...(pg?.tams || {}) },
    textos: Object.entries(pg?.textos || {}).map(([id, t]) => ({ id, n, x: t.x, y: t.y, t: t.t, s: t.s || 1, ...(t.c ? { c: t.c } : {}) })),
    tracos: Object.entries(pg?.tracos || {}).map(([id, t]) => (t.s && t.s !== 1 ? { id, n, tipo: t.tipo, cor: t.cor, d: t.d, s: t.s } : { id, n, tipo: t.tipo, cor: t.cor, d: t.d })),
    selos: Object.entries(pg?.selos || {}).map(([id, t]) => ({ id, n, x: t.x, y: t.y, tipo: t.tipo, s: t.s || 1 })),
  };
}
export const vazia = () => ({ campos: {}, cores: {}, tams: {}, textos: {}, tracos: {}, selos: {} });
/** Compara duas páginas sem depender da ordem das chaves. */
const canon = (v) => (v && typeof v === "object" && !Array.isArray(v)
  ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}"
  : JSON.stringify(v ?? null));
const norm = (p) => ({ campos: p?.campos || {}, cores: p?.cores || {}, tams: p?.tams || {}, textos: p?.textos || {}, tracos: p?.tracos || {}, selos: p?.selos || {} });
export const iguais = (a, b) => canon(norm(a)) === canon(norm(b));
/**
 * Junção em 3 vias de uma página: base = última versão do servidor que eu conhecia,
 * local = o que está na minha tela, remoto = o que acabou de chegar.
 * Começa com o remoto; o que EU mudei em relação à base vale o meu (e o que apaguei, apaga).
 */
export function mesclar(base, local, remoto) {
  const b = norm(base), l = norm(local), r = norm(remoto), out = {};
  for (const k of ["campos", "cores", "tams", "textos", "tracos", "selos"]) {
    const junto = { ...r[k] };
    for (const chave of new Set([...Object.keys(b[k]), ...Object.keys(l[k])])) {
      if (canon(l[k][chave]) === canon(b[k][chave])) continue; // não mexi nessa chave
      if (chave in l[k]) junto[chave] = l[k][chave]; else delete junto[chave];
    }
    out[k] = junto;
  }
  return out;
}

// ---------- Criar / listar ----------
/**
 * Cria uma folha em branco do material. Nasce "preparada": quem abrir o link
 * vê um aviso de espera até o professor tocar em "Iniciar aula".
 */
export async function criarFolha(material, alunoNome = "", turma = "") {
  const base = { material: material.id, titulo: material.titulo, capa: material.capa || "", aluno_nome: String(alunoNome).slice(0, 80),
    ...(turma ? { turma: String(turma).slice(0, 80) } : {}),
    sessoes: [], concluida: false, preparada: true, reabrir: false, liberado_ate: null };
  if (DEMO) {
    const l = demoList();
    const id = "f" + Date.now() + Math.random().toString(36).slice(2, 5);
    l.unshift({ id, dono: "demo-prof", ...base, criado_em: new Date().toISOString(), estado: {} });
    demoSave(l);
    return id;
  }
  const { fs, F, auth } = await fb();
  const ref = F.doc(F.collection(fs, "folhas"));
  await F.setDoc(ref, { ...base, dono: DONO, criado_em: F.serverTimestamp(), atualizado_em: F.serverTimestamp() });
  return ref.id;
}

/** Folhas deste material (só as do professor logado). */
export async function folhasDoMaterial(materialId) {
  if (DEMO) return ordenar(demoList().filter((f) => f.material === materialId).map(({ estado, ...f }) => f));
  const { fs, F, auth } = await fb();
  const q = F.query(F.collection(fs, "folhas"), F.where("dono", "==", DONO), F.where("material", "==", materialId));
  return ordenar((await F.getDocs(q)).docs.map(daBase));
}

/** Boards de uma turma (para trocar de um para outro durante a aula). */
export async function folhasDaTurma(turma) {
  if (!turma) return [];
  if (DEMO) return ordenar(demoList().filter((f) => f.turma === turma).map(({ estado, ...f }) => f));
  const { fs, F } = await fb();
  return ordenar((await F.getDocs(F.query(F.collection(fs, "folhas"), F.where("turma", "==", turma)))).docs.map(daBase));
}

export async function renomearFolha(id, aluno_nome) {
  if (DEMO) { const l = demoList(); const f = l.find((x) => x.id === id); if (f) f.aluno_nome = aluno_nome; return demoSave(l); }
  const { fs, F } = await fb();
  await F.updateDoc(F.doc(fs, "folhas", id), { aluno_nome: String(aluno_nome).slice(0, 80), atualizado_em: F.serverTimestamp() });
}

// ---------- Uma folha ----------
export async function carregarFolha(id) {
  if (DEMO) {
    const f = demoList().find((x) => x.id === id);
    if (!f) throw new Error("Board não encontrado.");
    return f;
  }
  const { fs, F } = await fb();
  const d = await F.getDoc(F.doc(fs, "folhas", id));
  if (!d.exists()) throw new Error("Board não encontrado.");
  return daBase(d);
}

/** Avisa quando a folha muda (ex.: concluída/reaberta). Devolve a função para parar. */
export async function ouvirFolha(id, aoMudar) {
  if (DEMO) return () => {};
  const { fs, F } = await fb();
  return F.onSnapshot(F.doc(fs, "folhas", id), (d) => { if (d.exists()) aoMudar(daBase(d)); });
}

/** Avisa a cada mudança no que foi escrito/riscado: aoMudar(n, pagina). */
export async function ouvirEstado(id, aoMudar) {
  if (DEMO) {
    const f = demoList().find((x) => x.id === id);
    Object.entries(f?.estado || {}).forEach(([n, pg]) => aoMudar(Number(n), pg));
    return () => {};
  }
  const { fs, F } = await fb();
  return F.onSnapshot(F.collection(fs, "folhas", id, "estado"), (snap) => {
    snap.docs.forEach((d) => {
      // também as versões com escrita nossa pendente: elas já trazem a mudança do outro
      const pg = d.data();
      aoMudar(pg.n, { campos: pg.campos || {}, cores: pg.cores || {}, tams: pg.tams || {}, textos: pg.textos || {}, tracos: pg.tracos || {}, selos: pg.selos || {} });
    });
  });
}

/** Grava só o que mudou numa página (o resto, escrito pelo outro, fica como está). */
export async function salvarPagina(id, n, antes, depois) {
  if (DEMO) {
    const l = demoList(); const f = l.find((x) => x.id === id);
    if (f) { f.estado = { ...(f.estado || {}), [n]: depois }; demoSave(l); }
    return;
  }
  const { fs, F } = await fb();
  const parte = (k) => {
    const r = {};
    const a = antes?.[k] || {}, b = depois[k] || {};
    for (const [chave, v] of Object.entries(b)) if (canon(a[chave]) !== canon(v)) r[chave] = v;
    for (const chave of Object.keys(a)) if (!(chave in b)) r[chave] = F.deleteField();
    return r;
  };
  // partes sem mudança ficam de fora: um mapa vazio no "merge" apagaria o que o outro escreveu
  const dados = { n };
  for (const k of ["campos", "cores", "tams", "textos", "tracos", "selos"]) { const r = parte(k); if (Object.keys(r).length) dados[k] = r; }
  await F.setDoc(F.doc(fs, "folhas", id, "estado", pid(n)), dados, { merge: true });
}

/** Última página em que alguém escreveu, riscou ou marcou (0 = nada ainda). */
export async function ultimaPaginaUsada(id) {
  if (DEMO) { const f = demoList().find((x) => x.id === id); return Math.max(0, ...Object.keys(f?.estado || {}).map(Number)); }
  const { fs, F } = await fb();
  const snap = await F.getDocs(F.collection(fs, "folhas", id, "estado"));
  let n = 0;
  snap.docs.forEach((d) => {
    const pg = d.data();
    const usado = ["campos", "textos", "tracos", "selos"].some((k) => Object.keys(pg[k] || {}).length);
    if (usado && pg.n > n) n = pg.n;
  });
  return n;
}

// ---------- Onde o aluno está (a professora vê em tempo real) ----------
/** Aluno: avisa em qual página está. ativo=false quando sai da tela. */
export async function marcarPresenca(id, pagina, ativo = true) {
  if (DEMO) return;
  const { fs, F } = await fb();
  await F.setDoc(F.doc(fs, "folhas", id, "presenca", "aluno"), { pagina, ativo, em: F.serverTimestamp() });
}
/** Professora: aoMudar({ pagina, ativo, em }) a cada mudança. */
export async function ouvirPresenca(id, aoMudar) {
  if (DEMO) return () => {};
  const { fs, F } = await fb();
  return F.onSnapshot(F.doc(fs, "folhas", id, "presenca", "aluno"), (d) => {
    if (!d.exists()) return aoMudar(null);
    const a = d.data();
    aoMudar({ pagina: a.pagina, ativo: !!a.ativo, em: iso(a.em) || new Date().toISOString() });
  });
}

// ---------- Frequência: aluno abriu o Board da turma durante a aula ----------
// frequencia/<folha>__<uid> (fica no site: o professor vê na página da turma)
export async function registrarFrequencia(folha, user) {
  if (DEMO || !folha.turma) return;
  const { fs, F } = await fb();
  const ref = F.doc(fs, "frequencia", `${folha.id}__${user.id}`);
  const agora = new Date().toISOString();
  const s = await F.getDoc(ref).catch(() => null);
  await F.setDoc(ref, { folha: folha.id, turma: folha.turma, aluno: user.id, nome: String(user.nome || "").slice(0, 120),
    primeira: s?.exists() ? s.data().primeira : agora, ultima: agora });
}

// ---------- Onde o professor está (a turma acompanha durante a aula) ----------
// folhas/<id>/presenca/professor: { pagina, ativo, guiar, em }
/** Professor: avisa a página em que está, se está com o Board aberto e se a turma deve segui-lo. */
export async function marcarProfessor(id, { pagina, ativo, guiar }) {
  if (DEMO) return;
  const { fs, F } = await fb();
  await F.setDoc(F.doc(fs, "folhas", id, "presenca", "professor"), { pagina: Math.round(Number(pagina) || 1), ativo: !!ativo, guiar: !!guiar, em: F.serverTimestamp() });
}
/** Turma: aoMudar({ pagina, ativo, guiar, em }) a cada mudança (null se não houver registro). */
export async function ouvirProfessor(id, aoMudar) {
  if (DEMO) return () => {};
  const { fs, F } = await fb();
  return F.onSnapshot(F.doc(fs, "folhas", id, "presenca", "professor"), (d) => {
    if (!d.exists()) return aoMudar(null);
    const a = d.data();
    aoMudar({ pagina: Number(a.pagina), ativo: !!a.ativo, guiar: !!a.guiar, em: iso(a.em) || new Date().toISOString() });
  });
}

// ---------- Vídeo do YouTube no Board ----------
/** Professor: play, pause, ponto e legenda do vídeo. k = "página:link". */
export async function marcarVideo(id, { k, estado, t, cc = "" }) {
  if (DEMO) return;
  const { fs, F } = await fb();
  await F.setDoc(F.doc(fs, "folhas", id, "presenca", "video"),
    { k: String(k), estado, t: Math.max(0, Math.round(Number(t || 0) * 10) / 10), cc: String(cc || "").slice(0, 10), em: F.serverTimestamp() });
}
export async function ouvirVideo(id, aoMudar) {
  if (DEMO) return () => {};
  const { fs, F } = await fb();
  return F.onSnapshot(F.doc(fs, "folhas", id, "presenca", "video"), (d) => {
    const a = d.exists() ? d.data() : null;
    aoMudar(a ? { k: a.k, estado: a.estado, t: Number(a.t) || 0, cc: a.cc, em: iso(a.em) || new Date().toISOString() } : null);
  }, () => {});
}

// ---------- Trocar de Board durante a aula ----------
/** Professor: passou deste Board para outro da mesma turma (a turma vai junto). */
export async function irParaBoard(id, novo) {
  if (DEMO) return;
  const { fs, F } = await fb();
  await F.setDoc(F.doc(fs, "folhas", id, "presenca", "aula"), { foiPara: novo, em: F.serverTimestamp() });
}
/** Professor: voltou para este Board; quem estiver nele fica nele. */
export async function limparTroca(id) {
  if (DEMO) return;
  const { fs, F } = await fb();
  await F.deleteDoc(F.doc(fs, "folhas", id, "presenca", "aula"));
}
/** O professor está com este Board aberto agora? */
export async function professorEstaEm(id) {
  if (DEMO) return false;
  const { fs, F } = await fb();
  const d = await F.getDoc(F.doc(fs, "folhas", id, "presenca", "professor"));
  return d.exists() && !!d.data().ativo && Date.now() - new Date(iso(d.data().em) || 0).getTime() < 70000;
}
export async function ouvirTroca(id, aoMudar) {
  if (DEMO) return () => {};
  const { fs, F } = await fb();
  return F.onSnapshot(F.doc(fs, "folhas", id, "presenca", "aula"), (d) => {
    const a = d.exists() ? d.data() : null;
    aoMudar(a?.foiPara ? { foiPara: a.foiPara, em: iso(a.em) || new Date().toISOString() } : null);
  }, () => {});
}

/**
 * Conclui (trava para o aluno) ou reabre. liberado_ate = última página que o aluno pode ver
 * depois de concluído (null = todas). Reabrir libera todas de novo.
 */
/** "Iniciar aula": libera o Board preparado para o aluno. */
export async function iniciarFolha(id) {
  // vale para a folha nova (preparada) e para a continuada (reabre e avisa o aluno de novo)
  const ch = { preparada: false, reabrir: false, concluida: false, liberado_ate: null };
  if (DEMO) { const l = demoList(); const f = l.find((x) => x.id === id); if (f) Object.assign(f, ch, { iniciado_em: new Date().toISOString(), sessoes: [...(f.sessoes || []), new Date().toISOString()].slice(-50) }); return demoSave(l); }
  const { fs, F } = await fb();
  await F.updateDoc(F.doc(fs, "folhas", id), { ...ch, sessoes: F.arrayUnion(new Date().toISOString()), iniciado_em: F.serverTimestamp(), atualizado_em: F.serverTimestamp() });
}
/** O que o aluno pode ver: Boards preparados ficam escondidos até a teacher iniciar a aula. */
export const visiveisAoAluno = (lista) => (lista || []).filter((f) => !f.preparada);

export async function concluirFolha(id, concluida, liberado_ate = null) {
  const ch = { concluida: !!concluida, liberado_ate: concluida ? liberado_ate : null, ...(concluida ? { preparada: false } : {}) };
  if (DEMO) { const l = demoList(); const f = l.find((x) => x.id === id); if (f) Object.assign(f, ch); return demoSave(l); }
  const { fs, F } = await fb();
  await F.updateDoc(F.doc(fs, "folhas", id), { ...ch, atualizado_em: F.serverTimestamp() });
}

// ---------- Imagens coladas (professora) ----------
export async function ouvirImagens(id, aoMudar) {
  if (DEMO) return () => {};
  const { fs, F } = await fb();
  return F.onSnapshot(F.collection(fs, "folhas", id, "imagens"), (snap) => {
    if (snap.metadata?.hasPendingWrites) return;
    aoMudar(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}
export async function salvarImagem(id, im, novo) {
  if (DEMO) return;
  const { fs, F } = await fb();
  const ref = F.doc(fs, "folhas", id, "imagens", im.id);
  if (novo) await F.setDoc(ref, { n: im.n, x: im.x, y: im.y, w: im.w, ar: im.ar, src: im.src });
  else await F.updateDoc(ref, { x: im.x, y: im.y, w: im.w });
}
export async function apagarImagem(id, imId) {
  if (DEMO) return;
  const { fs, F } = await fb();
  await F.deleteDoc(F.doc(fs, "folhas", id, "imagens", imId));
}

// ---------- Excluir ----------
async function apagar(ids) {
  const { fs, F } = await fb();
  for (const id of ids) {
    const [est, imgs] = await Promise.all([F.getDocs(F.collection(fs, "folhas", id, "estado")), F.getDocs(F.collection(fs, "folhas", id, "imagens"))]);
    const b = F.writeBatch(fs);
    [...est.docs, ...imgs.docs].forEach((d) => b.delete(d.ref));
    for (const quem of ["aluno", "professor", "video", "aula"]) b.delete(F.doc(fs, "folhas", id, "presenca", quem));
    b.delete(F.doc(fs, "folhas", id));
    await b.commit();
  }
}
/** "Continuar em outra aula": mesma folha, respostas mantidas. Fica esperando até "Iniciar aula". */
export async function continuarFolha(id) {
  const ch = { reabrir: true };
  if (DEMO) { const l = demoList(); const x = l.find((y) => y.id === id); if (x) Object.assign(x, ch); return demoSave(l); }
  const { fs, F } = await fb();
  await F.updateDoc(F.doc(fs, "folhas", id), { ...ch, atualizado_em: F.serverTimestamp() });
}


export async function excluirFolha(id) {
  if (DEMO) return demoSave(demoList().filter((x) => x.id !== id));
  await apagar([id]);
}
export async function excluirFolhasDoMaterial(materialId) {
  if (DEMO) return demoSave(demoList().filter((x) => x.material !== materialId));
  const l = await folhasDoMaterial(materialId);
  await apagar(l.map((f) => f.id));
  return l.length;
}

/** Uma página saiu do Board original: quem via até ela passa a ver até a anterior (nAntes). */
export async function ajustarLiberadas(folhas, n, nAntes) {
  for (const f of folhas.filter((x) => x.liberado_ate === n)) {
    if (DEMO) { const l = demoList(); Object.assign(l.find((x) => x.id === f.id) || {}, { liberado_ate: nAntes }); demoSave(l); continue; }
    const { fs, F } = await fb();
    await F.updateDoc(F.doc(fs, "folhas", f.id), { liberado_ate: nAntes, atualizado_em: F.serverTimestamp() });
  }
}

// Leitura dos dados públicos (aulas publicadas e avisos para "todas").
// Ordenação feita no navegador para não exigir índices compostos no Firestore.
import { fb, modoDemo } from "./firebase.js";
import { hojeISO, somaDias } from "./ui.js";
import { mesclar } from "./programacao.js";
import { lerAulasBiblioteca } from "./aluno-dados.js";

/** Aulas com status "publicada", em ordem de número. */
export async function aulasPublicas() {
  if (modoDemo) return demoAulas();
  const { db, fs } = await fb();
  const snap = await fs.getDocs(fs.query(fs.collection(db, "programacao"), fs.where("status", "==", "liberada")));
  const progs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const aulas = await lerAulasBiblioteca([...new Set(progs.map((p) => p.aula))]);
  return progs.map((p) => { const a = aulas.find((x) => x.id === p.aula); return a ? mesclar(a, p) : null; })
    .filter(Boolean)
    .sort((a, b) => String(a.data || "9").localeCompare(String(b.data || "9")) || (a.numero ?? 0) - (b.numero ?? 0));
}

/** Avisos públicos (turma "todas"), do mais novo para o mais antigo. */
export async function avisosPublicos(max = 3) {
  if (modoDemo) return demoAvisos();
  const { db, fs } = await fb();
  const q = fs.query(fs.collection(db, "avisos"), fs.where("turma", "==", "todas"));
  const snap = await fs.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")))
    .slice(0, max);
}

/**
 * Escolhe a aula de destaque: a de hoje; senão a próxima; senão a última dada.
 * Devolve { aula, tipo: "hoje" | "proxima" | "ultima" } ou null.
 */
export function aulaEmDestaque(aulas) {
  const hoje = hojeISO();
  const comData = aulas.filter((a) => a.data);
  const deHoje = comData.find((a) => a.data === hoje);
  if (deHoje) return { aula: deHoje, tipo: "hoje" };
  const futuras = comData.filter((a) => a.data > hoje).sort((a, b) => a.data.localeCompare(b.data));
  if (futuras.length) return { aula: futuras[0], tipo: "proxima" };
  const passadas = comData.filter((a) => a.data < hoje).sort((a, b) => b.data.localeCompare(a.data));
  if (passadas.length) return { aula: passadas[0], tipo: "ultima" };
  // sem datas: a aula liberada de número mais alto
  const ultima = [...aulas].sort((a, b) => (b.numero ?? 0) - (a.numero ?? 0))[0];
  return ultima ? { aula: ultima, tipo: "ultima" } : null;
}

// ---------- modo demonstração (sem Firebase): só para ver o visual ----------
function demoAulas() {
  const h = hojeISO();
  const disc = "Introdução à Economia";
  return [
    { id: "demo1", numero: 1, titulo: "O que é economia", disciplina: disc, data: somaDias(h, -14), hora: "19h às 21h",
      materiais: [{ tipo: "board", titulo: "Slides", url: "#" }, { tipo: "colab", titulo: "Colab", url: "#" }] },
    { id: "demo2", numero: 2, titulo: "Escassez e escolhas", disciplina: disc, data: somaDias(h, -7), hora: "19h às 21h", cor: "cobalto",
      materiais: [{ tipo: "board", titulo: "Slides", url: "#" }, { tipo: "pdf", titulo: "Lista 2", url: "#" }] },
    { id: "demo3", numero: 3, titulo: "Oferta e demanda", disciplina: disc, data: h, hora: "19h às 21h",
      materiais: [{ tipo: "board", titulo: "Slides", url: "#" }, { tipo: "colab", titulo: "Colab", url: "#" }, { tipo: "pdf", titulo: "Lista 3", url: "#" }] },
  ];
}
function demoAvisos() {
  const h = hojeISO();
  return [
    { id: "a1", texto: "Exemplo de aviso: a prova 1 será na sala 204.", data: h },
    { id: "a2", texto: "Exemplo de aviso: a Lista 2 está disponível.", data: somaDias(h, -5) },
  ];
}

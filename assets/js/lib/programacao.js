// Modelo de aulas:
// • disciplinas/{id}  — biblioteca permanente (sem semestre): { nome, descricao }
// • aulas/{id}        — aula da biblioteca: { disciplinaId, disciplina, numero, titulo, descricao, cor,
//                        board: { material, paginas, capa, titulo }, materiais: [ { tipo, titulo, url } ] }
// • programacao/{turma__aula} — a aula numa turma do semestre:
//                        { turma, aula, disciplinaId, status: "liberada" | "oculta", data, hora,
//                          prazos: { "<índice do material>": "AAAA-MM-DD" }, folha, folhaMaterial }
//                        Ajustes só desta turma (a aula padrão não muda):
//                          ocultos: [chave do material]  · extras: [ { tipo, titulo, url, arquivo?, nome? } ] · semBoard: true
// As telas antigas recebem a aula "mesclada" (aula + programação), no mesmo formato de antes.

export const idProgramacao = (turma, aula) => `${turma}__${aula}`;

/** Link da folha do Board da turma (relativo à raiz do site). */
export const linkFolha = (folha, extra = "") => `./board/f.html?id=${encodeURIComponent(folha)}${extra}`;

/** Chave estável de um material da aula padrão (para tirar só de uma turma). */
export const chaveMaterial = (m) => String(m.arquivo || m.url || m.titulo || "");

/** Materiais e Board da aula nesta turma: os da aula padrão, menos os tirados, mais os extras da turma. */
export function ajustarNaTurma(aula, prog) {
  const ocultos = new Set(prog?.ocultos || []);
  const materiais = [
    ...(aula.materiais || []).map((m, i) => ({ ...m, _i: i })).filter((m) => !ocultos.has(chaveMaterial(m))),
    ...(prog?.extras || []).map((m, k) => ({ ...m, _i: `x${k}`, extra: true })),
  ];
  materiais.forEach((m) => delete m.prazo); // aula liberada = tudo disponível; prazos ficam nas listas
  return { materiais, board: prog?.semBoard ? null : aula.board || null };
}

/** Aula da biblioteca + programação de uma turma → formato usado pelas telas. */
export function mesclar(aula, prog) {
  const { materiais, board } = ajustarNaTurma(aula, prog);
  if (prog?.folha && board) materiais.unshift({ tipo: "board", titulo: "Apresentação", url: linkFolha(prog.folha), _i: -1 });
  return {
    id: aula.id,
    prog: prog ? idProgramacao(prog.turma, aula.id) : "",
    turma: prog?.turma || "",
    disciplinaId: aula.disciplinaId || "",
    disciplina: aula.disciplina || "",
    numero: aula.numero ?? 0,
    titulo: aula.titulo || "",
    descricao: aula.descricao || "",
    cor: aula.cor || "marinho",
    capa: board?.capa || aula.capa || "",
    board,
    folha: board ? prog?.folha || "" : "",
    folhaMaterial: prog?.folhaMaterial || "",
    data: "",
    hora: "",
    status: prog?.status === "liberada" ? "publicada" : "rascunho",
    materiais,
  };
}

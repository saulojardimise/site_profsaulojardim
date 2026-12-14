// Modelo de aulas:
// • disciplinas/{id}  — biblioteca permanente (sem semestre): { nome, descricao }
// • aulas/{id}        — aula da biblioteca: { disciplinaId, disciplina, numero, titulo, descricao, cor,
//                        board: { material, paginas, capa, titulo }, materiais: [ { tipo, titulo, url } ] }
// • programacao/{turma__aula} — a aula numa turma do semestre:
//                        { turma, aula, disciplinaId, status: "liberada" | "oculta", data, hora,
//                          prazos: { "<índice do material>": "AAAA-MM-DD" }, folha, folhaMaterial }
// As telas antigas recebem a aula "mesclada" (aula + programação), no mesmo formato de antes.

export const idProgramacao = (turma, aula) => `${turma}__${aula}`;

/** Link da folha do Board da turma (relativo à raiz do site). */
export const linkFolha = (folha, extra = "") => `./board/f.html?id=${encodeURIComponent(folha)}${extra}`;

/** Aula da biblioteca + programação de uma turma → formato usado pelas telas. */
export function mesclar(aula, prog) {
  const materiais = (aula.materiais || []).map((m, i) => {
    const x = { ...m, _i: i }; // índice original: a chave da atividade não muda quando entra o Board
    const prazo = prog?.prazos?.[String(i)];
    if (prazo) x.prazo = prazo; else delete x.prazo;
    return x;
  });
  if (prog?.folha) materiais.unshift({ tipo: "board", titulo: "Apresentação", url: linkFolha(prog.folha), _i: -1 });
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
    capa: aula.board?.capa || aula.capa || "",
    board: aula.board || null,
    folha: prog?.folha || "",
    folhaMaterial: prog?.folhaMaterial || "",
    data: prog?.data || "",
    hora: prog?.hora || "",
    status: prog?.status === "liberada" ? "publicada" : "rascunho",
    materiais,
  };
}

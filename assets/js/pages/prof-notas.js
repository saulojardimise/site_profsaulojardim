// prof-notas.html: quadro de notas por turma e exportação para planilha (CSV).
import { areaProfessor, avisar } from "../lib/prof-shell.js";
import { listarAulas, listarListas, notasDaTurma, atividadesDaTurma, rotuloTurma } from "../lib/prof-dados.js";
import { esc, icone, formatarNota } from "../lib/ui.js";

areaProfessor("notas", async (ctx, main) => {
  const [aulas, listas] = await Promise.all([listarAulas(), listarListas()]);
  const estado = { turma: (ctx.turmas.find((t) => ctx.alunos.some((a) => a.aprovadas.includes(t.id))) || ctx.turmas[0])?.id || "" };

  const desenhar = async () => {
    const notas = estado.turma ? await notasDaTurma(estado.turma).catch(() => []) : [];
    // colunas: atividades da turma + qualquer nota lançada com outra atividade
    const cols = atividadesDaTurma(estado.turma, aulas, listas).map((a) => ({ id: a.id, titulo: a.titulo }));
    for (const n of notas) if (!cols.some((c) => c.id === n.atividadeId)) cols.push({ id: n.atividadeId, titulo: n.atividade });
    const alunos = ctx.alunos.filter((a) => a.aprovadas.includes(estado.turma));
    const valor = (uid, col) => notas.find((n) => n.aluno === uid && n.atividadeId === col)?.valor;
    const media = (uid) => { const v = cols.map((c) => valor(uid, c.id)).filter((x) => typeof x === "number"); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    const t = ctx.turmaDe(estado.turma);

    main.innerHTML = `
      <div class="saudacao"><div><h1>Notas</h1><p>Quadro de notas por turma. A média é a média simples das notas lançadas.</p></div>
        ${alunos.length ? `<button class="btn btn-principal" type="button" id="exportar">${icone("download")}Exportar planilha</button>` : ""}</div>
      <div class="barra-filtros"><select id="sel-turma" aria-label="Turma">${ctx.turmas.map((x) => `<option value="${esc(x.id)}"${x.id === estado.turma ? " selected" : ""}>${esc(rotuloTurma(x))}</option>`).join("")}</select></div>
      ${alunos.length ? `<section class="cartao quadro"><div class="rolagem">
        <table class="tabela-notas">
          <thead><tr><th scope="col">Aluno</th><th scope="col">Matrícula</th>${cols.map((c) => `<th scope="col">${esc(c.titulo)}</th>`).join("")}<th scope="col">Média</th></tr></thead>
          <tbody>${alunos.map((a) => `<tr><th scope="row">${esc(a.nome)}</th><td>${esc(a.matricula || "—")}</td>
            ${cols.map((c) => { const v = valor(a.id, c.id); return `<td>${typeof v === "number" ? esc(formatarNota(v)) : '<span class="legenda">—</span>'}</td>`; }).join("")}
            <td><strong>${media(a.id) === null ? "—" : esc(formatarNota(Math.round(media(a.id) * 10) / 10))}</strong></td></tr>`).join("")}</tbody>
        </table></div></section>` : `<section class="cartao"><p class="vazio">${ctx.turmas.length ? "Nenhum aluno aprovado nesta turma." : "Crie uma turma em Turmas e alunos."}</p></section>`}`;

    main.querySelector("#sel-turma")?.addEventListener("change", (e) => { estado.turma = e.target.value; desenhar(); });
    main.querySelector("#exportar")?.addEventListener("click", () => {
      const num = (v) => (typeof v === "number" ? String(Math.round(v * 100) / 100).replace(".", ",") : "");
      const cel = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
      const linhas = [["Aluno", "Matrícula", "E-mail", ...cols.map((c) => c.titulo), "Média"].map(cel).join(";"),
        ...alunos.map((a) => [cel(a.nome), cel(a.matricula), cel(a.email), ...cols.map((c) => num(valor(a.id, c.id))), num(media(a.id))].join(";"))];
      const blob = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `notas-${(t?.disciplina || "turma").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").toLowerCase()}-${(t?.nome || "").replace(/[^\w]+/g, "-").toLowerCase()}.csv`;
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      avisar("Planilha baixada. Abre no Excel ou no Google Planilhas.");
    });
  };
  await desenhar();
});

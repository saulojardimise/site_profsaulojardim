// aluno-notas.html: notas lançadas pelo professor.
import { areaAluno } from "../lib/aluno-shell.js";
import { minhasNotas } from "../lib/aluno-dados.js";
import { esc, dataCurta, formatarNota } from "../lib/ui.js";

areaAluno("notas", async (ctx, main) => {
  const notas = await minhasNotas(ctx.user.uid);
  main.innerHTML = `
    <div class="saudacao"><div><h1>Notas</h1><p>${esc(ctx.turma?.nome || "Sua turma")}</p></div></div>
    <section class="cartao" aria-labelledby="t-n">
      <h2 id="t-n" class="sr-only">Notas por atividade</h2>
      ${notas.length ? `<ul class="lista-notas">${notas.map((n) => `
        <li>
          <div><p class="ativ-titulo">${esc(n.atividade)}</p>${n.data ? `<p class="legenda">${esc(dataCurta(n.data))}</p>` : ""}</div>
          <span class="nota">${esc(formatarNota(n.valor))}</span>
        </li>`).join("")}</ul>` : '<p class="vazio">Nenhuma nota lançada ainda. Quando o professor lançar, ela aparece aqui.</p>'}
    </section>`;
});

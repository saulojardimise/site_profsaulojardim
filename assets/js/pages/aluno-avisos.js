// aluno-avisos.html: todos os avisos (gerais e da turma). Abrir esta página apaga o ponto do sino.
import { areaAluno, marcarAvisosLidos } from "../lib/aluno-shell.js";
import { esc, icone, dataRelativa, partesAviso } from "../lib/ui.js";

areaAluno("avisos", async (ctx, main) => {
  const avisos = ctx.avisos;
  main.innerHTML = `
    <div class="saudacao"><div><h1>Avisos</h1><p>Recados do professor para você e para a sua turma.</p></div></div>
    <section class="painel" aria-label="Lista de avisos">
      ${avisos.length ? `<ul class="linhas avisos-lista">${avisos.map((a) => {
        const { titulo, corpo } = partesAviso(a);
        return `<li><div class="linha-item">
          <span class="ladrilho">${icone(a.turma === "todas" ? "avisos" : "info")}</span>
          <span class="linha-txt">
            <span class="linha-titulo" style="display:block">${esc(titulo)}</span>
            ${corpo ? `<span class="aviso-corpo" style="display:block">${esc(corpo)}</span>` : ""}
            <span class="legenda" style="display:block;margin-top:6px">${a.turma === "todas" ? "Para todos" : esc(ctx.disciplinaDe({ turma: a.turma }) || "Sua disciplina")}</span>
          </span>
          ${a.data ? `<span class="selo-data">${esc(dataRelativa(a.data))}</span>` : ""}
        </div></li>`;
      }).join("")}</ul>` : '<p class="vazio">Nenhum aviso no momento.</p>'}
    </section>`;
  marcarAvisosLidos(avisos);
});

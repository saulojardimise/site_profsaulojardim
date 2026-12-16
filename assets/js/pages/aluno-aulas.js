// aluno-aulas.html: aulas da turma do aluno, com "marcar como vista".
import { areaAluno } from "../lib/aluno-shell.js";
import { salvarProgresso, turmasAtivas } from "../lib/aluno-dados.js";
import { montarPedidoDisciplinas } from "../lib/pedir-disciplinas.js";
import { esc, dataCurta, capaHTML, resumoMateriais, hojeISO, linkAula } from "../lib/ui.js";

const CHECK = '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';

areaAluno("aulas", async (ctx, main) => {
  const uid = ctx.user.uid;
  const { aulas, progresso } = ctx;
  const hoje = hojeISO();
  const vistas = () => aulas.filter((a) => progresso.aulasVistas[a.id]).length;

  main.innerHTML = `
    <div class="saudacao">
      <div><h1>Minhas aulas</h1><p>${esc(ctx.nomesDisciplinas() || "Suas disciplinas")}</p></div>
    </div>
    ${aulas.length ? `<section class="cartao" aria-label="Meu progresso">
      <div class="barra-topo"><span>Meu progresso</span><span id="contagem">${vistas()} de ${aulas.length} aulas vistas</span></div>
      <div class="barra"><span id="barra-prog" style="width:${Math.round(vistas() / aulas.length * 100)}%"></span></div>
    </section>` : ""}
    ${aulas.length ? `<div class="grade">${aulas.map((a) => {
      const vista = !!progresso.aulasVistas[a.id];
      return `<article class="card-aula${a.data === hoje ? " hoje" : ""}">
        <a class="card-link" href="${linkAula(a)}">
          ${capaHTML(a, { hoje: a.data === hoje })}
          <div class="corpo">
            <p class="rotulo">Aula ${esc(a.numero ?? "")}${a.data ? ` · ${esc(dataCurta(a.data))}` : ""}</p>
            <p class="nome">${esc(a.titulo)}</p>
            ${a.materiais?.length ? `<p class="materiais">${esc(resumoMateriais(a.materiais))}</p>` : ""}
          </div>
        </a>
        <div class="card-pe">
          <button class="btn-vista" type="button" data-id="${esc(a.id)}" aria-pressed="${vista}">${CHECK}<span>${vista ? "Vista" : "Marcar como vista"}</span></button>
        </div>
      </article>`;
    }).join("")}</div>` : '<section class="cartao"><p class="vazio">Ainda não há aulas publicadas nas suas disciplinas.</p></section>'}
    ${ctx.turmas.filter((t) => ctx.aluno.aprovadas.includes(t.id) && t.programa).map((t) => `<details class="cartao bloco-programa">
      <summary>Conteúdo programático · ${esc(t.disciplina || t.nome)}${ctx.turmas.length > 1 && t.nome ? ` (${esc(t.nome)})` : ""}</summary>
      <div class="programa-texto">${esc(t.programa)}</div></details>`).join("")}
    <section class="cartao" aria-labelledby="t-disc">
      <h2 id="t-disc">Minhas disciplinas</h2>
      <div id="pedir-disc"><p class="legenda">Carregando…</p></div>
    </section>`;

  // situação de cada disciplina e pedido de acesso a outras (só da instituição do e-mail)
  turmasAtivas(ctx.user.email).catch(() => []).then((abertas) => {
    montarPedidoDisciplinas(main.querySelector("#pedir-disc"), { user: ctx.user, aluno: ctx.aluno, turmas: abertas });
  });

  main.querySelectorAll(".btn-vista").forEach((b) => b.addEventListener("click", async () => {
    const id = b.dataset.id;
    const nova = !progresso.aulasVistas[id];
    if (nova) progresso.aulasVistas[id] = true; else delete progresso.aulasVistas[id];
    b.setAttribute("aria-pressed", String(nova));
    b.querySelector("span").textContent = nova ? "Vista" : "Marcar como vista";
    const c = main.querySelector("#contagem"), bp = main.querySelector("#barra-prog");
    const atualizar = () => { if (c) c.textContent = `${vistas()} de ${aulas.length} aulas vistas`; if (bp) bp.style.width = `${Math.round(vistas() / aulas.length * 100)}%`; };
    atualizar();
    b.disabled = true;
    try { await salvarProgresso(uid, progresso); }
    catch (e) {
      console.error(e);
      if (nova) delete progresso.aulasVistas[id]; else progresso.aulasVistas[id] = true;
      b.setAttribute("aria-pressed", String(!nova));
      b.querySelector("span").textContent = !nova ? "Vista" : "Marcar como vista";
      atualizar();
      alertaCurto(main, "Não foi possível salvar. Verifique a internet.");
    } finally { b.disabled = false; }
  }));
});

function alertaCurto(main, msg) {
  let el = main.querySelector(".toast");
  if (!el) { el = document.createElement("p"); el.className = "toast"; el.setAttribute("role", "status"); main.append(el); }
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 3500);
}

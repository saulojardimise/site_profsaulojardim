// aluno-atividades.html: pendências e entregues.
// Na v1, uma atividade é um material de aula com prazo (Board, lista em PDF, Colab…).
// O aluno abre e marca como entregue; correção e nota vêm na próxima versão.
import { areaAluno } from "../lib/aluno-shell.js";
import { aulasDaTurma, meuProgresso, salvarProgresso, atividadesDasAulas } from "../lib/aluno-dados.js";
import { esc, urlSegura, dataCurta, seloPrazo, rotuloMaterial } from "../lib/ui.js";

areaAluno("atividades", async (ctx, main) => {
  const uid = ctx.user.uid;
  const [aulas, progresso] = await Promise.all([
    aulasDaTurma(ctx.aluno.turma),
    meuProgresso(uid).catch(() => ({ aulasVistas: {}, feitas: {} })),
  ]);

  const desenhar = () => {
    const todas = atividadesDasAulas(aulas, progresso.feitas);
    const pend = todas.filter((a) => !a.entregue), feitas = todas.filter((a) => a.entregue);
    main.innerHTML = `
      <div class="saudacao"><div><h1>Atividades</h1><p>${pend.length ? `${pend.length} ${pend.length === 1 ? "pendente" : "pendentes"}` : "Nada pendente"}</p></div></div>
      <section class="cartao" aria-labelledby="t-p">
        <h2 id="t-p">Pendentes</h2>
        ${pend.length ? `<ul class="lista-ativ">${pend.map(item).join("")}</ul>` : `<p class="vazio">${todas.length ? "Tudo entregue. Bom trabalho!" : "Nenhuma atividade com prazo por enquanto."}</p>`}
      </section>
      ${feitas.length ? `<section class="cartao" aria-labelledby="t-e"><h2 id="t-e">Entregues</h2><ul class="lista-ativ">${feitas.map(item).join("")}</ul></section>` : ""}
      <p class="legenda">Marque como entregue depois de fazer a atividade. A correção e a nota aparecem em Notas, quando o professor lançar.</p>`;

    main.querySelectorAll("[data-entregar]").forEach((b) => b.addEventListener("click", async () => {
      const k = b.dataset.entregar, marcar = !progresso.feitas[k];
      if (marcar) progresso.feitas[k] = true; else delete progresso.feitas[k];
      b.disabled = true;
      try { await salvarProgresso(uid, progresso); desenhar(); }
      catch (e) {
        console.error(e);
        if (marcar) delete progresso.feitas[k]; else progresso.feitas[k] = true;
        b.disabled = false;
        b.closest("li").querySelector(".erro-item").hidden = false;
      }
    }));
    const alvo = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (alvo) { alvo.classList.add("destacado"); alvo.scrollIntoView({ block: "center" }); }
  };
  desenhar();
});

function item(at) {
  const m = at.material;
  return `<li class="ativ" id="${esc(at.chave)}">
    <div class="ativ-txt">
      <p class="ativ-titulo">${esc(m.titulo || rotuloMaterial(m))}</p>
      <p class="legenda">Aula ${esc(at.aula.numero ?? "")} · ${esc(at.aula.titulo)} · até ${esc(dataCurta(at.prazo))}</p>
      <p class="erro erro-item" hidden>Não foi possível salvar. Tente de novo.</p>
    </div>
    ${seloPrazo(at)}
    <div class="ativ-acoes">
      ${m.url ? `<a class="btn btn-gelo btn-pequeno" href="${esc(urlSegura(m.url))}" target="_blank" rel="noopener">Abrir</a>` : ""}
      ${at.entregue
        ? `<button class="btn btn-secundario btn-pequeno" type="button" data-entregar="${esc(at.chave)}">Desfazer</button>`
        : `<button class="btn btn-principal btn-pequeno" type="button" data-entregar="${esc(at.chave)}">Marcar como entregue</button>`}
    </div>
  </li>`;
}

// prof.html: Início do professor — aula de hoje (Apresentar agora), solicitações e entregas para corrigir.
import { areaProfessor, contarSolicitacoes, atualizarContadorSolic, avisar } from "../lib/prof-shell.js";
import { listarAulas, listarListas, listarNotas, listarProgresso, paraCorrigir, aprovarEm, recusarEm, rotuloTurma } from "../lib/prof-dados.js";
import { aulaEmDestaque } from "../lib/dados.js";
import { esc, icone, urlSegura, dataLonga, dataCurta, hojeISO } from "../lib/ui.js";

areaProfessor("inicio", async (ctx, main) => {
  const [aulas, listas, notas, progresso] = await Promise.all([listarAulas(), listarListas(), listarNotas(), listarProgresso()]);
  const corrigir = paraCorrigir(ctx.alunos, ctx.turmas, aulas, listas, progresso, notas);
  const publicadas = aulas.filter((a) => a.status === "publicada");
  const hoje = hojeISO();
  const proximas = aulas.filter((a) => a.data && a.data >= hoje).sort((a, b) => a.data.localeCompare(b.data));

  const desenhar = () => {
    const solic = ctx.alunos.filter((a) => !a.bloqueado).flatMap((a) => a.pendentes.map((t) => ({ aluno: a, turma: t })));
    atualizarContadorSolic(solic.length);
    main.innerHTML = `
      <div class="saudacao"><div><h1>Olá, ${esc(ctx.nome)}!</h1><p>Veja o que precisa da sua atenção.</p></div></div>
      <div class="metricas">
        <a class="metrica" href="prof-turmas.html#solicitacoes"><span class="metrica-num">${solic.length}</span><span>${solic.length === 1 ? "solicitação pendente" : "solicitações pendentes"}</span></a>
        <a class="metrica" href="prof-entregas.html"><span class="metrica-num">${corrigir.length}</span><span>${corrigir.length === 1 ? "entrega para corrigir" : "entregas para corrigir"}</span></a>
        <a class="metrica" href="prof-aulas.html"><span class="metrica-num">${publicadas.length}</span><span>${publicadas.length === 1 ? "aula publicada" : "aulas publicadas"}</span></a>
        <a class="metrica" href="prof-turmas.html#alunos"><span class="metrica-num">${ctx.alunos.filter((a) => a.aprovadas.length).length}</span><span>alunos com acesso</span></a>
      </div>
      <div class="paineis">
        ${painelAula(aulas, ctx)}
        ${painelSolicitacoes(solic, ctx)}
        ${painelProximas(proximas, ctx)}
        ${painelCorrigir(corrigir)}
      </div>`;
    main.querySelectorAll("[data-aprovar],[data-recusar]").forEach((b) => b.addEventListener("click", async () => {
      const aprovar = !!b.dataset.aprovar;
      const [uid, turma] = (b.dataset.aprovar || b.dataset.recusar).split("|");
      const aluno = ctx.alunos.find((a) => a.id === uid);
      b.disabled = true;
      try { await (aprovar ? aprovarEm(aluno, turma) : recusarEm(aluno, turma)); avisar(aprovar ? "Acesso aprovado." : "Pedido recusado."); desenhar(); }
      catch (e) { console.error(e); avisar("Não foi possível salvar. Tente de novo.", "erro"); b.disabled = false; }
    }));
  };
  desenhar();
});

function painelAula(aulas, ctx) {
  const d = aulaEmDestaque(aulas);
  if (!d) return `<section class="painel painel-aula"><div class="painel-aula-faixa">${icone("calendario")}<span>Aula de hoje</span></div>
    <div class="painel-aula-corpo"><p class="vazio">Nenhuma aula liberada com data. Libere as aulas na programação da turma.</p><a class="btn btn-principal" href="prof-aulas.html#programacao">Programação das turmas ${icone("seta")}</a></div></section>`;
  const { aula, tipo } = d;
  const t = ctx.turmaDe(aula.turma);
  const board = (aula.materiais || []).find((m) => m.tipo === "board");
  const quando = [dataLonga(aula.data), aula.hora].filter(Boolean).join(" · ");
  return `<section class="painel painel-aula" aria-labelledby="t-hoje">
    <div class="painel-aula-faixa">${icone("calendario")}<span id="t-hoje">${{ hoje: "Aula de hoje", proxima: "Próxima aula", ultima: "Última aula" }[tipo]}</span></div>
    <div class="painel-aula-corpo">
      <h2>${esc(aula.disciplina || t?.disciplina || aula.titulo)}</h2>
      <p class="subtitulo">Aula ${esc(aula.numero ?? "")} — ${esc(aula.titulo)}</p>
      <div class="quando">${quando ? `<span class="data">${icone("calendario")}${esc(quando)}</span>` : ""}${t?.nome ? `<span class="chip-turma">${esc(t.nome)}</span>` : ""}
        <span class="selo ${aula.status === "publicada" ? "selo-ok" : "selo-aviso"}">${aula.status === "publicada" ? "Publicada" : "Rascunho"}</span></div>
      <div class="acoes">
        ${board ? `<a class="btn btn-principal btn-apresentar" href="${esc(urlSegura(board.url))}" target="_blank" rel="noopener">${icone("play")}Apresentar agora</a>`
          : `<a class="btn btn-principal" href="prof-aulas.html#programacao">${aula.board ? "Preparar Board da turma" : "Ver programação"}</a>`}
        <a class="btn btn-gelo" href="prof-aulas.html#programacao">Programação da turma</a>
      </div>
    </div>
  </section>`;
}

function painelSolicitacoes(solic, ctx) {
  return `<section class="painel" aria-labelledby="t-sol">
    <div class="painel-topo">${icone("turmas")}<h2 id="t-sol">Solicitações de acesso</h2>${solic.length ? `<span class="contador">${solic.length}</span>` : ""}</div>
    ${solic.length ? `<ul class="linhas">${solic.slice(0, 4).map(({ aluno, turma }) => `
      <li><div class="linha-item">
        <span class="ladrilho" aria-hidden="true">${esc((aluno.nome || "?").trim()[0]?.toUpperCase() || "?")}</span>
        <span class="linha-txt"><span class="linha-titulo" style="display:block">${esc(aluno.nome)}</span>
          <span class="linha-sub" style="display:block">${esc(rotuloTurma(ctx.turmaDe(turma)))}</span></span>
        <span class="botoes-linha">
          <button class="btn btn-principal btn-pequeno" type="button" data-aprovar="${esc(aluno.id)}|${esc(turma)}">Aprovar</button>
          <button class="btn btn-gelo btn-pequeno" type="button" data-recusar="${esc(aluno.id)}|${esc(turma)}">Recusar</button>
        </span>
      </div></li>`).join("")}</ul>` : '<p class="vazio" style="padding:18px 4px">Nenhuma solicitação pendente.</p>'}
    <div class="painel-pe"><a class="link-seta" href="prof-turmas.html#solicitacoes">Ver solicitações ${icone("seta")}</a></div>
  </section>`;
}

function painelProximas(proximas, ctx) {
  return `<section class="painel" aria-labelledby="t-prox">
    <div class="painel-topo">${icone("aulas")}<h2 id="t-prox">Próximas aulas</h2></div>
    ${proximas.length ? `<ul class="linhas">${proximas.slice(0, 4).map((a) => `
      <li><a class="linha-item" href="prof-aulas.html#programacao">
        <span class="ladrilho" aria-hidden="true">${esc(String(a.numero ?? "").padStart(2, "0"))}</span>
        <span class="linha-txt"><span class="linha-titulo" style="display:block">${esc(a.titulo)}</span>
          <span class="linha-sub" style="display:block">${esc([dataCurta(a.data), ctx.turmaDe(a.turma)?.disciplina].filter(Boolean).join(" · "))}${a.status !== "publicada" ? " · rascunho" : ""}</span></span>
        ${icone("chevron", "icone chevron")}
      </a></li>`).join("")}</ul>` : '<p class="vazio" style="padding:18px 4px">Nenhuma aula futura marcada.</p>'}
    <div class="painel-pe"><a class="link-seta" href="prof-aulas.html">Minhas disciplinas ${icone("seta")}</a></div>
  </section>`;
}

function painelCorrigir(itens) {
  return `<section class="painel" aria-labelledby="t-cor">
    <div class="painel-topo">${icone("entregas")}<h2 id="t-cor">Entregas para corrigir</h2>${itens.length ? `<span class="contador">${itens.length}</span>` : ""}</div>
    ${itens.length ? `<ul class="linhas">${itens.slice(0, 4).map(({ aluno, turma, atividade }) => `
      <li><a class="linha-item" href="prof-entregas.html#${encodeURIComponent(turma.id)}|${encodeURIComponent(atividade.id)}">
        <span class="ladrilho">${icone("pdf")}</span>
        <span class="linha-txt"><span class="linha-titulo" style="display:block">${esc(atividade.titulo)}</span>
          <span class="linha-sub" style="display:block">${esc(aluno.nome)} · ${esc(turma.disciplina || turma.nome)}</span></span>
        ${icone("chevron", "icone chevron")}
      </a></li>`).join("")}</ul>` : '<p class="vazio" style="padding:18px 4px">Nada para corrigir agora.</p>'}
    <div class="painel-pe"><a class="link-seta" href="prof-entregas.html">Entregas e correções ${icone("seta")}</a></div>
  </section>`;
}

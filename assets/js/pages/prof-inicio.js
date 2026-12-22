// prof.html: Início do professor — aulas de hoje (pelos dias e horários das turmas), minha agenda da semana,
// solicitações de acesso e entregas para corrigir.
import { areaProfessor, contarSolicitacoes, atualizarContadorSolic, avisar } from "../lib/prof-shell.js";
import { listarAulas, listarListas, listarNotas, listarProgresso, paraCorrigir, aprovarEm, recusarEm, rotuloTurma } from "../lib/prof-dados.js";
import { DIAS, faixa, aulasDaSemana } from "../lib/agenda.js";
import { esc, icone, urlSegura } from "../lib/ui.js";

areaProfessor("inicio", async (ctx, main) => {
  const [aulas, listas, notas, progresso] = await Promise.all([listarAulas(), listarListas(), listarNotas(), listarProgresso()]);
  const corrigir = paraCorrigir(ctx.alunos, ctx.turmas, aulas, listas, progresso, notas);
  const semana = aulasDaSemana(ctx.turmas);
  const agora = new Date(), diaHoje = String(agora.getDay());
  const deHoje = semana.filter((x) => x.dia === diaHoje);

  const desenhar = () => {
    const solic = ctx.alunos.filter((a) => !a.bloqueado).flatMap((a) => a.pendentes.map((t) => ({ aluno: a, turma: t })));
    atualizarContadorSolic(solic.length);
    main.innerHTML = `
      <div class="saudacao"><div><h1>Olá, ${esc(ctx.nome)}!</h1><p>Veja o que precisa da sua atenção.</p></div></div>
      <div class="metricas">
        <a class="metrica" href="prof-turmas.html#solicitacoes"><span class="metrica-num">${solic.length}</span><span>${solic.length === 1 ? "solicitação pendente" : "solicitações pendentes"}</span></a>
        <a class="metrica" href="prof-entregas.html"><span class="metrica-num">${corrigir.length}</span><span>${corrigir.length === 1 ? "entrega para corrigir" : "entregas para corrigir"}</span></a>
        <a class="metrica" href="prof-horarios.html"><span class="metrica-num">${deHoje.length}</span><span>${deHoje.length === 1 ? "aula hoje" : "aulas hoje"}</span></a>
        <a class="metrica" href="prof-turmas.html#alunos"><span class="metrica-num">${ctx.alunos.filter((a) => a.aprovadas.length).length}</span><span>alunos com acesso</span></a>
      </div>
      <div class="paineis">
        ${painelHoje(deHoje, semana, aulas, agora)}
        ${painelSolicitacoes(solic, ctx)}
        ${painelAgenda(semana, diaHoje)}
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

const nomeDia = Object.fromEntries(DIAS.map(([d, , n]) => [d, n]));
const curtoDia = Object.fromEntries(DIAS.map(([d, c]) => [d, c]));
const turmaTxt = (t) => [t.instituicao, t.nome].filter(Boolean).join(" · ");
const quanto = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}`);

function painelHoje(deHoje, semana, aulas, agora) {
  const min = agora.getHours() * 60 + agora.getMinutes();
  const dataTxt = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  // a próxima aula da semana (para quando hoje não tem)
  const d0 = agora.getDay();
  const proxima = semana.map((x) => ({ x, falta: ((Number(x.dia) - d0 + 7) % 7 || 7) })).sort((a, b) => a.falta - b.falta || a.x.iniMin - b.x.iniMin)[0]?.x;
  const item = (x) => {
    const estado = min >= x.iniMin && min < x.fimMin ? ["agora", "Agora"] : min < x.iniMin ? ["depois", `Daqui a ${quanto(x.iniMin - min)}`] : ["passou", "Já foi"];
    // Board para apresentar: a última aula liberada da turma que tem Board da turma
    const comBoard = aulas.filter((a) => a.turma === x.t.id && a.status === "publicada" && a.folha).sort((a, b) => (b.numero ?? 0) - (a.numero ?? 0))[0];
    const board = comBoard?.materiais.find((m) => m.tipo === "board");
    return `<li class="hoje-item ${estado[0]}">
      <div class="hoje-hora"><strong>${esc(faixa({ ini: x.ini, fim: x.fim }))}</strong><span class="selo ${estado[0] === "agora" ? "selo-ok" : estado[0] === "passou" ? "selo-cinza" : "selo-gelo"}">${estado[1]}</span></div>
      <div class="hoje-txt"><p class="linha-titulo">${esc(x.t.disciplina)}</p><p class="linha-sub">${esc(turmaTxt(x.t))}</p>
        <div class="botoes-linha">
          ${board ? `<a class="btn btn-principal btn-pequeno" href="${esc(urlSegura(board.url))}" target="_blank" rel="noopener">${icone("play")}Apresentar aula ${esc(comBoard.numero ?? "")}</a>` : ""}
          <a class="btn btn-gelo btn-pequeno" href="prof-turma.html?id=${encodeURIComponent(x.t.id)}">Abrir turma</a>
        </div></div>
    </li>`;
  };
  return `<section class="painel painel-hoje" aria-labelledby="t-hoje">
    <div class="painel-aula-faixa">${icone("calendario")}<span id="t-hoje">Aulas de hoje</span><small>${esc(dataTxt)}</small></div>
    <div class="painel-aula-corpo">
      ${deHoje.length ? `<ul class="hoje-lista">${deHoje.map(item).join("")}</ul>`
        : `<p class="vazio">Nenhuma aula hoje.${proxima ? ` A próxima é <strong>${esc(nomeDia[proxima.dia])}, ${esc(faixa({ ini: proxima.ini, fim: proxima.fim }))}</strong>: ${esc(proxima.t.disciplina)} (${esc(turmaTxt(proxima.t))}).` : " Informe os dias e horários de cada turma em Turmas → Editar."}</p>`}
    </div>
  </section>`;
}

function painelAgenda(semana, diaHoje) {
  const dias = DIAS.filter(([d]) => semana.some((x) => x.dia === d));
  return `<section class="painel" aria-labelledby="t-ag">
    <div class="painel-topo">${icone("horarios")}<h2 id="t-ag">Minha agenda de aulas</h2></div>
    ${dias.length ? `<ul class="agenda-semana">${dias.map(([d]) => `<li class="${d === diaHoje ? "hoje" : ""}">
        <span class="agenda-dia">${esc(curtoDia[d])}${d === diaHoje ? "<small>hoje</small>" : ""}</span>
        <ul>${semana.filter((x) => x.dia === d).map((x) => `<li><a href="prof-turma.html?id=${encodeURIComponent(x.t.id)}"><span class="agenda-hora">${esc(faixa({ ini: x.ini, fim: x.fim }))}</span><span><strong>${esc(x.t.disciplina)}</strong><small>${esc(turmaTxt(x.t))}</small></span></a></li>`).join("")}</ul>
      </li>`).join("")}</ul>` : '<p class="vazio" style="padding:18px 4px">Nenhuma turma com dias e horários. Informe em Turmas → Editar.</p>'}
    <div class="painel-pe"><a class="link-seta" href="prof-horarios.html">Quadro de horários ${icone("seta")}</a></div>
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

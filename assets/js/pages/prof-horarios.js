// prof-horarios.html: quadro de horários da semana com as turmas em andamento
// (dias e horários informados em cada turma). Cada bloco abre a página da turma.
import { areaProfessor } from "../lib/prof-shell.js";
import { DIAS } from "../lib/agenda.js";
import { esc, icone } from "../lib/ui.js";

const PX_HORA = 56;
const min = (h) => { const [a, b] = String(h).split(":").map(Number); return a * 60 + (b || 0); };
const fmt = (m) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`;
const CORES = { UFF: "uff", UENF: "uenf", ISECENSA: "isecensa" };

areaProfessor("horarios", async (ctx, main) => {
  const estado = { encerradas: false };
  const desenhar = () => {
    const turmas = ctx.turmas.filter((t) => estado.encerradas || t.ativa !== false);
    // blocos: um por turma × dia
    const blocos = turmas.flatMap((t) => (t.agenda?.dias || []).map((d) => {
      const h = t.agenda.horarios?.[d] || {};
      return h.ini && h.fim ? { t, dia: d, ini: min(h.ini), fim: min(h.fim) } : null;
    })).filter(Boolean);
    const semHorario = turmas.filter((t) => !t.agenda?.dias?.length);
    const ini = Math.min(7 * 60, ...blocos.map((b) => Math.floor(b.ini / 60) * 60));
    const fim = Math.max(23 * 60, ...blocos.map((b) => Math.ceil(b.fim / 60) * 60));
    const horas = []; for (let m = ini; m < fim; m += 60) horas.push(m);
    const hoje = String(new Date().getDay());
    // choques: blocos do mesmo dia que se sobrepõem ficam lado a lado
    const porDia = Object.fromEntries(DIAS.map(([d]) => [d, blocos.filter((b) => b.dia === d).sort((a, b) => a.ini - b.ini)]));
    const choques = [];
    for (const lista of Object.values(porDia)) {
      lista.forEach((b, i) => { b.col = 0; b.cols = 1; });
      for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
        if (lista[j].ini < lista[i].fim) { lista[j].col = lista[i].col + 1; lista[i].cols = lista[j].cols = Math.max(lista[i].cols, lista[j].col + 1); choques.push([lista[i], lista[j]]); }
      }
    }
    const nomeTurma = (t) => [t.disciplina, t.nome].filter(Boolean).join(" · ");
    const bloco = (b) => `<a class="hor-bloco inst-${CORES[b.t.instituicao] || "outra"}${b.t.ativa === false ? " encerrada" : ""}" href="prof-turma.html?id=${encodeURIComponent(b.t.id)}"
        style="top:${((b.ini - ini) / 60) * PX_HORA}px;height:${Math.max(28, ((b.fim - b.ini) / 60) * PX_HORA - 4)}px;left:calc(${(b.col / b.cols) * 100}% + 3px);width:calc(${100 / b.cols}% - 6px)"
        title="${esc(`${nomeTurma(b.t)} — ${b.t.instituicao || ""} — ${fmt(b.ini)} às ${fmt(b.fim)}`)}">
        <strong>${esc(b.t.disciplina)}</strong>
        <span>${esc([b.t.instituicao, b.t.nome].filter(Boolean).join(" · "))}</span>
        <span class="hor-hora">${fmt(b.ini)}–${fmt(b.fim)}</span></a>`;
    const nomeDia = Object.fromEntries(DIAS.map(([d, c, n]) => [d, n]));
    main.innerHTML = `
      <div class="saudacao"><div><h1>Quadro de horários</h1><p>Suas turmas na semana. Os dias e horários vêm do cadastro de cada turma.</p></div>
        <label class="check check-simples"><input type="checkbox" id="ver-encerradas"${estado.encerradas ? " checked" : ""}><span>Mostrar turmas encerradas</span></label></div>
      ${choques.length ? `<section class="cartao aviso-caixa"><p><strong>Horários que se chocam:</strong> ${choques.map(([a, b]) => `${esc(nomeDia[a.dia])}, ${esc(nomeTurma(a.t))} (${a.t.instituicao}) e ${esc(nomeTurma(b.t))} (${b.t.instituicao})`).join("; ")}.</p></section>` : ""}
      ${blocos.length ? `
      <section class="cartao quadro-horarios" aria-label="Quadro da semana">
        <div class="hor-grade" style="--altura:${horas.length * PX_HORA}px">
          <div class="hor-cab hor-canto"></div>
          ${DIAS.map(([d, c]) => `<div class="hor-cab${d === hoje ? " hoje" : ""}">${c}</div>`).join("")}
          <div class="hor-horas">${[...horas, fim].map((m) => `<span style="top:${((m - ini) / 60) * PX_HORA}px">${fmt(m)}</span>`).join("")}</div>
          ${DIAS.map(([d]) => `<div class="hor-dia${d === hoje ? " hoje" : ""}" style="background-size:100% ${PX_HORA}px">${porDia[d].map(bloco).join("")}</div>`).join("")}
        </div>
      </section>
      <section class="cartao hor-lista" aria-label="Horários por dia">
        ${DIAS.filter(([d]) => porDia[d].length).map(([d, c, n]) => `<div class="hor-lista-dia${d === hoje ? " hoje" : ""}"><h2>${esc(n[0].toUpperCase() + n.slice(1))}${d === hoje ? ' <span class="selo selo-ok">Hoje</span>' : ""}</h2>
          <ul>${porDia[d].map((b) => `<li><a href="prof-turma.html?id=${encodeURIComponent(b.t.id)}"><span class="hor-hora">${fmt(b.ini)}–${fmt(b.fim)}</span><span><strong>${esc(b.t.disciplina)}</strong><small>${esc([b.t.instituicao, b.t.nome, b.t.semestre].filter(Boolean).join(" · "))}</small></span></a></li>`).join("")}</ul></div>`).join("")}
      </section>` : '<section class="cartao"><p class="vazio">Nenhuma turma com dias e horários ainda. Informe em Turmas e alunos → Editar.</p></section>'}
      ${semHorario.length ? `<section class="cartao"><h2>Turmas sem dias e horários</h2><ul class="tabela-linhas">${semHorario.map((t) => `<li><div class="tl-principal"><p class="ativ-titulo">${esc(nomeTurma(t))}</p><p class="legenda">${esc([t.instituicao, t.semestre].filter(Boolean).join(" · "))}</p></div>
        <div class="tl-acoes"><a class="btn btn-gelo btn-pequeno" href="prof-turmas.html#turmas">${icone("lapis")}Informar em Turmas e alunos</a></div></li>`).join("")}</ul></section>` : ""}`;
    main.querySelector("#ver-encerradas").addEventListener("change", (e) => { estado.encerradas = e.target.checked; desenhar(); });
  };
  desenhar();
});

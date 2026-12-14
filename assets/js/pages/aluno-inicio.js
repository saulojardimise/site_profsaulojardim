// aluno.html: Início do aluno (Próxima aula, Atividades pendentes,
// Últimas aulas publicadas, Avisos recentes).
import { areaAluno } from "../lib/aluno-shell.js";
import { salvarProgresso } from "../lib/aluno-dados.js";
import { aulaEmDestaque } from "../lib/dados.js";
import { esc, icone, dataLonga, dataRelativa, hojeISO, partesAviso } from "../lib/ui.js";

areaAluno("inicio", async (ctx, main) => {
  const pendentes = ctx.atividades().filter((a) => !a.entregue);
  main.innerHTML = `
    <div class="saudacao"><div>
      <h1>Olá, ${esc(ctx.nome)}!</h1>
      <p>Veja o que você tem para esta semana.</p>
    </div></div>
    <div class="paineis">
      ${painelProximaAula(ctx)}
      ${painelAtividades(pendentes)}
      ${painelUltimasAulas(ctx)}
      ${painelAvisos(ctx.avisos)}
    </div>`;

  // abrir a aula conta como aula vista
  main.querySelectorAll("[data-vista]").forEach((a) => a.addEventListener("click", () => {
    const id = a.dataset.vista;
    if (ctx.progresso.aulasVistas[id]) return;
    ctx.progresso.aulasVistas[id] = true;
    salvarProgresso(ctx.user.uid, ctx.progresso).catch((e) => console.error(e));
  }));
});

const disciplinaDe = (aula, ctx) => aula.disciplina || ctx.turma?.disciplina || ctx.turma?.nome || "";
const linkAula = (a) => `aula.html?id=${encodeURIComponent(a.id)}`;
const dois = (n) => String(n ?? "").padStart(2, "0");

function painelProximaAula(ctx) {
  const d = aulaEmDestaque(ctx.aulas);
  if (!d) {
    return `<section class="painel painel-aula" aria-labelledby="t-prox">
      <div class="painel-aula-faixa">${icone("calendario")}<span id="t-prox">Próxima aula</span></div>
      <div class="painel-aula-corpo"><p class="vazio">Ainda não há aulas publicadas para a sua turma.</p></div>
    </section>`;
  }
  const { aula, tipo } = d;
  const rotulo = { hoje: "Aula de hoje", proxima: "Próxima aula", ultima: "Última aula" }[tipo];
  const disc = disciplinaDe(aula, ctx);
  const quando = [dataLonga(aula.data), aula.hora].filter(Boolean).join(" · ");
  return `<section class="painel painel-aula" aria-labelledby="t-prox">
    <div class="painel-aula-faixa">${icone("calendario")}<span id="t-prox">${rotulo}</span></div>
    <div class="painel-aula-corpo">
      <h2>${esc(disc || aula.titulo)}</h2>
      <p class="subtitulo">Aula ${esc(aula.numero ?? "")} — ${esc(aula.titulo)}</p>
      <div class="quando">
        ${quando ? `<span class="data">${icone("calendario")}${esc(quando)}</span>` : ""}
        ${ctx.turma?.nome ? `<span class="chip-turma">${esc(ctx.turma.nome)}</span>` : ""}
      </div>
      <a class="btn btn-principal" href="${linkAula(aula)}" data-vista="${esc(aula.id)}">Acessar aula ${icone("seta")}</a>
    </div>
  </section>`;
}

function painelAtividades(pendentes) {
  return `<section class="painel" aria-labelledby="t-ativ">
    <div class="painel-topo">${icone("atividades")}<h2 id="t-ativ">Atividades pendentes</h2>${pendentes.length ? `<span class="contador">${pendentes.length}</span>` : ""}</div>
    ${pendentes.length ? `<ul class="linhas">${pendentes.slice(0, 3).map((at) => `
      <li><a class="linha-item" href="aluno-atividades.html#${encodeURIComponent(at.chave)}">
        <span class="ladrilho">${icone("pdf")}</span>
        <span class="linha-txt">
          <span class="linha-titulo" style="display:block">${esc(at.material.titulo || "Atividade")}</span>
          <span class="linha-sub${at.dias < 0 ? " atrasada" : ""}" style="display:block">Prazo: ${esc(dataLonga(at.prazo))}${at.dias < 0 ? " · atrasada" : at.dias === 0 ? " · hoje" : ""}</span>
        </span>
        ${icone("chevron", "icone chevron")}
      </a></li>`).join("")}</ul>` : '<p class="vazio" style="padding:18px 4px">Nenhuma atividade pendente. Bom trabalho!</p>'}
    <div class="painel-pe"><a class="link-seta" href="aluno-atividades.html">Ver atividades ${icone("seta")}</a></div>
  </section>`;
}

function painelUltimasAulas(ctx) {
  const hoje = hojeISO();
  let lista = ctx.aulas.filter((a) => !a.data || a.data <= hoje)
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")) || (b.numero ?? 0) - (a.numero ?? 0));
  if (!lista.length) lista = [...ctx.aulas].sort((a, b) => (b.numero ?? 0) - (a.numero ?? 0));
  return `<section class="painel" aria-labelledby="t-ult">
    <div class="painel-topo">${icone("aulas")}<h2 id="t-ult">Últimas aulas publicadas</h2></div>
    ${lista.length ? `<ul class="linhas">${lista.slice(0, 3).map((a) => `
      <li><a class="linha-item" href="${linkAula(a)}" data-vista="${esc(a.id)}">
        <span class="ladrilho" aria-hidden="true">${esc(dois(a.numero))}</span>
        <span class="linha-txt">
          <span class="sr-only">Aula ${esc(a.numero ?? "")}: </span>
          <span class="linha-titulo" style="display:block">${esc(a.titulo)}</span>
          <span class="linha-sub" style="display:block">${esc(disciplinaDe(a, ctx))}</span>
        </span>
        ${icone("chevron", "icone chevron")}
      </a></li>`).join("")}</ul>` : '<p class="vazio" style="padding:18px 4px">Ainda não há aulas publicadas.</p>'}
    <div class="painel-pe"><a class="link-seta" href="aluno-aulas.html">Ver todas as aulas ${icone("seta")}</a></div>
  </section>`;
}

function painelAvisos(avisos) {
  return `<section class="painel" aria-labelledby="t-avi">
    <div class="painel-topo">${icone("avisos")}<h2 id="t-avi">Avisos recentes</h2></div>
    ${avisos.length ? `<ul class="linhas avisos-lista">${avisos.slice(0, 2).map((a, i) => {
      const { titulo, corpo } = partesAviso(a);
      return `<li><div class="linha-item">
        <span class="ladrilho">${icone(i === 0 ? "info" : "calendario")}</span>
        <span class="linha-txt">
          <span class="linha-titulo" style="display:block">${esc(titulo)}</span>
          ${corpo ? `<span class="linha-sub" style="display:block">${esc(corpo)}</span>` : ""}
        </span>
        ${a.data ? `<span class="selo-data">${esc(dataRelativa(a.data))}</span>` : ""}
      </div></li>`;
    }).join("")}</ul>` : '<p class="vazio" style="padding:18px 4px">Nenhum aviso no momento.</p>'}
    <div class="painel-pe"><a class="link-seta" href="aluno-avisos.html">Ver todos os avisos ${icone("seta")}</a></div>
  </section>`;
}

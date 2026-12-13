// aluno.html: resumo do aluno (próxima aula, última nota, pendências, progresso, aviso).
import { areaAluno } from "../lib/aluno-shell.js";
import { aulasDaTurma, avisosDaTurma, minhasNotas, meuProgresso, salvarProgresso, atividadesDasAulas } from "../lib/aluno-dados.js";
import { aulaEmDestaque } from "../lib/dados.js";
import { esc, urlSegura, dataCurta, capaHTML, seloPrazo, formatarNota, material } from "../lib/ui.js";

areaAluno("inicio", async (ctx, main) => {
  const uid = ctx.user.uid;
  const [aulas, progresso, notas, avisos] = await Promise.all([
    aulasDaTurma(ctx.aluno.turma).catch(falha([])),
    meuProgresso(uid).catch(falha({ aulasVistas: {}, feitas: {} })),
    minhasNotas(uid).catch(falha([])),
    avisosDaTurma(ctx.aluno.turma, 1).catch(falha([])),
  ]);
  const atividades = atividadesDasAulas(aulas, progresso.feitas);
  const pendentes = atividades.filter((a) => !a.entregue);
  const disciplinaPadrao = ctx.turma?.disciplina || ctx.turma?.nome || "Minhas aulas";

  main.innerHTML = `
    <div class="saudacao">
      <div>
        <h1>Olá, ${esc(ctx.nome)}</h1>
        <p>Bem-vinda(o) à sua área de estudos</p>
      </div>
      ${pendentes.length
        ? `<a class="selo selo-gelo selo-grande" href="aluno-atividades.html">${pendentes.length} ${pendentes.length === 1 ? "pendência" : "pendências"}</a>`
        : '<span class="selo selo-ok selo-grande">Tudo em dia</span>'}
    </div>

    <div class="linha">
      ${cartaoProximaAula(aulas, disciplinaPadrao)}
      ${cartaoUltimaNota(notas[0])}
    </div>

    <section class="cartao" aria-labelledby="t-pend">
      <div class="cartao-topo"><h2 id="t-pend">Pendências</h2>${atividades.length ? '<a class="link-mais" href="aluno-atividades.html">Ver todas →</a>' : ""}</div>
      ${pendentes.length
        ? `<ul class="lista-ativ">${pendentes.slice(0, 3).map(itemAtividade).join("")}</ul>`
        : `<p class="vazio">${atividades.length ? "Nenhuma pendência. Bom trabalho!" : "Nenhuma atividade com prazo por enquanto."}</p>`}
    </section>

    <div class="linha">
      <section class="cartao cartao-largo" aria-labelledby="t-prog">
        <h2 id="t-prog">Meu progresso</h2>
        ${barrasProgresso(aulas, progresso.aulasVistas, disciplinaPadrao)}
      </section>
      <section class="cartao" aria-labelledby="t-aviso">
        <h2 id="t-aviso">Avisos</h2>
        ${avisos[0]
          ? `<p class="aviso-texto">${esc(avisos[0].texto)}</p>${avisos[0].data ? `<p class="legenda">${esc(dataCurta(avisos[0].data))}</p>` : ""}`
          : '<p class="vazio">Nenhum aviso no momento.</p>'}
      </section>
    </div>`;

  // abrir os slides conta como aula vista
  main.querySelectorAll("[data-vista]").forEach((a) => a.addEventListener("click", () => {
    const id = a.dataset.vista;
    if (progresso.aulasVistas[id]) return;
    progresso.aulasVistas[id] = true;
    salvarProgresso(uid, progresso).catch((e) => console.error(e));
  }));
});

const falha = (valor) => (e) => { console.error(e); return valor; };

function cartaoProximaAula(aulas, disciplinaPadrao) {
  const d = aulaEmDestaque(aulas);
  if (!d) return `<section class="cartao cartao-largo"><p class="rotulo">Próxima aula</p><p class="vazio" style="margin-top:8px">Ainda não há aulas publicadas para a sua turma.</p></section>`;
  const { aula, tipo } = d;
  const slides = material(aula, "board"), colab = material(aula, "colab");
  const rotulo = { hoje: "Aula de hoje", proxima: "Próxima aula", ultima: "Última aula" }[tipo];
  const info = [aula.disciplina || disciplinaPadrao, dataCurta(aula.data), aula.hora].filter(Boolean).join(" · ");
  return `<section class="cartao cartao-largo cartao-aula">
    <a class="capa-link" href="aula.html?id=${encodeURIComponent(aula.id)}" aria-label="Abrir a aula ${esc(aula.titulo)}">${capaHTML(aula, { hoje: tipo === "hoje" })}</a>
    <div class="cartao-aula-txt">
      <p class="rotulo">${rotulo}</p>
      <p class="titulo-aula"><a href="aula.html?id=${encodeURIComponent(aula.id)}">Aula ${esc(aula.numero ?? "")} · ${esc(aula.titulo)}</a></p>
      <p class="legenda">${esc(info)}</p>
      <div class="acoes acoes-compactas">
        ${slides ? `<a class="btn btn-principal btn-pequeno" href="${esc(urlSegura(slides.url))}" target="_blank" rel="noopener" data-vista="${esc(aula.id)}">Abrir slides</a>` : `<a class="btn btn-principal btn-pequeno" href="aula.html?id=${encodeURIComponent(aula.id)}" data-vista="${esc(aula.id)}">Abrir aula</a>`}
        ${colab ? `<a class="btn btn-gelo btn-pequeno" href="${esc(urlSegura(colab.url))}" target="_blank" rel="noopener">Colab</a>` : ""}
      </div>
    </div>
  </section>`;
}

function cartaoUltimaNota(n) {
  return `<section class="cartao">
    <p class="rotulo">Última nota</p>
    ${n
      ? `<div class="nota-linha"><span class="nota-nome">${esc(n.atividade)}</span><span class="nota">${esc(formatarNota(n.valor))}</span></div>`
      : '<p class="vazio" style="margin-top:8px">Nenhuma nota lançada ainda.</p>'}
    <a class="link-mais" href="aluno-notas.html">Ver todas as notas →</a>
  </section>`;
}

function itemAtividade(at) {
  const m = at.material;
  return `<li class="ativ">
    <div class="ativ-txt">
      <p class="ativ-titulo">${esc(m.titulo || "Atividade")}</p>
      <p class="legenda">Aula ${esc(at.aula.numero ?? "")} · ${esc(at.aula.titulo)} · até ${esc(dataCurta(at.prazo))}</p>
    </div>
    ${seloPrazo(at)}
    ${at.entregue ? "" : `<a class="btn btn-principal btn-pequeno" href="aluno-atividades.html#${encodeURIComponent(at.chave)}">Abrir</a>`}
  </li>`;
}

function barrasProgresso(aulas, vistas, disciplinaPadrao) {
  if (!aulas.length) return '<p class="vazio">O progresso aparece quando houver aulas publicadas.</p>';
  const grupos = new Map();
  for (const a of aulas) {
    const k = a.disciplina || disciplinaPadrao;
    const g = grupos.get(k) || { total: 0, vistas: 0 };
    g.total++; if (vistas[a.id]) g.vistas++;
    grupos.set(k, g);
  }
  return `<div class="barras">${[...grupos].map(([nome, g]) => {
    const pct = Math.round((g.vistas / g.total) * 100);
    return `<div class="barra-item">
      <div class="barra-topo"><span>${esc(nome)}</span><span>${pct}%</span></div>
      <div class="barra" role="progressbar" aria-label="${esc(nome)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
      <p class="legenda">${g.vistas} de ${g.total} ${g.total === 1 ? "aula vista" : "aulas vistas"}</p>
    </div>`;
  }).join("")}</div>`;
}

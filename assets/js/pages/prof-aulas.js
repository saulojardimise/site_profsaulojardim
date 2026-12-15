// prof-aulas.html: Aulas e materiais.
// • Biblioteca (#biblioteca): disciplinas permanentes e suas aulas, com a apresentação em Board
//   (envio do PDF), arquivos e links. Fica salva para usar todo semestre.
// • Programação (#programacao): em cada turma do semestre, quais aulas da biblioteca estão
//   liberadas, em que data, prazos dos materiais e o Board da turma para apresentar.
import { areaProfessor, avisar, confirmarDuasVezes } from "../lib/prof-shell.js";
import {
  listarDisciplinas, salvarDisciplina, apagarDisciplina, INSTITUICOES, instDaDisciplina, listarBiblioteca, apagarAulaBiblioteca, apagarArquivo,
  listarProgramacao, apagarProgramacao, salvarTurma, rotuloTurma,
} from "../lib/prof-dados.js";
import { montarEditorAula } from "../lib/editor-aula.js";
import { montarProgramacao } from "../lib/prog-turma.js";
import { esc, icone } from "../lib/ui.js";

const ABAS = [{ id: "biblioteca", rotulo: "Biblioteca" }, { id: "programacao", rotulo: "Programação das turmas" }];

areaProfessor("aulas", async (ctx, main) => {
  const [disciplinas, aulas, programacao] = await Promise.all([listarDisciplinas(), listarBiblioteca(), listarProgramacao()]);
  const estado = {
    disc: "", editando: null, rascunho: null, nbNovos: [], novaDisc: false, editDisc: null,
    turma: (ctx.turmas.find((t) => t.ativa !== false) || ctx.turmas[0])?.id || "",
  };
  estado.disc = disciplinas[0]?.id || "";
  const discDe = (id) => disciplinas.find((d) => d.id === id);
  const aulasDa = (id) => aulas.filter((a) => a.disciplinaId === id).sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0));
  const turmasDa = (id) => ctx.turmas.filter((t) => t.disciplinaId === id);

  const abaAtual = () => (location.hash === "#programacao" ? "programacao" : "biblioteca");
  const desenhar = () => {
    const aba = abaAtual();
    main.innerHTML = `
      <div class="saudacao"><div><h1>Aulas e materiais</h1><p>Sua biblioteca de aulas por disciplina (vale para todo semestre) e a programação de cada turma.</p></div></div>
      <div class="abas-int" role="tablist" aria-label="Seções">${ABAS.map((a) => `<a role="tab" href="#${a.id}" aria-selected="${a.id === aba}">${a.rotulo}</a>`).join("")}</div>
      <div id="aba" class="aba-pilha"></div>`;
    (aba === "programacao" ? abaProgramacao : abaBiblioteca)(main.querySelector("#aba"));
  };
  window.addEventListener("hashchange", () => { estado.editando = null; desenhar(); });

  // =================== BIBLIOTECA ===================
  function abaBiblioteca(el) {
    const d = discDe(estado.disc);
    el.innerHTML = `
      <section class="cartao" aria-labelledby="t-disc">
        <div class="cartao-topo"><div><h2 id="t-disc">Disciplinas</h2><p class="legenda">Cada disciplina pode ser lecionada em mais de uma instituição.</p></div>
          <button class="btn btn-gelo btn-pequeno" type="button" id="nova-disc">${icone("novo")}Nova disciplina</button></div>
        ${disciplinas.length ? `<div class="chips-disc" role="list">${disciplinas.map((x) => `<button type="button" role="listitem" class="chip-disc" data-disc="${esc(x.id)}" aria-pressed="${x.id === estado.disc}"><span>${esc(x.nome)}</span>${instDaDisciplina(x, ctx.turmas).map((i) => `<span class="tag-inst">${esc(i)}</span>`).join("")}<span class="contagem" title="Aulas">${aulasDa(x.id).length}</span></button>`).join("")}</div>`
          : '<p class="vazio">Crie a primeira disciplina para começar a montar a biblioteca.</p>'}
        ${estado.novaDisc || estado.editDisc ? formDisciplina() : ""}
      </section>
      ${d ? `
        <div class="saudacao cab-disc"><div><h2 class="titulo-sec">${esc(d.nome)}</h2>
          <p class="insts-disc">${instDaDisciplina(d, ctx.turmas).length ? instDaDisciplina(d, ctx.turmas).map((i) => `<span class="tag-inst">${esc(i)}</span>`).join("") : '<span class="legenda">Nenhuma instituição marcada</span>'}</p>
          <p>${aulasDa(d.id).length} ${aulasDa(d.id).length === 1 ? "aula" : "aulas"}${turmasDa(d.id).length ? ` · usada por ${turmasDa(d.id).map((t) => esc([t.instituicao, t.nome, t.semestre].filter(Boolean).join(" "))).join(", ")}` : " · nenhuma turma usa ainda"}</p></div>
          <div class="acoes" style="margin:0">
            <button class="btn btn-gelo btn-pequeno" type="button" id="editar-disc">${icone("lapis")}Editar disciplina</button>
            ${!aulasDa(d.id).length && !turmasDa(d.id).length ? `<button class="btn btn-perigo btn-pequeno" type="button" id="apagar-disc">${icone("lixo")}<span>Apagar disciplina</span></button>` : ""}
            <button class="btn btn-principal" type="button" id="nova-aula">${icone("novo")}Nova aula</button>
          </div></div>
        ${estado.editando ? '<div id="editor-aula"></div>' : ""}
        ${aulasDa(d.id).length ? `<section class="cartao"><ul class="tabela-linhas lista-bib">${aulasDa(d.id).map((a) => `
          <li>
            ${a.board?.capa ? `<img class="mini-capa" src="${esc(a.board.capa)}" alt="">` : `<span class="mini-capa mini-capa-vazia" aria-hidden="true"><small>Aula</small>${esc(String(a.numero ?? "").padStart(2, "0"))}</span>`}
            <div class="tl-principal">
              <p class="ativ-titulo">Aula ${esc(a.numero ?? "")} · ${esc(a.titulo)}</p>
              <p class="legenda">${a.board ? `Board · ${esc(a.board.paginas)} ${a.board.paginas === 1 ? "página" : "páginas"}` : "Sem apresentação"}${a.materiais?.length ? ` · ${a.materiais.length} ${a.materiais.length === 1 ? "material" : "materiais"}` : ""}</p>
            </div>
            <div class="tl-acoes">
              ${a.board ? `<a class="btn btn-gelo btn-pequeno" href="board/material.html?id=${encodeURIComponent(a.board.material)}" target="_blank" rel="noopener">${icone("olho")}Abrir Board</a>` : ""}
              <a class="btn btn-gelo btn-pequeno" href="#programacao" title="Liberar esta aula para uma turma, com data e prazos">${icone("calendario")}Usar na turma</a>
              <button class="btn btn-gelo btn-pequeno" type="button" data-editar="${esc(a.id)}">${icone("lapis")}Editar</button>
              <button class="btn btn-perigo btn-pequeno" type="button" data-apagar="${esc(a.id)}">${icone("lixo")}<span>Apagar</span></button>
            </div>
          </li>`).join("")}</ul></section>` : `<section class="cartao"><p class="vazio">Nenhuma aula nesta disciplina. Clique em Nova aula.</p></section>`}`
      : ""}`;

    el.querySelector("#nova-disc").addEventListener("click", () => { estado.novaDisc = true; estado.editDisc = null; desenhar(); el.querySelector("#f-disc input")?.focus(); });
    el.querySelectorAll("[data-disc]").forEach((b) => b.addEventListener("click", () => { estado.disc = b.dataset.disc; estado.editando = null; desenhar(); }));
    el.querySelector("#editar-disc")?.addEventListener("click", () => { estado.editDisc = estado.disc; estado.novaDisc = false; desenhar(); });
    const ap = el.querySelector("#apagar-disc");
    if (ap) confirmarDuasVezes(ap, async () => { await apagarDisciplina(estado.disc); disciplinas.splice(disciplinas.findIndex((x) => x.id === estado.disc), 1); estado.disc = disciplinas[0]?.id || ""; avisar("Disciplina apagada."); desenhar(); });
    ligarFormDisciplina(el);
    el.querySelector("#nova-aula")?.addEventListener("click", () => abrirAula(null));
    el.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => abrirAula(b.dataset.editar)));
    el.querySelectorAll("[data-apagar]").forEach((b) => confirmarDuasVezes(b, async () => {
      const id = b.dataset.apagar;
      const nbs = (aulas.find((a) => a.id === id)?.materiais || []).map((m) => m.arquivo).filter(Boolean);
      await apagarAulaBiblioteca(id);
      for (const a of nbs) await apagarArquivo(a).catch(() => {});
      // tira a aula da programação das turmas
      for (const p of programacao.filter((x) => x.aula === id)) await apagarProgramacao(p.turma, p.aula).catch(() => {});
      aulas.splice(aulas.findIndex((a) => a.id === id), 1);
      programacao.splice(0, programacao.length, ...programacao.filter((x) => x.aula !== id));
      avisar("Aula apagada da biblioteca."); desenhar();
    }));
    if (estado.editando) abrirEditor(el.querySelector("#editor-aula"));
  }

  function formDisciplina() {
    const d = estado.editDisc ? discDe(estado.editDisc) : null;
    return `<form class="formulario form-disc" id="f-disc" novalidate>
      <div class="campos-2">
        <label class="campo"><span>${d ? "Nome da disciplina" : "Nova disciplina"}</span><input name="nome" maxlength="120" value="${esc(d?.nome || "")}" placeholder="Introdução à Economia" required></label>
        <label class="campo"><span>Descrição <em class="opcional">(opcional)</em></span><input name="descricao" maxlength="2000" value="${esc(d?.descricao || "")}"></label>
      </div>
      <fieldset class="campo grupo-inst"><legend>Onde é lecionada <em class="opcional">(marque uma ou mais)</em></legend>
        <div class="opcoes-inst">${[...new Set([...INSTITUICOES, ...instDaDisciplina(d, ctx.turmas)])].map((i) => `<label class="check check-simples"><input type="checkbox" name="inst" value="${esc(i)}"${instDaDisciplina(d, ctx.turmas).includes(i) ? " checked" : ""}><span>${esc(i)}</span></label>`).join("")}</div>
      </fieldset>
      <p class="erro" role="alert" hidden></p>
      <div class="acoes" style="margin:0"><button class="btn btn-principal btn-pequeno" type="submit">${d ? "Salvar" : "Criar disciplina"}</button><button class="btn btn-gelo btn-pequeno" type="button" id="cancelar-disc">Cancelar</button></div>
    </form>`;
  }
  function ligarFormDisciplina(el) {
    const f = el.querySelector("#f-disc"); if (!f) return;
    el.querySelector("#cancelar-disc").addEventListener("click", () => { estado.novaDisc = false; estado.editDisc = null; desenhar(); });
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const nome = f.nome.value.trim(), erro = f.querySelector(".erro");
      if (nome.length < 2) { erro.textContent = "Dê um nome à disciplina."; erro.hidden = false; return; }
      const instituicoes = [...f.querySelectorAll("[name=inst]:checked")].map((c) => c.value);
      if (!instituicoes.length) { erro.textContent = "Marque pelo menos uma instituição."; erro.hidden = false; return; }
      const ant = estado.editDisc ? discDe(estado.editDisc) : null;
      try {
        const id = await salvarDisciplina(ant?.id, { nome, descricao: f.descricao.value, instituicoes }, ant);
        if (ant) {
          Object.assign(ant, { nome, descricao: f.descricao.value, instituicoes });
          // turmas guardam o nome da disciplina: atualiza
          for (const t of turmasDa(ant.id)) { t.disciplina = nome; await salvarTurma(t.id, t).catch(() => {}); }
        } else disciplinas.push({ id, nome, descricao: f.descricao.value, instituicoes });
        disciplinas.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        estado.disc = id; estado.novaDisc = false; estado.editDisc = null;
        avisar(ant ? "Disciplina atualizada." : "Disciplina criada."); desenhar();
      } catch (e) { console.error(e); erro.textContent = "Não foi possível salvar."; erro.hidden = false; }
    });
  }

  // ---------- formulário da aula (lib/editor-aula.js) ----------
  function abrirAula(id) { estado.editando = id || "nova"; desenhar(); }
  function abrirEditor(caixa) {
    const ant = estado.editando === "nova" ? null : aulas.find((x) => x.id === estado.editando);
    const d = discDe(estado.disc);
    montarEditorAula(caixa, {
      aula: ant, disciplina: d, programacao,
      numero: Math.max(0, ...aulasDa(estado.disc).map((x) => Number(x.numero) || 0)) + 1,
      emUso: (mat, aulaId) => aulas.some((x) => x.id !== aulaId && x.board?.material === mat),
      aoCancelar: () => { estado.editando = null; desenhar(); },
      aoSalvar: (salva) => {
        if (ant) Object.assign(ant, salva); else aulas.push(salva);
        estado.editando = null;
        avisar(ant ? "Aula salva." : "Aula criada na biblioteca."); desenhar();
      },
    });
  }

  // =================== PROGRAMAÇÃO ===================
  function abaProgramacao(el) {
    const t = ctx.turmaDe(estado.turma);
    const d = t ? discDe(t.disciplinaId) : null;
    const lista = d ? aulasDa(d.id) : [];
    el.innerHTML = `
      <div class="barra-filtros">
        <select id="sel-turma" aria-label="Turma">${ctx.turmas.map((x) => `<option value="${esc(x.id)}"${x.id === estado.turma ? " selected" : ""}>${esc([x.instituicao, rotuloTurma(x)].filter(Boolean).join(" · "))}${x.ativa === false ? " (encerrada)" : ""}</option>`).join("")}</select>
      </div>
      ${!ctx.turmas.length ? '<section class="cartao"><p class="vazio">Crie uma turma em Turmas e alunos.</p></section>'
      : !d ? `<section class="cartao"><p class="vazio" style="margin-bottom:12px">Esta turma ainda não está ligada a uma disciplina da biblioteca.</p>
          ${disciplinas.length ? `<div class="pedir-linha"><select id="ligar-disc" aria-label="Disciplina da biblioteca">${disciplinas.map((x) => `<option value="${esc(x.id)}"${norm(x.nome) === norm(t.disciplina) ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>
            <button class="btn btn-principal btn-pequeno" type="button" id="btn-ligar">Usar esta disciplina</button></div>` : '<p class="legenda">Crie a disciplina na aba Biblioteca.</p>'}</section>`
      : `<p class="tl-principal" style="margin-bottom:12px"><strong>${esc(d.nome)}</strong> · <a href="prof-turma.html?id=${encodeURIComponent(t.id)}">abrir a página da turma</a></p><div id="prog-lista"></div>`}`;
    if (d) montarProgramacao(el.querySelector("#prog-lista"), { t, lista, programacao, aoMudar: desenhar });

    el.querySelector("#sel-turma")?.addEventListener("change", (e) => { estado.turma = e.target.value; desenhar(); });
    el.querySelector("#btn-ligar")?.addEventListener("click", async () => {
      const did = el.querySelector("#ligar-disc").value, dd = discDe(did);
      try { t.disciplinaId = did; t.disciplina = dd.nome; await salvarTurma(t.id, t); avisar("Turma ligada à disciplina."); desenhar(); }
      catch (e) { console.error(e); avisar("Não foi possível salvar.", "erro"); }
    });
  }

  desenhar();
});

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

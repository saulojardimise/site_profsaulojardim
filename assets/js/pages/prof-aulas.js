// prof-aulas.html: Aulas e materiais.
// • Biblioteca (#biblioteca): disciplinas permanentes e suas aulas, com a apresentação em Board
//   (envio do PDF), arquivos e links. Fica salva para usar todo semestre.
// • Programação (#programacao): em cada turma do semestre, quais aulas da biblioteca estão
//   liberadas, em que data, prazos dos materiais e o Board da turma para apresentar.
import { areaProfessor, avisar, confirmarDuasVezes } from "../lib/prof-shell.js";
import {
  listarDisciplinas, salvarDisciplina, apagarDisciplina, INSTITUICOES, instDaDisciplina, listarBiblioteca, salvarAulaBiblioteca, apagarAulaBiblioteca, enviarNotebook, apagarArquivo, linkNotebook, LIMITE_NOTEBOOK,
  listarProgramacao, salvarProgramacao, apagarProgramacao, salvarTurma, rotuloTurma,
} from "../lib/prof-dados.js";
import { idProgramacao, linkFolha } from "../lib/programacao.js";
import { esc, icone, dataCurta } from "../lib/ui.js";

const TIPOS = [
  { id: "notebook", rotulo: "Notebook do Colab (.ipynb)" },
  { id: "pdf", rotulo: "PDF / arquivo (link)" }, { id: "link", rotulo: "Link" }, { id: "colab", rotulo: "Colab (link)" },
  { id: "video", rotulo: "Vídeo" }, { id: "board", rotulo: "Outro Board (link)" },
];
const ABAS = [{ id: "biblioteca", rotulo: "Biblioteca" }, { id: "programacao", rotulo: "Programação das turmas" }];
// o código do Board (conversão do PDF, folhas) é carregado só quando precisa
const boardMat = () => import("../../../board/assets/js/lib/materiais-api.js");
const boardFolhas = () => import("../../../board/assets/js/lib/folhas-api.js");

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
        ${estado.editando ? formAula() : ""}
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
    if (estado.editando) ligarFormAula(el);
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

  // ---------- formulário da aula ----------
  function abrirAula(id) {
    const a = id ? aulas.find((x) => x.id === id) : null;
    const prox = Math.max(0, ...aulasDa(estado.disc).map((x) => Number(x.numero) || 0)) + 1;
    estado.editando = id || "nova";
    estado.rascunho = a ? JSON.parse(JSON.stringify(a)) : { numero: prox, titulo: "", descricao: "", cor: "marinho", board: null, materiais: [] };
    estado.boardNovo = null; // material criado agora (apagado se cancelar)
    desenhar();
    main.querySelector("#form-aula")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function formAula() {
    const r = estado.rascunho;
    return `<section class="cartao" id="form-aula" aria-labelledby="t-fa">
      <h2 id="t-fa">${estado.editando === "nova" ? "Nova aula" : `Editar aula ${esc(r.numero)}`}</h2>
      <form class="formulario" id="f-aula" novalidate>
        <div class="campos-3">
          <label class="campo"><span>Número</span><input name="numero" type="number" min="0" max="999" value="${esc(r.numero)}"></label>
          <label class="campo campo-largo"><span>Título</span><input name="titulo" required maxlength="160" value="${esc(r.titulo)}" placeholder="Oferta e demanda"></label>
        </div>
        <div class="campos-3">
          <label class="campo campo-largo"><span>Descrição <em class="opcional">(opcional)</em></span><input name="descricao" maxlength="5000" value="${esc(r.descricao || "")}"></label>
          <label class="campo"><span>Cor da capa</span><select name="cor"><option value="marinho">Marinho</option><option value="cobalto"${r.cor === "cobalto" ? " selected" : ""}>Cobalto</option></select></label>
        </div>
        <fieldset class="campo"><legend>Apresentação (Board)</legend><div id="bloco-board"></div></fieldset>
        <fieldset class="campo"><legend>Materiais e links</legend>
          <div id="materiais"></div>
          <button class="btn btn-gelo btn-pequeno" type="button" id="add-mat">${icone("novo")}Adicionar material</button>
          <p class="ajuda">Notebook do Colab (envie o .ipynb), listas em PDF, vídeos, artigos… Os prazos são definidos por turma, na Programação.</p>
        </fieldset>
        <p class="erro" id="erro" role="alert" hidden></p>
        <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit">${estado.editando === "nova" ? "Criar aula" : "Salvar aula"}</button><button class="btn btn-gelo" type="button" id="cancelar">Cancelar</button></div>
      </form>
    </section>`;
  }

  function desenharBoard() {
    const el = main.querySelector("#bloco-board"); if (!el) return;
    const b = estado.rascunho.board;
    el.innerHTML = `
      ${b ? `<div class="board-atual">
          ${b.capa ? `<img class="capa-board" src="${esc(b.capa)}" alt="Primeira página">` : ""}
          <div><p class="ativ-titulo">${esc(b.titulo || "Apresentação")}</p><p class="legenda">${esc(b.paginas)} ${b.paginas === 1 ? "página" : "páginas"}</p>
            <div class="pedir-linha"><a class="btn btn-gelo btn-pequeno" href="board/material.html?id=${encodeURIComponent(b.material)}" target="_blank" rel="noopener">${icone("olho")}Abrir no Board</a>
            <span class="legenda">Lá você testa e ajusta campos e links.</span></div></div>
        </div>` : '<p class="legenda">Envie o PDF da apresentação. Cada página vira uma imagem leve, e o PDF não fica guardado.</p>'}
      <div class="envio-pdf">
        <label class="btn btn-principal btn-pequeno">${icone("upload")}${b ? "Trocar PDF" : "Enviar PDF"}<input type="file" id="pdf" accept="application/pdf,.pdf" class="sr-only"></label>
        <label class="check check-simples"><input type="checkbox" id="lacunas"><span>Transformar lacunas "_____" em campos de resposta</span></label>
      </div>
      <div class="progresso-pdf" id="prog-pdf" hidden><div class="barra"><span id="prog-barra" style="width:0%"></span></div><p class="legenda" id="prog-txt"></p></div>`;
    el.querySelector("#pdf").addEventListener("change", async (ev) => {
      const arq = ev.target.files?.[0]; if (!arq) return;
      const prog = el.querySelector("#prog-pdf"), barra = el.querySelector("#prog-barra"), txt = el.querySelector("#prog-txt");
      const passo = (fase, n, total, base) => { const pct = Math.round(base + (n / total) * 50); barra.style.width = `${pct}%`; txt.textContent = `${fase}: página ${n} de ${total}`; };
      prog.hidden = false; ev.target.disabled = true;
      try {
        const M = await boardMat();
        const conv = await M.converterPdf(arq, { detectarLacunas: el.querySelector("#lacunas").checked, aoProgresso: (n, t) => passo("Convertendo", n, t, 0) });
        const titulo = estado.rascunho.titulo || conv.titulo;
        const id = await M.salvarMaterial({ titulo, capa: conv.capa, paginas: conv.paginas }, { aoProgresso: (n, t) => passo("Salvando", n, t, 50) });
        if (estado.boardNovo) await M.excluirMaterial(estado.boardNovo).catch(() => {}); // troca feita antes de salvar a aula
        estado.boardNovo = id;
        estado.rascunho.board = { material: id, paginas: conv.paginas.length, capa: conv.capa, titulo };
        avisar("PDF convertido em Board."); desenharBoard();
      } catch (e) {
        console.error(e);
        txt.textContent = "Não foi possível converter este PDF. Confira se o arquivo abre normalmente e tente de novo.";
        ev.target.disabled = false;
      }
    });
  }

  function desenharMateriais() {
    const el = main.querySelector("#materiais"); if (!el) return;
    const ms = estado.rascunho.materiais;
    el.innerHTML = ms.length ? ms.map((m, i) => `
      <div class="mat-linha mat-linha-bib" data-i="${i}">
        <select data-campo="tipo" aria-label="Tipo">${TIPOS.map((t) => `<option value="${t.id}"${t.id === m.tipo ? " selected" : ""}>${t.rotulo}</option>`).join("")}</select>
        <input data-campo="titulo" aria-label="Título" placeholder="Título (ex.: Lista 3)" maxlength="120" value="${esc(m.titulo || "")}">
        ${m.tipo === "notebook" ? `<div class="envio-nb">
            ${m.arquivo ? `<span class="nb-nome" title="${esc(m.nome || "")}">${icone("colab")}${esc(m.nome || "notebook.ipynb")}</span>` : '<span class="legenda">Nenhum arquivo enviado</span>'}
            <label class="btn btn-gelo btn-pequeno">${icone("upload")}${m.arquivo ? "Trocar" : "Enviar .ipynb"}<input type="file" accept=".ipynb,application/x-ipynb+json,application/json" class="sr-only" data-nb="${i}"></label>
          </div>`
        : `<input data-campo="url" aria-label="Link" placeholder="https://…" maxlength="1000" value="${esc(m.url || "")}">`}
        <div class="mat-botoes">
          <button class="btn-icone-claro" type="button" data-sobe="${i}" aria-label="Subir"${i === 0 ? " disabled" : ""}>↑</button>
          <button class="btn-icone-claro" type="button" data-tira="${i}" aria-label="Remover">${icone("x")}</button>
        </div>
      </div>`).join("") : '<p class="legenda">Nenhum material.</p>';
    el.querySelectorAll("[data-campo]").forEach((inp) => inp.addEventListener("input", () => { ms[Number(inp.closest(".mat-linha").dataset.i)][inp.dataset.campo] = inp.value; }));
    el.querySelectorAll("select[data-campo=tipo]").forEach((sel) => sel.addEventListener("change", () => desenharMateriais()));
    el.querySelectorAll("[data-nb]").forEach((inp) => inp.addEventListener("change", async () => {
      const arq = inp.files?.[0]; if (!arq) return;
      const m = ms[Number(inp.dataset.nb)], caixa = inp.closest(".envio-nb");
      caixa.innerHTML = '<span class="legenda" aria-live="polite">Enviando… 0%</span>';
      try {
        const r = await enviarNotebook(arq, { aoProgresso: (x) => { caixa.firstElementChild.textContent = `Enviando… ${Math.round(x * 100)}%`; } });
        if (m.arquivo && estado.nbNovos.includes(m.arquivo)) apagarArquivo(m.arquivo).catch(() => {}); // troca antes de salvar
        Object.assign(m, { arquivo: r.id, nome: r.nome, url: linkNotebook(r.id) });
        if (!m.titulo) m.titulo = r.nome.replace(/\.ipynb$/i, "");
        estado.nbNovos.push(r.id);
        avisar("Notebook enviado."); const er = main.querySelector("#erro"); if (er) er.hidden = true;
      } catch (e) {
        console.error(e);
        avisar(e.code === "nb/tipo" ? "Escolha um arquivo .ipynb." : e.code === "nb/grande" ? `O notebook passa de ${LIMITE_NOTEBOOK / 1048576} MB. Limpe as saídas (Editar → Limpar todas as saídas) e envie de novo.` : e.code === "nb/invalido" ? "Esse arquivo não parece um notebook do Colab/Jupyter." : "Não foi possível enviar o notebook.", "erro");
      }
      desenharMateriais();
    }));
    el.querySelectorAll("[data-tira]").forEach((b) => b.addEventListener("click", () => { ms.splice(Number(b.dataset.tira), 1); desenharMateriais(); }));
    el.querySelectorAll("[data-sobe]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.sobe); [ms[i - 1], ms[i]] = [ms[i], ms[i - 1]]; desenharMateriais(); }));
  }

  function ligarFormAula(el) {
    desenharBoard(); desenharMateriais();
    const f = el.querySelector("#f-aula");
    ["numero", "titulo", "descricao", "cor"].forEach((k) => f[k].addEventListener("input", () => { estado.rascunho[k] = f[k].value; }));
    el.querySelector("#add-mat").addEventListener("click", () => { estado.rascunho.materiais.push({ tipo: "pdf", titulo: "", url: "" }); desenharMateriais(); el.querySelector(".mat-linha:last-child [data-campo=titulo]")?.focus(); });
    el.querySelector("#cancelar").addEventListener("click", async () => {
      if (estado.boardNovo) { const M = await boardMat(); await M.excluirMaterial(estado.boardNovo).catch(() => {}); }
      for (const a of estado.nbNovos) apagarArquivo(a).catch(() => {});
      estado.nbNovos = [];
      estado.editando = null; estado.boardNovo = null; desenhar();
    });
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const erro = el.querySelector("#erro"); erro.hidden = true;
      const falha = (m, c) => { erro.textContent = m; erro.hidden = false; c?.focus(); };
      const r = estado.rascunho;
      if (!f.titulo.value.trim()) return falha("Dê um título à aula.", f.titulo);
      r.materiais = r.materiais.filter((m) => m.tipo === "notebook" || m.url || m.titulo);
      const semArq = r.materiais.find((m) => m.tipo === "notebook" && !m.arquivo);
      if (semArq) return falha(`Envie o arquivo .ipynb de "${semArq.titulo || "Notebook do Colab"}".`);
      r.materiais.forEach((m) => { if (m.tipo !== "notebook") { delete m.arquivo; delete m.nome; } });
      const ruim = r.materiais.find((m) => m.tipo !== "notebook" && !/^https?:\/\//i.test(String(m.url || "").trim()));
      if (ruim) return falha(`O material "${ruim.titulo || ruim.tipo}" precisa de um link que comece com https://.`);
      const ant = estado.editando === "nova" ? null : aulas.find((x) => x.id === estado.editando);
      const d = discDe(estado.disc);
      const dados = { ...r, numero: f.numero.value, titulo: f.titulo.value, descricao: f.descricao.value, cor: f.cor.value, disciplinaId: d.id, disciplina: d.nome };
      try {
        const id = await salvarAulaBiblioteca(ant?.id, dados, ant);
        // Board trocado: o antigo só é apagado se nenhuma turma estiver usando
        if (ant?.board?.material && ant.board.material !== dados.board?.material && !programacao.some((p) => p.folhaMaterial === ant.board.material)) {
          const M = await boardMat(); await M.excluirMaterial(ant.board.material).catch(() => {});
        }
        const ficam = new Set(dados.materiais.map((m) => m.arquivo).filter(Boolean));
        for (const a of [...(ant?.materiais || []).map((m) => m.arquivo), ...estado.nbNovos]) if (a && !ficam.has(a)) apagarArquivo(a).catch(() => {});
        estado.nbNovos = [];
        const salva = { ...dados, id, numero: Number(dados.numero) || 0, titulo: dados.titulo.trim() };
        if (ant) Object.assign(ant, salva); else aulas.push(salva);
        estado.editando = null; estado.boardNovo = null;
        avisar(ant ? "Aula salva." : "Aula criada na biblioteca."); desenhar();
      } catch (e) { console.error(e); falha("Não foi possível salvar. Tente de novo."); }
    });
  }

  // =================== PROGRAMAÇÃO ===================
  function abaProgramacao(el) {
    const t = ctx.turmaDe(estado.turma);
    const d = t ? discDe(t.disciplinaId) : null;
    const lista = d ? aulasDa(d.id) : [];
    const progDe = (aulaId) => programacao.find((p) => p.turma === estado.turma && p.aula === aulaId);
    const nLib = lista.filter((a) => progDe(a.id)?.status === "liberada").length;
    el.innerHTML = `
      <div class="barra-filtros">
        <select id="sel-turma" aria-label="Turma">${ctx.turmas.map((x) => `<option value="${esc(x.id)}"${x.id === estado.turma ? " selected" : ""}>${esc([x.instituicao, rotuloTurma(x)].filter(Boolean).join(" · "))}${x.ativa === false ? " (encerrada)" : ""}</option>`).join("")}</select>
      </div>
      ${!ctx.turmas.length ? '<section class="cartao"><p class="vazio">Crie uma turma em Turmas e alunos.</p></section>'
      : !d ? `<section class="cartao"><p class="vazio" style="margin-bottom:12px">Esta turma ainda não está ligada a uma disciplina da biblioteca.</p>
          ${disciplinas.length ? `<div class="pedir-linha"><select id="ligar-disc" aria-label="Disciplina da biblioteca">${disciplinas.map((x) => `<option value="${esc(x.id)}"${norm(x.nome) === norm(t.disciplina) ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>
            <button class="btn btn-principal btn-pequeno" type="button" id="btn-ligar">Usar esta disciplina</button></div>` : '<p class="legenda">Crie a disciplina na aba Biblioteca.</p>'}</section>`
      : `
        <div class="barra-lote">
          <p class="tl-principal"><strong>${esc(d.nome)}</strong> · ${nLib} de ${lista.length} ${lista.length === 1 ? "aula liberada" : "aulas liberadas"}</p>
          ${lista.length ? '<button class="btn btn-gelo btn-pequeno" type="button" id="liberar-todas">Liberar todas</button>' : ""}
        </div>
        ${lista.length ? `<ul class="lista-alunos">${lista.map((a) => {
          const p = progDe(a.id) || {};
          const lib = p.status === "liberada";
          const boardOk = a.board && p.folha && p.folhaMaterial === a.board.material;
          return `<li class="cartao prog-item${lib ? " liberada" : ""}" data-aula="${esc(a.id)}">
            <div class="aluno-cab">
              ${a.board?.capa ? `<img class="mini-capa" src="${esc(a.board.capa)}" alt="">` : `<span class="mini-capa mini-capa-vazia" aria-hidden="true"><small>Aula</small>${esc(String(a.numero ?? "").padStart(2, "0"))}</span>`}
              <div class="tl-principal"><p class="ativ-titulo">Aula ${esc(a.numero ?? "")} · ${esc(a.titulo)}</p>
                <p class="legenda">${lib ? `Liberada${p.data ? ` · ${esc(dataCurta(p.data))}` : ""}` : "Oculta para os alunos"}</p></div>
              <label class="interruptor"><input type="checkbox" data-campo="liberada"${lib ? " checked" : ""}><span>${lib ? "Liberada" : "Liberar"}</span></label>
            </div>
            <div class="prog-campos">
              <label class="campo"><span>Data</span><input type="date" data-campo="data" value="${esc(p.data || "")}"></label>
              <label class="campo"><span>Horário</span><input data-campo="hora" maxlength="40" value="${esc(p.hora || "")}" placeholder="19h às 21h"></label>
              ${(a.materiais || []).map((m, i) => `<label class="campo"><span>Prazo · ${esc(m.titulo || m.tipo)}</span><input type="date" data-prazo="${i}" value="${esc(p.prazos?.[String(i)] || "")}"></label>`).join("")}
            </div>
            <div class="tl-acoes">
              ${a.board ? (boardOk
                ? `<a class="btn btn-principal btn-pequeno" href="${esc(linkFolha(p.folha))}" target="_blank" rel="noopener">${icone("play")}Apresentar</a>`
                : `<button class="btn btn-principal btn-pequeno" type="button" data-preparar>${icone("play")}${p.folha ? "Atualizar Board da turma" : "Preparar Board da turma"}</button>`)
                : '<span class="legenda">Sem Board na biblioteca</span>'}
              <a class="btn btn-gelo btn-pequeno" href="aula.html?id=${encodeURIComponent(a.id)}&t=${encodeURIComponent(estado.turma)}" target="_blank" rel="noopener">${icone("olho")}Ver como aluno</a>
              <span class="legenda salvo" aria-live="polite"></span>
            </div>
          </li>`;
        }).join("")}</ul>` : '<section class="cartao"><p class="vazio">Esta disciplina ainda não tem aulas na biblioteca.</p></section>'}`}`;

    el.querySelector("#sel-turma")?.addEventListener("change", (e) => { estado.turma = e.target.value; desenhar(); });
    el.querySelector("#btn-ligar")?.addEventListener("click", async () => {
      const did = el.querySelector("#ligar-disc").value, dd = discDe(did);
      try { t.disciplinaId = did; t.disciplina = dd.nome; await salvarTurma(t.id, t); avisar("Turma ligada à disciplina."); desenhar(); }
      catch (e) { console.error(e); avisar("Não foi possível salvar.", "erro"); }
    });
    el.querySelector("#liberar-todas")?.addEventListener("click", async () => {
      try {
        for (const a of lista) { const p = progDe(a.id); if (p?.status !== "liberada") await gravarProg(a, { status: "liberada" }); }
        avisar("Todas as aulas liberadas."); desenhar();
      } catch (e) { console.error(e); avisar("Algumas não foram salvas.", "erro"); desenhar(); }
    });
    el.querySelectorAll(".prog-item").forEach((li) => {
      const a = aulas.find((x) => x.id === li.dataset.aula), info = li.querySelector(".salvo");
      let espera;
      const salvarAgora = async (mudancas, redesenhar = false) => {
        info.textContent = "Salvando…";
        try { await gravarProg(a, mudancas); info.textContent = "Salvo"; if (redesenhar) desenhar(); }
        catch (e) { console.error(e); info.textContent = "Não foi possível salvar"; }
      };
      li.querySelector("[data-campo=liberada]").addEventListener("change", (e) => salvarAgora({ status: e.target.checked ? "liberada" : "oculta" }, true));
      li.querySelectorAll("[data-campo=data],[data-campo=hora],[data-prazo]").forEach((inp) => inp.addEventListener("input", () => {
        clearTimeout(espera);
        espera = setTimeout(() => {
          const prazos = {}; li.querySelectorAll("[data-prazo]").forEach((x) => { if (x.value) prazos[x.dataset.prazo] = x.value; });
          salvarAgora({ data: li.querySelector("[data-campo=data]").value, hora: li.querySelector("[data-campo=hora]").value, prazos });
        }, 600);
      }));
      li.querySelector("[data-preparar]")?.addEventListener("click", async (ev) => {
        const b = ev.currentTarget; b.disabled = true; info.textContent = "Preparando o Board…";
        try {
          const F = await boardFolhas();
          const nome = [t.instituicao, t.disciplina, t.nome, t.semestre].filter(Boolean).join(" · ");
          const folha = await F.criarFolha({ id: a.board.material, titulo: a.board.titulo || a.titulo, capa: a.board.capa }, `Turma ${nome}`.slice(0, 80), t.id);
          await gravarProg(a, { folha, folhaMaterial: a.board.material });
          avisar("Board da turma pronto. Use Apresentar na aula."); desenhar();
        } catch (e) { console.error(e); info.textContent = "Não foi possível preparar o Board"; b.disabled = false; }
      });
    });
  }

  async function gravarProg(aula, mudancas) {
    const t = ctx.turmaDe(estado.turma);
    const atual = programacao.find((p) => p.turma === estado.turma && p.aula === aula.id) || { turma: estado.turma, aula: aula.id, status: "oculta", prazos: {} };
    const novo = { ...atual, ...mudancas, disciplinaId: t.disciplinaId };
    await salvarProgramacao(novo);
    const i = programacao.findIndex((p) => p.turma === novo.turma && p.aula === novo.aula);
    if (i >= 0) programacao[i] = { ...novo, id: idProgramacao(novo.turma, novo.aula) }; else programacao.push({ ...novo, id: idProgramacao(novo.turma, novo.aula) });
  }

  desenhar();
});

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Formulário de aula da biblioteca (usado em Minhas disciplinas e na página da turma).
// Apresentação: Board já enviado ou PDF novo (vira Board). Materiais: notebook .ipynb enviado, PDF, links.
// Na página da turma, mostra também data, horário e "liberar já" para aquela turma.
import { avisar } from "./prof-shell.js";
import { salvarAulaBiblioteca, enviarNotebook, apagarArquivo, linkNotebook, LIMITE_NOTEBOOK } from "./prof-dados.js";
import { esc, icone } from "./ui.js";

export const TIPOS = [
  { id: "notebook", rotulo: "Notebook do Colab (.ipynb)" },
  { id: "pdf", rotulo: "PDF / arquivo (link)" }, { id: "link", rotulo: "Link" }, { id: "colab", rotulo: "Colab (link)" },
  { id: "video", rotulo: "Vídeo" }, { id: "board", rotulo: "Outro Board (link)" },
];
// o código do Board (conversão do PDF) é carregado só quando precisa
export const boardMat = () => import("../../../board/assets/js/lib/materiais-api.js");

/**
 * @param {HTMLElement} caixa  onde o formulário é desenhado
 * @param {object} op
 *   aula: aula existente (editar) ou null (nova) · numero: próximo número sugerido
 *   disciplina: { id, nome } · programacao: lista (para não apagar Board em uso)
 *   turma: { rotulo } → mostra data/horário/liberar para a turma
 *   aoSalvar(aulaSalva, extraTurma) · aoCancelar()
 */
export function montarEditorAula(caixa, op) {
  const a = op.aula;
  const est = {
    r: a ? JSON.parse(JSON.stringify(a)) : { numero: op.numero ?? 1, titulo: "", descricao: "", cor: "marinho", board: null, materiais: [] },
    boardNovo: null, nbNovos: [], modoBoard: a?.board ? "atual" : "nenhum", boards: null,
  };
  caixa.innerHTML = `<section class="cartao" id="form-aula" aria-labelledby="t-fa">
      <h2 id="t-fa">${a ? `Editar aula ${esc(a.numero ?? "")}` : op.turma ? "Nova aula da turma" : "Nova aula"}</h2>
      ${op.turma && !a ? `<p class="legenda" style="margin:-4px 0 16px">Ela fica guardada na biblioteca de ${esc(op.disciplina.nome)} (para usar em outros semestres) e já entra na programação desta turma.</p>` : ""}
      <form class="formulario" id="f-aula" novalidate>
        <div class="campos-3">
          <label class="campo"><span>Número</span><input name="numero" type="number" min="0" max="999" value="${esc(est.r.numero)}"></label>
          <label class="campo campo-largo"><span>Título</span><input name="titulo" required maxlength="160" value="${esc(est.r.titulo)}" placeholder="Oferta e demanda"></label>
        </div>
        <div class="campos-3">
          <label class="campo campo-largo"><span>Descrição <em class="opcional">(opcional)</em></span><input name="descricao" maxlength="5000" value="${esc(est.r.descricao || "")}"></label>
          <label class="campo"><span>Cor da capa</span><select name="cor"><option value="marinho">Marinho</option><option value="cobalto"${est.r.cor === "cobalto" ? " selected" : ""}>Cobalto</option></select></label>
        </div>
        <fieldset class="campo"><legend>Apresentação (Board)</legend><div id="bloco-board"></div></fieldset>
        <fieldset class="campo"><legend>Materiais e links</legend>
          <div id="materiais"></div>
          <button class="btn btn-gelo btn-pequeno" type="button" id="add-mat">${icone("novo")}Adicionar material</button>
          <p class="ajuda">Notebook do Colab (envie o .ipynb), listas em PDF, vídeos, artigos…</p>
        </fieldset>
        ${op.turma && !a ? '<label class="check check-simples"><input type="checkbox" name="liberar"><span>Liberar já para a turma (a aula e todos os materiais)</span></label>' : ""}
        <p class="erro" id="erro" role="alert" hidden></p>
        <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit">${a ? "Salvar aula" : "Criar aula"}</button><button class="btn btn-gelo" type="button" id="cancelar">Cancelar</button></div>
      </form>
    </section>`;
  const f = caixa.querySelector("#f-aula");
  ["numero", "titulo", "descricao", "cor"].forEach((k) => f[k].addEventListener("input", () => { est.r[k] = f[k].value; }));

  // ---------- apresentação ----------
  async function desenharBoard() {
    const el = caixa.querySelector("#bloco-board"); if (!el) return;
    const b = est.r.board;
    const opcoes = [["nenhum", "Sem apresentação"], ["existente", "Usar um Board já enviado"], ["pdf", "Enviar PDF novo"], ["branco", "Criar Board em branco"]];
    el.innerHTML = `
      ${b ? `<div class="board-atual">
          ${b.capa ? `<img class="capa-board" src="${esc(b.capa)}" alt="Primeira página">` : ""}
          <div><p class="ativ-titulo">${esc(b.titulo || "Apresentação")}</p><p class="legenda">${esc(b.paginas)} ${b.paginas === 1 ? "página" : "páginas"}</p>
            <div class="pedir-linha"><a class="btn btn-gelo btn-pequeno" href="board/material.html?id=${encodeURIComponent(b.material)}" target="_blank" rel="noopener">${icone("olho")}Abrir no Board</a>
            <button class="btn btn-gelo btn-pequeno" type="button" id="tirar-board">${icone("x")}Tirar da aula</button></div></div>
        </div>` : ""}
      <div class="opcoes-board" role="radiogroup" aria-label="Apresentação">
        ${opcoes.filter(([v]) => !(b && v === "nenhum")).map(([v, t]) => `<label class="check check-simples"><input type="radio" name="modo-board" value="${v}"${est.modoBoard === v ? " checked" : ""}><span>${b && v !== "nenhum" ? ({ pdf: "Trocar por PDF novo", branco: "Trocar por Board em branco" }[v] || "Trocar por outro Board já enviado") : t}</span></label>`).join("")}
      </div>
      <div id="board-extra"></div>`;
    el.querySelectorAll("[name=modo-board]").forEach((r) => r.addEventListener("change", () => { est.modoBoard = r.value; desenharBoard(); }));
    el.querySelector("#tirar-board")?.addEventListener("click", () => { est.r.board = null; est.modoBoard = "nenhum"; desenharBoard(); });
    const extra = el.querySelector("#board-extra");
    if (est.modoBoard === "existente") {
      extra.innerHTML = '<p class="legenda">Carregando os Boards…</p>';
      try { est.boards ??= await (await boardMat()).listarMateriais(); } catch (e) { console.error(e); est.boards = []; }
      const lista = est.boards.filter((m) => m.capa && m.id !== b?.material);
      extra.innerHTML = lista.length ? `<div class="pedir-linha"><select id="sel-board" aria-label="Board já enviado"><option value="" selected disabled>Escolha o Board…</option>${lista.map((m) => `<option value="${esc(m.id)}">${esc(m.titulo)} · ${esc(m.paginas)} pág.</option>`).join("")}</select>
          <button class="btn btn-principal btn-pequeno" type="button" id="usar-board">Usar este Board</button></div>`
        : '<p class="legenda">Nenhum Board enviado ainda. Escolha "Enviar PDF novo".</p>';
      extra.querySelector("#usar-board")?.addEventListener("click", () => {
        const m = est.boards.find((x) => x.id === extra.querySelector("#sel-board").value);
        if (!m) { avisar("Escolha o Board.", "erro"); return; }
        est.r.board = { material: m.id, paginas: m.paginas, capa: m.capa, titulo: m.titulo };
        if (!f.titulo.value.trim()) { f.titulo.value = m.titulo; est.r.titulo = m.titulo; }
        est.modoBoard = "atual"; desenharBoard();
      });
    } else if (est.modoBoard === "pdf") {
      extra.innerHTML = `<div class="envio-pdf">
          <label class="btn btn-principal btn-pequeno">${icone("upload")}Escolher PDF<input type="file" id="pdf" accept="application/pdf,.pdf" class="sr-only"></label>
          <label class="check check-simples"><input type="checkbox" id="lacunas"><span>Transformar lacunas "_____" em campos de resposta</span></label>
        </div>
        <p class="legenda">Cada página vira uma imagem leve, e o PDF não fica guardado.</p>
        <div class="progresso-pdf" id="prog-pdf" hidden><div class="barra"><span id="prog-barra" style="width:0%"></span></div><p class="legenda" id="prog-txt"></p></div>`;
      extra.querySelector("#pdf").addEventListener("change", async (ev) => {
        const arq = ev.target.files?.[0]; if (!arq) return;
        const prog = extra.querySelector("#prog-pdf"), barra = extra.querySelector("#prog-barra"), txt = extra.querySelector("#prog-txt");
        const passo = (fase, n, total, base) => { barra.style.width = `${Math.round(base + (n / total) * 50)}%`; txt.textContent = `${fase}: página ${n} de ${total}`; };
        prog.hidden = false; ev.target.disabled = true;
        try {
          const M = await boardMat();
          const conv = await M.converterPdf(arq, { detectarLacunas: extra.querySelector("#lacunas").checked, aoProgresso: (n, t) => passo("Convertendo", n, t, 0) });
          const titulo = est.r.titulo || conv.titulo;
          const id = await M.salvarMaterial({ titulo, capa: conv.capa, paginas: conv.paginas }, { aoProgresso: (n, t) => passo("Salvando", n, t, 50) });
          if (est.boardNovo) await M.excluirMaterial(est.boardNovo).catch(() => {}); // troca feita antes de salvar a aula
          est.boardNovo = id;
          est.r.board = { material: id, paginas: conv.paginas.length, capa: conv.capa, titulo };
          est.boards = null; est.modoBoard = "atual";
          avisar("PDF convertido em Board."); desenharBoard();
        } catch (e) {
          console.error(e);
          txt.textContent = "Não foi possível converter este PDF. Confira se o arquivo abre normalmente e tente de novo.";
          ev.target.disabled = false;
        }
      });
    } else if (est.modoBoard === "branco") {
      extra.innerHTML = `<div class="pedir-linha"><button class="btn btn-principal btn-pequeno" type="button" id="criar-branco">${icone("novo")}Criar Board em branco</button></div>
        <p class="legenda">Começa com uma página em branco. Depois, em "Abrir no Board", você acrescenta páginas em branco e de vídeo.</p>`;
      extra.querySelector("#criar-branco").addEventListener("click", async (ev) => {
        const titulo = f.titulo.value.trim();
        if (!titulo) { avisar("Dê um título à aula antes: ele vai na capa do Board.", "erro"); f.titulo.focus(); return; }
        ev.currentTarget.disabled = true;
        try {
          const M = await boardMat();
          const novo = await M.criarBoardEmBranco(titulo);
          if (est.boardNovo) await M.excluirMaterial(est.boardNovo).catch(() => {}); // troca feita antes de salvar a aula
          est.boardNovo = novo.id;
          est.r.board = { material: novo.id, paginas: 1, capa: novo.capa, titulo };
          est.boards = null; est.modoBoard = "atual";
          avisar("Board em branco criado."); desenharBoard();
        } catch (e) { console.error(e); avisar("Não foi possível criar o Board. Tente de novo.", "erro"); desenharBoard(); }
      });
    } else extra.innerHTML = "";
  }

  // ---------- materiais ----------
  function desenharMateriais() {
    const el = caixa.querySelector("#materiais"); if (!el) return;
    const ms = est.r.materiais;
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
      const m = ms[Number(inp.dataset.nb)], cx = inp.closest(".envio-nb");
      cx.innerHTML = '<span class="legenda" aria-live="polite">Enviando… 0%</span>';
      try {
        const r = await enviarNotebook(arq, { aoProgresso: (x) => { cx.firstElementChild.textContent = `Enviando… ${Math.round(x * 100)}%`; } });
        if (m.arquivo && est.nbNovos.includes(m.arquivo)) apagarArquivo(m.arquivo).catch(() => {}); // troca antes de salvar
        Object.assign(m, { arquivo: r.id, nome: r.nome, url: linkNotebook(r.id) });
        if (!m.titulo) m.titulo = r.nome.replace(/\.ipynb$/i, "");
        est.nbNovos.push(r.id);
        avisar("Notebook enviado."); caixa.querySelector("#erro").hidden = true;
      } catch (e) {
        console.error(e);
        avisar(e.code === "nb/tipo" ? "Escolha um arquivo .ipynb." : e.code === "nb/grande" ? `O notebook passa de ${LIMITE_NOTEBOOK / 1048576} MB. Limpe as saídas (Editar → Limpar todas as saídas) e envie de novo.` : e.code === "nb/invalido" ? "Esse arquivo não parece um notebook do Colab/Jupyter." : "Não foi possível enviar o notebook.", "erro");
      }
      desenharMateriais();
    }));
    el.querySelectorAll("[data-tira]").forEach((b) => b.addEventListener("click", () => { ms.splice(Number(b.dataset.tira), 1); desenharMateriais(); }));
    el.querySelectorAll("[data-sobe]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.sobe); [ms[i - 1], ms[i]] = [ms[i], ms[i - 1]]; desenharMateriais(); }));
  }

  desenharBoard(); desenharMateriais();
  caixa.querySelector("#add-mat").addEventListener("click", () => { est.r.materiais.push({ tipo: "pdf", titulo: "", url: "" }); desenharMateriais(); caixa.querySelector(".mat-linha:last-child [data-campo=titulo]")?.focus(); });
  caixa.querySelector("#cancelar").addEventListener("click", async () => {
    if (est.boardNovo) { const M = await boardMat(); await M.excluirMaterial(est.boardNovo).catch(() => {}); }
    for (const x of est.nbNovos) apagarArquivo(x).catch(() => {});
    op.aoCancelar?.();
  });
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const erro = caixa.querySelector("#erro"); erro.hidden = true;
    const falha = (m, c) => { erro.textContent = m; erro.hidden = false; c?.focus(); };
    const r = est.r;
    if (!f.titulo.value.trim()) return falha("Dê um título à aula.", f.titulo);
    r.materiais = r.materiais.filter((m) => m.tipo === "notebook" || m.url || m.titulo);
    const semArq = r.materiais.find((m) => m.tipo === "notebook" && !m.arquivo);
    if (semArq) return falha(`Envie o arquivo .ipynb de "${semArq.titulo || "Notebook do Colab"}".`);
    r.materiais.forEach((m) => { if (m.tipo !== "notebook") { delete m.arquivo; delete m.nome; } });
    const ruim = r.materiais.find((m) => m.tipo !== "notebook" && !/^https?:\/\//i.test(String(m.url || "").trim()));
    if (ruim) return falha(`O material "${ruim.titulo || ruim.tipo}" precisa de um link que comece com https://.`);
    const d = op.disciplina;
    const dados = { ...r, numero: f.numero.value, titulo: f.titulo.value, descricao: f.descricao.value, cor: f.cor.value, disciplinaId: d.id, disciplina: d.nome };
    const btn = f.querySelector("[type=submit]"); btn.disabled = true;
    try {
      const id = await salvarAulaBiblioteca(a?.id, dados, a);
      // Board trocado: o antigo só é apagado se nenhuma turma estiver usando e se foi enviado só para esta aula
      if (a?.board?.material && a.board.material !== dados.board?.material && !(op.programacao || []).some((p) => p.folhaMaterial === a.board.material) && !(op.emUso || (() => false))(a.board.material, a.id)) {
        const M = await boardMat(); await M.excluirMaterial(a.board.material).catch(() => {});
      }
      const ficam = new Set(dados.materiais.map((m) => m.arquivo).filter(Boolean));
      for (const x of [...(a?.materiais || []).map((m) => m.arquivo), ...est.nbNovos]) if (x && !ficam.has(x)) apagarArquivo(x).catch(() => {});
      const salva = { ...dados, id, numero: Number(dados.numero) || 0, titulo: dados.titulo.trim() };
      const extra = op.turma && !a ? { liberar: f.liberar.checked } : null;
      await op.aoSalvar(salva, extra);
    } catch (e) { console.error(e); falha("Não foi possível salvar. Tente de novo."); btn.disabled = false; }
  });
  caixa.querySelector("#form-aula").scrollIntoView({ behavior: "smooth", block: "start" });
}

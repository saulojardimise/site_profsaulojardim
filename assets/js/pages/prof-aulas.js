// prof-aulas.html: Aulas e materiais — criar, editar, publicar, apresentar.
import { areaProfessor, avisar, confirmarDuasVezes } from "../lib/prof-shell.js";
import { listarAulas, salvarAula, apagarAula, mudarStatusAula, rotuloTurma } from "../lib/prof-dados.js";
import { BOARD_URL } from "../config.js";
import { esc, icone, urlSegura, dataCurta, resumoMateriais } from "../lib/ui.js";

const TIPOS = [
  { id: "board", rotulo: "Board (slides)" }, { id: "colab", rotulo: "Colab" }, { id: "pdf", rotulo: "PDF / arquivo" },
  { id: "link", rotulo: "Link" }, { id: "video", rotulo: "Vídeo" },
];

areaProfessor("aulas", async (ctx, main) => {
  const aulas = await listarAulas();
  const estado = { filtroTurma: "", filtroStatus: "", editando: null, materiais: [] };

  const abrirPeloHash = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h === "nova") editar(null);
    else if (h && aulas.some((a) => a.id === h)) editar(h);
    else desenhar();
  };

  function editar(id) {
    const a = id ? aulas.find((x) => x.id === id) : null;
    estado.editando = id || "nova";
    estado.materiais = (a?.materiais || []).map((m) => ({ ...m }));
    desenhar();
    main.querySelector("#form-aula")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function desenhar() {
    const lista = aulas.filter((a) => (!estado.filtroTurma || a.turma === estado.filtroTurma) && (!estado.filtroStatus || a.status === estado.filtroStatus));
    const grupos = new Map();
    for (const a of lista) { if (!grupos.has(a.turma)) grupos.set(a.turma, []); grupos.get(a.turma).push(a); }
    main.innerHTML = `
      <div class="saudacao"><div><h1>Aulas e materiais</h1><p>Organize as aulas, anexe Boards, arquivos e links e escolha o que publicar.</p></div>
        <button class="btn btn-principal" type="button" id="btn-nova">${icone("novo")}Nova aula</button></div>
      ${estado.editando ? formulario() : ""}
      <div class="barra-filtros">
        <select id="filtro-turma" aria-label="Turma"><option value="">Todas as turmas</option>${ctx.turmas.map((t) => `<option value="${esc(t.id)}"${t.id === estado.filtroTurma ? " selected" : ""}>${esc(rotuloTurma(t))}</option>`).join("")}</select>
        <select id="filtro-status" aria-label="Situação"><option value="">Publicadas e rascunhos</option><option value="publicada"${estado.filtroStatus === "publicada" ? " selected" : ""}>Só publicadas</option><option value="rascunho"${estado.filtroStatus === "rascunho" ? " selected" : ""}>Só rascunhos</option></select>
      </div>
      ${lista.length ? [...grupos].map(([tid, as]) => `
        <section class="cartao" aria-label="${esc(rotuloTurma(ctx.turmaDe(tid)))}">
          <h2>${esc(rotuloTurma(ctx.turmaDe(tid)))}</h2>
          <ul class="tabela-linhas">${as.map((a) => {
            const board = (a.materiais || []).find((m) => m.tipo === "board");
            return `<li>
              <span class="ladrilho" aria-hidden="true">${esc(String(a.numero ?? "").padStart(2, "0"))}</span>
              <div class="tl-principal">
                <p class="ativ-titulo">${esc(a.titulo)}</p>
                <p class="legenda">${esc([dataCurta(a.data), a.hora, resumoMateriais(a.materiais)].filter(Boolean).join(" · ")) || "Sem data"}</p>
              </div>
              <span class="selo ${a.status === "publicada" ? "selo-ok" : "selo-cinza"}">${a.status === "publicada" ? "Publicada" : "Rascunho"}</span>
              <div class="tl-acoes">
                ${board ? `<a class="btn btn-principal btn-pequeno" href="${esc(urlSegura(board.url))}" target="_blank" rel="noopener">${icone("play")}Apresentar</a>` : ""}
                <button class="btn btn-gelo btn-pequeno" type="button" data-editar="${esc(a.id)}">${icone("lapis")}Editar</button>
                <button class="btn btn-gelo btn-pequeno" type="button" data-status="${esc(a.id)}">${a.status === "publicada" ? "Despublicar" : "Publicar"}</button>
                ${a.status === "publicada" ? `<a class="btn btn-gelo btn-pequeno" href="aula.html?id=${encodeURIComponent(a.id)}" target="_blank" rel="noopener">${icone("olho")}Ver</a>` : ""}
                <button class="btn btn-perigo btn-pequeno" type="button" data-apagar="${esc(a.id)}">${icone("lixo")}<span>Apagar</span></button>
              </div>
            </li>`;
          }).join("")}</ul>
        </section>`).join("") : `<section class="cartao"><p class="vazio">${aulas.length ? "Nenhuma aula com esse filtro." : "Nenhuma aula ainda. Clique em Nova aula."}</p></section>`}`;
    ligar();
  }

  function formulario() {
    const a = estado.editando === "nova" ? null : aulas.find((x) => x.id === estado.editando);
    const turmaPadrao = a?.turma || estado.filtroTurma || ctx.turmas[0]?.id || "";
    const proximoNum = Math.max(0, ...aulas.filter((x) => x.turma === turmaPadrao).map((x) => Number(x.numero) || 0)) + 1;
    return `<section class="cartao" id="form-aula" aria-labelledby="t-form-aula">
      <h2 id="t-form-aula">${a ? `Editar aula ${esc(a.numero ?? "")}` : "Nova aula"}</h2>
      ${ctx.turmas.length ? "" : '<p class="erro">Crie uma turma antes, em Turmas e alunos.</p>'}
      <form class="formulario" id="f-aula" novalidate>
        <div class="campos-3">
          <label class="campo campo-largo"><span>Turma</span><select name="turma" required>${ctx.turmas.map((t) => `<option value="${esc(t.id)}"${t.id === turmaPadrao ? " selected" : ""}>${esc(rotuloTurma(t))}</option>`).join("")}</select></label>
          <label class="campo"><span>Número</span><input name="numero" type="number" min="0" max="999" value="${esc(a?.numero ?? proximoNum)}"></label>
        </div>
        <label class="campo"><span>Título</span><input name="titulo" required maxlength="160" value="${esc(a?.titulo || "")}" placeholder="Oferta e demanda"></label>
        <div class="campos-3">
          <label class="campo"><span>Data</span><input name="data" type="date" value="${esc(a?.data || "")}"></label>
          <label class="campo"><span>Horário</span><input name="hora" maxlength="40" value="${esc(a?.hora || "")}" placeholder="19h às 21h"></label>
          <label class="campo"><span>Cor da capa</span><select name="cor"><option value="marinho">Marinho</option><option value="cobalto"${a?.cor === "cobalto" ? " selected" : ""}>Cobalto</option></select></label>
        </div>
        <label class="campo"><span>Descrição <em class="opcional">(opcional)</em></span><textarea name="descricao" rows="3" maxlength="5000">${esc(a?.descricao || "")}</textarea></label>
        <fieldset class="campo"><legend>Materiais</legend>
          <div id="materiais"></div>
          <button class="btn btn-gelo btn-pequeno" type="button" id="add-mat">${icone("novo")}Adicionar material</button>
          <p class="ajuda">Board: cole o link da folha (${esc(BOARD_URL)}f.html?id=…). Com prazo, o material vira atividade para o aluno.</p>
        </fieldset>
        <fieldset class="campo"><legend>Situação</legend>
          <div class="radios">
            <label class="check check-simples"><input type="radio" name="status" value="rascunho"${a?.status === "publicada" ? "" : " checked"}><span>Rascunho (só você vê)</span></label>
            <label class="check check-simples"><input type="radio" name="status" value="publicada"${a?.status === "publicada" ? " checked" : ""}><span>Publicada (alunos e site veem)</span></label>
          </div>
        </fieldset>
        <p class="erro" id="erro" role="alert" hidden></p>
        <div class="acoes" style="margin:0">
          <button class="btn btn-principal" type="submit">${a ? "Salvar alterações" : "Criar aula"}</button>
          <button class="btn btn-gelo" type="button" id="cancelar">Cancelar</button>
        </div>
      </form>
    </section>`;
  }

  function desenharMateriais() {
    const el = main.querySelector("#materiais"); if (!el) return;
    el.innerHTML = estado.materiais.length ? estado.materiais.map((m, i) => `
      <div class="mat-linha" data-i="${i}">
        <select data-campo="tipo" aria-label="Tipo">${TIPOS.map((t) => `<option value="${t.id}"${t.id === m.tipo ? " selected" : ""}>${t.rotulo}</option>`).join("")}</select>
        <input data-campo="titulo" aria-label="Título do material" placeholder="Título (ex.: Slides, Lista 3)" maxlength="120" value="${esc(m.titulo || "")}">
        <input data-campo="url" aria-label="Link" placeholder="https://…" maxlength="1000" value="${esc(m.url || "")}">
        <label class="mat-prazo"><span>Prazo</span><input data-campo="prazo" type="date" value="${esc(m.prazo || "")}"></label>
        <div class="mat-botoes">
          <button class="btn-icone-claro" type="button" data-sobe="${i}" aria-label="Subir"${i === 0 ? " disabled" : ""}>↑</button>
          <button class="btn-icone-claro" type="button" data-tira="${i}" aria-label="Remover material">${icone("x")}</button>
        </div>
      </div>`).join("") : '<p class="legenda">Nenhum material ainda.</p>';
    el.querySelectorAll(".mat-linha [data-campo]").forEach((inp) => inp.addEventListener("input", () => {
      estado.materiais[Number(inp.closest(".mat-linha").dataset.i)][inp.dataset.campo] = inp.value;
    }));
    el.querySelectorAll("[data-tira]").forEach((b) => b.addEventListener("click", () => { estado.materiais.splice(Number(b.dataset.tira), 1); desenharMateriais(); }));
    el.querySelectorAll("[data-sobe]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.sobe); [estado.materiais[i - 1], estado.materiais[i]] = [estado.materiais[i], estado.materiais[i - 1]]; desenharMateriais(); }));
  }

  function ligar() {
    main.querySelector("#btn-nova").addEventListener("click", () => { history.replaceState(null, "", "#nova"); editar(null); });
    main.querySelector("#filtro-turma").addEventListener("change", (e) => { estado.filtroTurma = e.target.value; desenhar(); });
    main.querySelector("#filtro-status").addEventListener("change", (e) => { estado.filtroStatus = e.target.value; desenhar(); });
    main.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => { history.replaceState(null, "", `#${b.dataset.editar}`); editar(b.dataset.editar); }));
    main.querySelectorAll("[data-status]").forEach((b) => b.addEventListener("click", async () => {
      const a = aulas.find((x) => x.id === b.dataset.status), novo = a.status === "publicada" ? "rascunho" : "publicada";
      try { await mudarStatusAula(a.id, novo); a.status = novo; avisar(novo === "publicada" ? "Aula publicada." : "Aula voltou para rascunho."); desenhar(); }
      catch (e) { console.error(e); avisar("Não foi possível salvar.", "erro"); }
    }));
    main.querySelectorAll("[data-apagar]").forEach((b) => confirmarDuasVezes(b, async () => {
      await apagarAula(b.dataset.apagar); aulas.splice(aulas.findIndex((x) => x.id === b.dataset.apagar), 1);
      if (estado.editando === b.dataset.apagar) estado.editando = null;
      avisar("Aula apagada."); desenhar();
    }));
    const f = main.querySelector("#f-aula"); if (!f) return;
    desenharMateriais();
    main.querySelector("#add-mat").addEventListener("click", () => { estado.materiais.push({ tipo: estado.materiais.some((m) => m.tipo === "board") ? "link" : "board", titulo: "", url: "" }); desenharMateriais(); main.querySelector(".mat-linha:last-child [data-campo=titulo]")?.focus(); });
    main.querySelector("#cancelar").addEventListener("click", () => { estado.editando = null; history.replaceState(null, "", location.pathname); desenhar(); });
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const erro = main.querySelector("#erro"); erro.hidden = true;
      const falha = (msg, campo) => { erro.textContent = msg; erro.hidden = false; campo?.focus(); };
      if (!f.turma.value) return falha("Escolha a turma.", f.turma);
      if (!f.titulo.value.trim()) return falha("Dê um título à aula.", f.titulo);
      const mats = estado.materiais.filter((m) => m.url || m.titulo);
      const ruim = mats.find((m) => !/^https?:\/\//i.test(String(m.url || "").trim()));
      if (ruim) return falha(`O material "${ruim.titulo || ruim.tipo}" precisa de um link que comece com https://.`);
      const t = ctx.turmaDe(f.turma.value);
      const anterior = estado.editando === "nova" ? null : aulas.find((x) => x.id === estado.editando);
      const dados = { turma: f.turma.value, disciplina: t?.disciplina || "", numero: f.numero.value, titulo: f.titulo.value, descricao: f.descricao.value, data: f.data.value, hora: f.hora.value, cor: f.cor.value, status: f.status.value, materiais: mats };
      try {
        const id = await salvarAula(anterior?.id, dados, anterior);
        const salva = { ...dados, id, numero: Number(dados.numero) || 0, materiais: mats.map((m) => ({ ...m, url: m.url.trim() })) };
        if (anterior) Object.assign(anterior, salva); else aulas.push(salva);
        aulas.sort((x, y) => String(x.turma).localeCompare(String(y.turma)) || (x.numero ?? 0) - (y.numero ?? 0));
        estado.editando = null; history.replaceState(null, "", location.pathname);
        avisar(anterior ? "Aula salva." : "Aula criada."); desenhar();
      } catch (e) { console.error(e); falha("Não foi possível salvar. Tente de novo."); }
    });
  }

  abrirPeloHash();
});

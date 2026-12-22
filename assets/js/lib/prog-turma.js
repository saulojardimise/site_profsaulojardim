// Lista de aulas de UMA turma (programação): liberar/ocultar (liberar = aula e todos os materiais)
// e o Board da turma.
// Usada em Minhas disciplinas → Programação e na página da turma.
import { avisar } from "./prof-shell.js";
import { salvarProgramacao, apagarProgramacao } from "./prof-dados.js";
import { confirmarDuasVezes } from "./prof-shell.js";
import { idProgramacao, linkFolha, ajustarNaTurma, chaveMaterial } from "./programacao.js";
import { enviarNotebook, apagarArquivo, linkNotebook, LIMITE_NOTEBOOK } from "./prof-dados.js";
import { TIPOS } from "./editor-aula.js";
import { esc, icone } from "./ui.js";

const boardFolhas = () => import("../../../board/assets/js/lib/folhas-api.js");
/**
 * @param el            onde desenhar
 * @param op.t          turma
 * @param op.lista      aulas da biblioteca da disciplina da turma (em ordem)
 * @param op.programacao lista de programação (todas as turmas; é atualizada aqui)
 * @param op.aoMudar    redesenhar a página
 * Cada aula pode ser ajustada SÓ nesta turma (tirar o Board ou um material, pôr arquivos a mais);
 * a aula padrão, em Minhas disciplinas, não muda.
 */
export function montarProgramacao(el, op) {
  const { t, programacao } = op;
  const progDe = (aulaId) => programacao.find((p) => p.turma === t.id && p.aula === aulaId);
  // a turma tem só as aulas padrão que foram adicionadas a ela (as outras ficam para escolher)
  const lista = op.lista.filter((a) => progDe(a.id));
  const disponiveis = op.lista.filter((a) => !progDe(a.id));
  const nLib = lista.filter((a) => progDe(a.id)?.status === "liberada").length;
  const abertos = op.abertos || (op.abertos = new Set()); // painéis "Ajustar" abertos (sobrevivem ao redesenho)
  el.innerHTML = `
    <div class="barra-lote">
      <p class="tl-principal"><strong>${lista.length} ${lista.length === 1 ? "aula" : "aulas"}</strong> na turma · ${nLib} ${nLib === 1 ? "liberada" : "liberadas"}</p>
      ${lista.length > 1 && nLib < lista.length ? '<button class="btn btn-gelo btn-pequeno" type="button" id="liberar-todas">Liberar todas</button>' : ""}
      <button class="btn btn-principal btn-pequeno" type="button" id="abrir-add"${disponiveis.length ? "" : " disabled title=\"Todas as aulas padrão já estão nesta turma\""}>${icone("novo")}Adicionar aula</button>
    </div>
    <section class="cartao add-aula" id="add-aula" hidden aria-labelledby="t-add">
      <h3 id="t-add">Adicionar aula da disciplina</h3>
      <p class="legenda">Escolha entre as aulas padrão cadastradas em Minhas disciplinas. Depois ajuste o que quiser só nesta turma.</p>
      <form class="aj-campos add-campos" id="f-add" novalidate>
        <select name="aula" aria-label="Aula padrão">${disponiveis.length ? '<option value="" selected disabled>Escolha a aula…</option>' + disponiveis.map((a) => `<option value="${esc(a.id)}">Aula ${esc(a.numero ?? "")} · ${esc(a.titulo)}${a.board ? " · com Board" : ""}</option>`).join("") : '<option value="">Todas as aulas padrão já estão na turma</option>'}</select>
        <label class="check check-simples"><input type="checkbox" name="liberar"><span>Liberar já para a turma</span></label>
        <div class="acoes" style="margin:0;grid-column:1/-1"><button class="btn btn-principal btn-pequeno" type="submit">Adicionar à turma</button><button class="btn btn-gelo btn-pequeno" type="button" id="fechar-add">Cancelar</button></div>
      </form>
      <p class="erro" id="erro-add" role="alert" hidden></p>
    </section>
    ${lista.length ? `<ul class="lista-alunos">${lista.map((a) => {
      const p = progDe(a.id) || {};
      const lib = p.status === "liberada";
      const aj = ajustarNaTurma(a, p);
      const boardOk = aj.board && p.folha && p.folhaMaterial === aj.board.material;
      const nAj = (p.ocultos || []).length + (p.extras || []).length + (p.semBoard ? 1 : 0);
      return `<li class="cartao prog-item${lib ? " liberada" : ""}" data-aula="${esc(a.id)}">
        ${aj.board?.capa ? `<img class="mini-capa" src="${esc(aj.board.capa)}" alt="">` : `<span class="mini-capa mini-capa-vazia" aria-hidden="true"><small>Aula</small>${esc(String(a.numero ?? "").padStart(2, "0"))}</span>`}
        <div class="prog-corpo">
          <p class="ativ-titulo">Aula ${esc(a.numero ?? "")} · ${esc(a.titulo)}</p>
          <p class="legenda">${lib ? "Liberada: a turma vê a aula e todos os materiais" : "Oculta para os alunos"}${aj.materiais.length ? ` · ${aj.materiais.length} ${aj.materiais.length === 1 ? "material" : "materiais"}` : ""}${aj.board ? "" : " · sem Board"}${nAj ? ` · <strong>${nAj} ${nAj === 1 ? "ajuste" : "ajustes"} só nesta turma</strong>` : ""}</p>
          <div class="prog-botoes">
            ${aj.board ? (boardOk
              ? `<a class="btn btn-principal btn-pequeno" href="${esc(linkFolha(p.folha))}" target="_blank" rel="noopener">${icone("play")}Apresentar</a>`
              : `<button class="btn btn-principal btn-pequeno" type="button" data-preparar>${icone("play")}${p.folha ? "Atualizar Board da turma" : "Preparar Board da turma"}</button>`) : ""}
            <a class="btn btn-gelo btn-pequeno" href="aula.html?id=${encodeURIComponent(a.id)}&t=${encodeURIComponent(t.id)}" target="_blank" rel="noopener">${icone("olho")}Ver como aluno</a>
            <button class="btn btn-gelo btn-pequeno" type="button" data-ajustar aria-expanded="${abertos.has(a.id)}">${icone("lapis")}Ajustar nesta turma</button>
            <button class="btn btn-gelo btn-pequeno" type="button" data-tirar-aula>${icone("x")}<span>Tirar da turma</span></button>
            <span class="legenda salvo" aria-live="polite"></span>
          </div>
          ${abertos.has(a.id) ? painelAjuste(a, p) : ""}
        </div>
        <label class="interruptor"><input type="checkbox" data-campo="liberada"${lib ? " checked" : ""}><span>${lib ? "Liberada" : "Liberar"}</span></label>
      </li>`;
    }).join("")}</ul>` : `<section class="cartao"><p class="vazio">${op.lista.length ? "Nenhuma aula nesta turma ainda. Toque em Adicionar aula e escolha entre as aulas padrão da disciplina." : "Esta disciplina ainda não tem aulas padrão. Cadastre em Minhas disciplinas."}</p></section>`}`;

  // ---------- ajustes só desta turma ----------
  function painelAjuste(a, p) {
    const ocultos = new Set(p.ocultos || []);
    const linha = (rotulo, sub, acao, ativo) => `<li class="aj-item${ativo ? "" : " tirado"}"><div><strong>${rotulo}</strong><small>${sub}</small></div>${acao}</li>`;
    return `<div class="painel-ajuste">
      <p class="legenda">Vale só para esta turma. A aula padrão, em Minhas disciplinas, não muda.</p>
      <ul class="aj-lista">
        ${a.board ? linha(`${icone("slides")} Apresentação (Board)`, p.semBoard ? "Tirada desta turma" : `${esc(a.board.paginas)} páginas`,
          `<button class="btn btn-gelo btn-pequeno" type="button" data-aj-board>${p.semBoard ? "Pôr de volta" : "Tirar desta turma"}</button>`, !p.semBoard) : ""}
        ${(a.materiais || []).map((m) => { const k = chaveMaterial(m), fora = ocultos.has(k); return linha(esc(m.titulo || m.tipo), fora ? "Tirado desta turma" : esc(TIPOS.find((x) => x.id === m.tipo)?.rotulo || m.tipo),
          `<button class="btn btn-gelo btn-pequeno" type="button" data-aj-mat="${esc(k)}">${fora ? "Pôr de volta" : "Tirar desta turma"}</button>`, !fora); }).join("")}
        ${(p.extras || []).map((m, k) => linha(`${esc(m.titulo || m.tipo)} <span class="selo">Só nesta turma</span>`, esc(TIPOS.find((x) => x.id === m.tipo)?.rotulo || m.tipo),
          `<button class="btn btn-perigo btn-pequeno" type="button" data-aj-tira-extra="${k}">${icone("lixo")}<span>Excluir</span></button>`, true)).join("")}
      </ul>
      <form class="aj-novo" novalidate>
        <p class="ativ-titulo">Adicionar arquivo ou link só para esta turma</p>
        <div class="aj-campos">
          <select name="tipo" aria-label="Tipo">${TIPOS.filter((x) => x.id !== "board").map((x) => `<option value="${x.id}">${x.rotulo}</option>`).join("")}</select>
          <input name="titulo" maxlength="120" placeholder="Título (ex.: Lista extra)" aria-label="Título">
          <input name="url" maxlength="1000" placeholder="https://…" aria-label="Link" hidden>
          <label class="btn btn-gelo btn-pequeno aj-arquivo">${icone("upload")}<span>Escolher .ipynb</span><input type="file" name="arquivo" accept=".ipynb,application/x-ipynb+json,application/json" class="sr-only"></label>
          <button class="btn btn-principal btn-pequeno" type="submit">${icone("novo")}Adicionar</button>
        </div>
        <p class="erro" role="alert" hidden></p>
      </form>
    </div>`;
  }

  async function gravarProg(aula, mudancas) {
    const atual = progDe(aula.id) || { turma: t.id, aula: aula.id, status: "oculta", prazos: {} };
    const novo = { ...atual, ...mudancas, disciplinaId: t.disciplinaId };
    await salvarProgramacao(novo);
    const i = programacao.findIndex((p) => p.turma === novo.turma && p.aula === novo.aula);
    const comId = { ...novo, id: idProgramacao(novo.turma, novo.aula) };
    if (i >= 0) programacao[i] = comId; else programacao.push(comId);
  }

  // ---------- adicionar / tirar aula da turma ----------
  const caixaAdd = el.querySelector("#add-aula"), fa = el.querySelector("#f-add");
  el.querySelector("#abrir-add")?.addEventListener("click", () => { caixaAdd.hidden = false; fa.aula.focus(); });
  el.querySelector("#fechar-add")?.addEventListener("click", () => { caixaAdd.hidden = true; });
  fa?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const er = el.querySelector("#erro-add"); er.hidden = true;
    const a = disponiveis.find((x) => x.id === fa.aula.value);
    if (!a) { er.textContent = "Escolha a aula."; er.hidden = false; return; }
    fa.querySelector("[type=submit]").disabled = true;
    try {
      await gravarProg(a, { status: fa.liberar.checked ? "liberada" : "oculta" });
      avisar(fa.liberar.checked ? "Aula adicionada e liberada." : "Aula adicionada. Ela fica oculta até você liberar."); op.aoMudar();
    } catch (e) { console.error(e); er.textContent = "Não foi possível adicionar."; er.hidden = false; fa.querySelector("[type=submit]").disabled = false; }
  });

  el.querySelector("#liberar-todas")?.addEventListener("click", async () => {
    try {
      for (const a of lista) if (progDe(a.id)?.status !== "liberada") await gravarProg(a, { status: "liberada" });
      avisar("Todas as aulas liberadas."); op.aoMudar();
    } catch (e) { console.error(e); avisar("Algumas não foram salvas.", "erro"); op.aoMudar(); }
  });

  el.querySelectorAll(".prog-item").forEach((li) => {
    const a = lista.find((x) => x.id === li.dataset.aula), info = li.querySelector(".salvo");
    const salvarAgora = async (mudancas, redesenhar = false) => {
      info.textContent = "Salvando…";
      try { await gravarProg(a, mudancas); info.textContent = "Salvo"; if (redesenhar) op.aoMudar(); }
      catch (e) { console.error(e); info.textContent = "Não foi possível salvar"; }
    };
    li.querySelector("[data-campo=liberada]").addEventListener("change", (e) => salvarAgora({ status: e.target.checked ? "liberada" : "oculta" }, true));
    confirmarDuasVezes(li.querySelector("[data-tirar-aula]"), async () => {
      await apagarProgramacao(t.id, a.id);
      programacao.splice(programacao.findIndex((x) => x.turma === t.id && x.aula === a.id), 1);
      avisar("Aula tirada da turma. A aula padrão continua em Minhas disciplinas."); op.aoMudar();
    }, "Toque de novo para tirar");
    li.querySelector("[data-ajustar]").addEventListener("click", () => { if (abertos.has(a.id)) abertos.delete(a.id); else abertos.add(a.id); op.aoMudar(); });
    const p0 = () => progDe(a.id) || {};
    li.querySelector("[data-aj-board]")?.addEventListener("click", () => salvarAgora({ semBoard: !p0().semBoard }, true));
    li.querySelectorAll("[data-aj-mat]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.ajMat, set = new Set(p0().ocultos || []);
      if (set.has(k)) set.delete(k); else set.add(k);
      salvarAgora({ ocultos: [...set] }, true);
    }));
    li.querySelectorAll("[data-aj-tira-extra]").forEach((b) => b.addEventListener("click", async () => {
      const extras = [...(p0().extras || [])], [fora] = extras.splice(Number(b.dataset.ajTiraExtra), 1);
      await salvarAgora({ extras }, true);
      if (fora?.arquivo) apagarArquivo(fora.arquivo).catch(() => {});
    }));
    const fn = li.querySelector(".aj-novo");
    if (fn) {
      const tipoNb = () => fn.tipo.value === "notebook";
      const pintar = () => { fn.url.hidden = tipoNb(); fn.querySelector(".aj-arquivo").hidden = !tipoNb(); };
      fn.tipo.addEventListener("change", pintar); pintar();
      fn.arquivo.addEventListener("change", () => { const f = fn.arquivo.files?.[0]; fn.querySelector(".aj-arquivo span").textContent = f ? f.name : "Escolher .ipynb"; if (f && !fn.titulo.value) fn.titulo.value = f.name.replace(/\.ipynb$/i, ""); });
      fn.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const er = fn.querySelector(".erro"); er.hidden = true;
        const falha = (m) => { er.textContent = m; er.hidden = false; };
        const novo = { tipo: fn.tipo.value, titulo: fn.titulo.value.trim(), url: fn.url.value.trim() };
        const btn = fn.querySelector("[type=submit]"); btn.disabled = true;
        try {
          if (tipoNb()) {
            const arq = fn.arquivo.files?.[0];
            if (!arq) { btn.disabled = false; return falha("Escolha o arquivo .ipynb."); }
            info.textContent = "Enviando o notebook…";
            const r = await enviarNotebook(arq);
            Object.assign(novo, { arquivo: r.id, nome: r.nome, url: linkNotebook(r.id), titulo: novo.titulo || r.nome.replace(/\.ipynb$/i, "") });
          } else if (!/^https?:\/\//i.test(novo.url)) { btn.disabled = false; return falha("O link precisa começar com https://."); }
          if (!novo.titulo) novo.titulo = TIPOS.find((x) => x.id === novo.tipo)?.rotulo || "Material";
          await salvarAgora({ extras: [...(p0().extras || []), novo] }, true);
          avisar("Adicionado só nesta turma.");
        } catch (e) {
          console.error(e); btn.disabled = false;
          falha(e.code === "nb/tipo" ? "Escolha um arquivo .ipynb." : e.code === "nb/grande" ? `O notebook passa de ${LIMITE_NOTEBOOK / 1048576} MB.` : e.code === "nb/invalido" ? "Esse arquivo não parece um notebook." : "Não foi possível adicionar.");
        }
      });
    }
    li.querySelector("[data-preparar]")?.addEventListener("click", async (ev) => {
      const b = ev.currentTarget; b.disabled = true; info.textContent = "Preparando o Board…";
      try {
        const F = await boardFolhas();
        const nome = [t.instituicao, t.disciplina, t.nome, t.semestre].filter(Boolean).join(" · ");
        const folha = await F.criarFolha({ id: a.board.material, titulo: a.board.titulo || a.titulo, capa: a.board.capa }, `Turma ${nome}`.slice(0, 80), t.id);
        await gravarProg(a, { folha, folhaMaterial: a.board.material });
        avisar("Board da turma pronto. Use Apresentar na aula."); op.aoMudar();
      } catch (e) { console.error(e); info.textContent = "Não foi possível preparar o Board"; b.disabled = false; }
    });
  });
}

// prof-questoes.html: Banco de questões — por disciplina, tema e dificuldade, com gabarito.
import { areaProfessor, avisar, confirmarDuasVezes } from "../lib/prof-shell.js";
import { listarQuestoes, salvarQuestao, apagarQuestao } from "../lib/prof-dados.js";
import { esc, icone } from "../lib/ui.js";

const LETRAS = ["A", "B", "C", "D", "E"];
export const DIFICULDADES = { facil: "Fácil", media: "Média", dificil: "Difícil" };
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

areaProfessor("questoes", async (ctx, main) => {
  const questoes = await listarQuestoes();
  const estado = { editando: null, base: null, disciplina: "", tema: "", dificuldade: "", busca: "" };
  const disciplinas = () => [...new Set([...ctx.turmas.map((t) => t.disciplina), ...questoes.map((q) => q.disciplina)].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const temas = () => [...new Set(questoes.filter((q) => !estado.disciplina || q.disciplina === estado.disciplina).map((q) => q.tema).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const desenhar = () => {
    const termo = norm(estado.busca);
    const vis = questoes.filter((q) => (!estado.disciplina || q.disciplina === estado.disciplina) && (!estado.tema || q.tema === estado.tema)
      && (!estado.dificuldade || q.dificuldade === estado.dificuldade) && (!termo || norm([q.enunciado, q.tema, ...(q.alternativas || [])].join(" ")).includes(termo)));
    main.innerHTML = `
      <div class="saudacao"><div><h1>Banco de questões</h1><p>${questoes.length} ${questoes.length === 1 ? "questão" : "questões"} · use nas listas de exercícios.</p></div>
        <button class="btn btn-principal" type="button" id="btn-nova">${icone("novo")}Nova questão</button></div>
      ${estado.editando ? formulario() : ""}
      <div class="barra-filtros">
        <select id="f-disc" aria-label="Disciplina"><option value="">Todas as disciplinas</option>${disciplinas().map((d) => `<option${d === estado.disciplina ? " selected" : ""}>${esc(d)}</option>`).join("")}</select>
        <select id="f-tema" aria-label="Tema"><option value="">Todos os temas</option>${temas().map((t) => `<option${t === estado.tema ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <select id="f-dif" aria-label="Dificuldade"><option value="">Qualquer dificuldade</option>${Object.entries(DIFICULDADES).map(([k, v]) => `<option value="${k}"${k === estado.dificuldade ? " selected" : ""}>${v}</option>`).join("")}</select>
        <label class="busca"><span class="sr-only">Buscar</span>${icone("busca")}<input type="search" id="f-busca" placeholder="Buscar no enunciado" value="${esc(estado.busca)}"></label>
      </div>
      ${vis.length ? `<ul class="lista-questoes">${vis.map((q) => `
        <li class="cartao questao-item">
          <div class="q-tags"><span class="selo selo-gelo">${esc(q.disciplina || "Sem disciplina")}</span>${q.tema ? `<span class="selo selo-cinza">${esc(q.tema)}</span>` : ""}
            <span class="selo dif-${esc(q.dificuldade)}">${DIFICULDADES[q.dificuldade] || "Média"}</span><span class="legenda">${q.tipo === "multipla" ? "Múltipla escolha" : "Discursiva"}</span></div>
          <p class="q-enunciado">${esc(q.enunciado)}</p>
          <details><summary>Ver ${q.tipo === "multipla" ? "alternativas e " : ""}gabarito</summary>
            ${q.tipo === "multipla" ? `<ol class="alternativas">${(q.alternativas || []).map((a, k) => a ? `<li class="${q.correta === k ? "certa" : ""}"><span class="letra">${LETRAS[k]}</span><span>${esc(a)}</span></li>` : "").join("")}</ol>` : ""}
            ${q.resolucao ? `<div class="feedback"><strong>Resolução</strong>${esc(q.resolucao)}</div>` : ""}
          </details>
          <div class="tl-acoes">
            <button class="btn btn-gelo btn-pequeno" type="button" data-editar="${esc(q.id)}">${icone("lapis")}Editar</button>
            <button class="btn btn-gelo btn-pequeno" type="button" data-duplicar="${esc(q.id)}">${icone("copiar")}Duplicar</button>
            <button class="btn btn-perigo btn-pequeno" type="button" data-apagar="${esc(q.id)}">${icone("lixo")}<span>Apagar</span></button>
          </div>
        </li>`).join("")}</ul>` : `<section class="cartao"><p class="vazio">${questoes.length ? "Nenhuma questão com esses filtros." : "Nenhuma questão ainda. Clique em Nova questão."}</p></section>`}`;
    ligar();
  };

  function formulario() {
    const q = estado.base || {};
    const multipla = (q.tipo || "multipla") === "multipla";
    return `<section class="cartao" id="form-q" aria-labelledby="t-q">
      <h2 id="t-q">${estado.editando === "nova" ? "Nova questão" : "Editar questão"}</h2>
      <form class="formulario" id="f-q" novalidate>
        <div class="campos-3">
          <label class="campo campo-largo"><span>Disciplina</span><input name="disciplina" list="lista-disc" maxlength="120" value="${esc(q.disciplina || estado.disciplina || "")}" required></label>
          <label class="campo"><span>Dificuldade</span><select name="dificuldade">${Object.entries(DIFICULDADES).map(([k, v]) => `<option value="${k}"${k === (q.dificuldade || "media") ? " selected" : ""}>${v}</option>`).join("")}</select></label>
        </div>
        <datalist id="lista-disc">${disciplinas().map((d) => `<option value="${esc(d)}">`).join("")}</datalist>
        <div class="campos-2">
          <label class="campo"><span>Tema</span><input name="tema" list="lista-temas" maxlength="120" value="${esc(q.tema || "")}" placeholder="Oferta e demanda"></label>
          <label class="campo"><span>Tipo</span><select name="tipo"><option value="multipla">Múltipla escolha</option><option value="discursiva"${multipla ? "" : " selected"}>Discursiva</option></select></label>
        </div>
        <datalist id="lista-temas">${[...new Set(questoes.map((x) => x.tema).filter(Boolean))].map((t) => `<option value="${esc(t)}">`).join("")}</datalist>
        <label class="campo"><span>Enunciado</span><textarea name="enunciado" rows="4" required maxlength="10000">${esc(q.enunciado || "")}</textarea></label>
        <fieldset class="campo" id="bloco-alt"${multipla ? "" : " hidden"}><legend>Alternativas (marque a correta)</legend>
          ${LETRAS.map((L, k) => `<div class="alt-linha"><label class="alt-certa"><input type="radio" name="correta" value="${k}"${(q.correta ?? 0) === k ? " checked" : ""}><span class="sr-only">Correta: </span><span class="letra">${L}</span></label>
            <input name="alt${k}" aria-label="Alternativa ${L}" maxlength="2000" value="${esc((q.alternativas || [])[k] || "")}"${k > 3 ? ' placeholder="(opcional)"' : ""}></div>`).join("")}
        </fieldset>
        <label class="campo"><span>Resolução / gabarito comentado <em class="opcional">(o aluno vê quando o gabarito for liberado)</em></span><textarea name="resolucao" rows="3" maxlength="10000">${esc(q.resolucao || "")}</textarea></label>
        <p class="erro" id="erro" role="alert" hidden></p>
        <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit">Salvar questão</button><button class="btn btn-gelo" type="button" id="cancelar">Cancelar</button></div>
      </form>
    </section>`;
  }

  function ligar() {
    main.querySelector("#btn-nova").addEventListener("click", () => { estado.editando = "nova"; estado.base = null; desenhar(); main.querySelector("#form-q").scrollIntoView({ behavior: "smooth" }); });
    main.querySelector("#f-disc").addEventListener("change", (e) => { estado.disciplina = e.target.value; estado.tema = ""; desenhar(); });
    main.querySelector("#f-tema").addEventListener("change", (e) => { estado.tema = e.target.value; desenhar(); });
    main.querySelector("#f-dif").addEventListener("change", (e) => { estado.dificuldade = e.target.value; desenhar(); });
    let t0; const busca = main.querySelector("#f-busca");
    busca.addEventListener("input", () => { clearTimeout(t0); t0 = setTimeout(() => { estado.busca = busca.value; desenhar(); const b = main.querySelector("#f-busca"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250); });
    main.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => { estado.editando = b.dataset.editar; estado.base = questoes.find((q) => q.id === b.dataset.editar); desenhar(); main.querySelector("#form-q").scrollIntoView({ behavior: "smooth" }); }));
    main.querySelectorAll("[data-duplicar]").forEach((b) => b.addEventListener("click", () => { const q = questoes.find((x) => x.id === b.dataset.duplicar); estado.editando = "nova"; estado.base = { ...q, id: undefined, criado_em: undefined }; desenhar(); main.querySelector("#form-q").scrollIntoView({ behavior: "smooth" }); }));
    main.querySelectorAll("[data-apagar]").forEach((b) => confirmarDuasVezes(b, async () => { await apagarQuestao(b.dataset.apagar); questoes.splice(questoes.findIndex((q) => q.id === b.dataset.apagar), 1); avisar("Questão apagada."); desenhar(); }));
    const f = main.querySelector("#f-q"); if (!f) return;
    f.tipo.addEventListener("change", () => { main.querySelector("#bloco-alt").hidden = f.tipo.value !== "multipla"; });
    main.querySelector("#cancelar").addEventListener("click", () => { estado.editando = null; desenhar(); });
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const erro = main.querySelector("#erro"); erro.hidden = true;
      const falha = (m, c) => { erro.textContent = m; erro.hidden = false; c?.focus(); };
      const alternativas = LETRAS.map((_, k) => f[`alt${k}`].value.trim());
      const correta = Number(f.correta.value);
      if (!f.disciplina.value.trim()) return falha("Informe a disciplina.", f.disciplina);
      if (!f.enunciado.value.trim()) return falha("Escreva o enunciado.", f.enunciado);
      if (f.tipo.value === "multipla") {
        if (alternativas.filter(Boolean).length < 2) return falha("Preencha pelo menos duas alternativas.", f.alt0);
        if (!alternativas[correta]) return falha("A alternativa marcada como correta está vazia.");
      }
      const anterior = estado.editando === "nova" ? null : questoes.find((q) => q.id === estado.editando);
      const dados = { disciplina: f.disciplina.value, tema: f.tema.value, dificuldade: f.dificuldade.value, tipo: f.tipo.value, enunciado: f.enunciado.value, alternativas, correta, resolucao: f.resolucao.value };
      try {
        const id = await salvarQuestao(anterior?.id, dados, anterior);
        const nova = { ...dados, id, disciplina: dados.disciplina.trim(), tema: dados.tema.trim(), alternativas: dados.tipo === "multipla" ? alternativas : [], correta: dados.tipo === "multipla" ? correta : null, atualizado_em: new Date().toISOString() };
        if (anterior) Object.assign(anterior, nova); else questoes.unshift(nova);
        estado.editando = null; avisar("Questão salva."); desenhar();
      } catch (e) { console.error(e); falha("Não foi possível salvar. Tente de novo."); }
    });
  }
  desenhar();
});

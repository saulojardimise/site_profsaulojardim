// prof-questoes.html: Banco de questões — por disciplina, tema e dificuldade, com gabarito.
import { areaProfessor, avisar, confirmarDuasVezes } from "../lib/prof-shell.js";
import { listarQuestoes, salvarQuestao, apagarQuestao } from "../lib/prof-dados.js";
import { esc, icone } from "../lib/ui.js";

const LETRAS = ["A", "B", "C", "D", "E"];
export const DIFICULDADES = { facil: "Fácil", media: "Média", dificil: "Difícil" };
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

areaProfessor("questoes", async (ctx, main) => {
  const questoes = await listarQuestoes();
  const estado = { importando: false, editando: null, base: null, disciplina: "", tema: "", dificuldade: "", busca: "" };
  const disciplinas = () => [...new Set([...ctx.turmas.map((t) => t.disciplina), ...questoes.map((q) => q.disciplina)].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const temas = () => [...new Set(questoes.filter((q) => !estado.disciplina || q.disciplina === estado.disciplina).map((q) => q.tema).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const desenhar = () => {
    const termo = norm(estado.busca);
    const vis = questoes.filter((q) => (!estado.disciplina || q.disciplina === estado.disciplina) && (!estado.tema || q.tema === estado.tema)
      && (!estado.dificuldade || q.dificuldade === estado.dificuldade) && (!termo || norm([q.enunciado, q.tema, ...(q.alternativas || [])].join(" ")).includes(termo)));
    main.innerHTML = `
      <div class="saudacao"><div><h1>Banco de questões</h1><p>${questoes.length} ${questoes.length === 1 ? "questão" : "questões"} · use nas listas de exercícios.</p></div>
        <div class="acoes" style="margin:0">
          <button class="btn btn-gelo" type="button" id="btn-importar">${icone("upload")}Importar JSON</button>
          <button class="btn btn-principal" type="button" id="btn-nova">${icone("novo")}Nova questão</button>
        </div></div>
      ${estado.importando ? painelImportar() : ""}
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

  // ---------- importar várias questões de um JSON ----------
  function painelImportar() {
    return `<section class="cartao" id="form-imp" aria-labelledby="t-imp">
      <h2 id="t-imp">Importar questões (JSON)</h2>
      <p class="legenda" style="margin-bottom:12px">Cole o JSON ou escolha um arquivo .json. Aceita uma lista de questões ou <code>{ "questoes": [ … ] }</code>. Antes de salvar, mostro o que vai entrar.</p>
      <form class="formulario" id="f-imp" novalidate>
        <div class="campos-2">
          <label class="campo"><span>Disciplina <em class="opcional">(para questões sem disciplina no JSON)</em></span><input name="disciplina" list="lista-disc-imp" maxlength="120" value="${esc(estado.disciplina || "")}"></label>
          <label class="campo"><span>Tema <em class="opcional">(para questões sem tema)</em></span><input name="tema" maxlength="120"></label>
        </div>
        <datalist id="lista-disc-imp">${disciplinas().map((d) => `<option value="${esc(d)}">`).join("")}</datalist>
        <label class="campo"><span>JSON</span><textarea name="json" rows="8" spellcheck="false" class="mono" placeholder='[ { "enunciado": "…", "alternativas": ["…", "…"], "correta": "B" } ]'></textarea></label>
        <div class="pedir-linha">
          <label class="btn btn-gelo btn-pequeno">${icone("upload")}Escolher arquivo .json<input type="file" id="arq-json" accept=".json,application/json,.txt" class="sr-only"></label>
          <button class="btn btn-gelo btn-pequeno" type="button" id="baixar-modelo">${icone("download")}Baixar modelo</button>
        </div>
        <div id="previa-imp"></div>
        <p class="erro" id="erro-imp" role="alert" hidden></p>
        <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit" id="btn-imp">Conferir questões</button><button class="btn btn-gelo" type="button" id="cancelar-imp">Fechar</button></div>
      </form>
    </section>`;
  }

  function ligarImportar() {
    const f = main.querySelector("#f-imp"), erro = main.querySelector("#erro-imp"), previa = main.querySelector("#previa-imp"), btn = main.querySelector("#btn-imp");
    let prontas = null;
    const resetar = () => { prontas = null; previa.innerHTML = ""; btn.textContent = "Conferir questões"; erro.hidden = true; };
    f.json.addEventListener("input", resetar); f.disciplina.addEventListener("input", resetar); f.tema.addEventListener("input", resetar);
    main.querySelector("#cancelar-imp").addEventListener("click", () => { estado.importando = false; desenhar(); });
    main.querySelector("#arq-json").addEventListener("change", async (ev) => {
      const arq = ev.target.files?.[0]; if (!arq) return;
      f.json.value = await arq.text(); resetar(); conferir();
    });
    main.querySelector("#baixar-modelo").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(MODELO, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "modelo-questoes.json";
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    function conferir() {
      erro.hidden = true;
      let dados;
      try { dados = JSON.parse(f.json.value.trim().replace(/^\uFEFF/, "")); }
      catch (e) { erro.textContent = `O JSON tem um erro de formatação (${String(e.message).slice(0, 120)}).`; erro.hidden = false; return; }
      const lista = Array.isArray(dados) ? dados : Array.isArray(dados?.questoes) ? dados.questoes : null;
      if (!lista?.length) { erro.textContent = "Não encontrei questões. Use uma lista [ … ] ou { \"questoes\": [ … ] }."; erro.hidden = false; return; }
      const itens = lista.map((q, i) => normalizarQuestao(q, i, { disciplina: f.disciplina.value.trim(), tema: f.tema.value.trim() }));
      const ok = itens.filter((x) => !x.erro);
      previa.innerHTML = `<div class="previa"><p class="ativ-titulo">${ok.length} de ${itens.length} questões prontas para importar</p>
        <ul class="tabela-linhas compacta">${itens.map((x) => `<li><div class="tl-principal"><p>${x.n}. ${esc(String(x.q.enunciado || "").slice(0, 140) || "(sem enunciado)")}</p>
          <p class="legenda">${x.erro ? "" : esc([x.q.disciplina, x.q.tema, DIFICULDADES[x.q.dificuldade], x.q.tipo === "multipla" ? `múltipla escolha · resposta ${LETRAS[x.q.correta]}` : "discursiva"].filter(Boolean).join(" · "))}</p></div>
          <span class="selo ${x.erro ? "selo-atraso" : "selo-ok"}">${x.erro ? esc(x.erro) : "ok"}</span></li>`).join("")}</ul></div>`;
      prontas = ok.map((x) => x.q);
      btn.textContent = ok.length ? `Importar ${ok.length} ${ok.length === 1 ? "questão" : "questões"}` : "Conferir questões";
    }
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!prontas?.length) { conferir(); return; }
      btn.disabled = true;
      let feitas = 0, falhas = 0;
      for (const q of prontas) {
        btn.textContent = `Importando ${feitas + falhas + 1} de ${prontas.length}…`;
        try { const id = await salvarQuestao(null, q); questoes.unshift({ ...q, id, atualizado_em: new Date().toISOString() }); feitas++; }
        catch (e) { console.error(e); falhas++; }
      }
      avisar(falhas ? `${feitas} importadas, ${falhas} com erro.` : `${feitas} ${feitas === 1 ? "questão importada" : "questões importadas"}.`, falhas ? "erro" : "ok");
      estado.importando = false; desenhar();
    });
  }

  function ligar() {
    main.querySelector("#btn-importar").addEventListener("click", () => { estado.importando = !estado.importando; estado.editando = null; desenhar(); main.querySelector("#form-imp")?.scrollIntoView({ behavior: "smooth" }); });
    if (estado.importando) ligarImportar();
    main.querySelector("#btn-nova").addEventListener("click", () => { estado.importando = false; estado.editando = "nova"; estado.base = null; desenhar(); main.querySelector("#form-q").scrollIntoView({ behavior: "smooth" }); });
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

// ---------- JSON de questões ----------
const MODELO = {
  questoes: [
    {
      disciplina: "Introdução à Economia", tema: "Oferta e demanda", dificuldade: "facil", tipo: "multipla",
      enunciado: "Se o preço de um bem sobe, tudo o mais constante, a quantidade demandada:",
      alternativas: ["Aumenta", "Diminui", "Não muda", "Dobra"],
      correta: "B",
      resolucao: "Lei da demanda: preço e quantidade demandada andam em sentidos opostos.",
    },
    {
      disciplina: "Introdução à Economia", tema: "Elasticidade", dificuldade: "media", tipo: "discursiva",
      enunciado: "Explique o que é elasticidade-preço da demanda e dê um exemplo.",
      resolucao: "Variação percentual da quantidade demandada dividida pela variação percentual do preço.",
    },
  ],
};
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const pega = (q, ...nomes) => { for (const n of nomes) if (q[n] !== undefined && q[n] !== null && q[n] !== "") return q[n]; return undefined; };

/** Aceita nomes e formatos variados e devolve { n, q, erro }. */
function normalizarQuestao(q, i, padrao) {
  const n = i + 1;
  if (!q || typeof q !== "object") return { n, q: {}, erro: "não é uma questão" };
  const enunciado = String(pega(q, "enunciado", "pergunta", "questao", "texto", "enunciate") ?? "").trim();
  let alts = pega(q, "alternativas", "opcoes", "opções", "options", "itens");
  if (alts && !Array.isArray(alts) && typeof alts === "object") alts = ["A", "B", "C", "D", "E"].map((L) => alts[L] ?? alts[L.toLowerCase()] ?? "").filter((x, k, arr) => x || arr.slice(k).some(Boolean));
  alts = Array.isArray(alts) ? alts.map((a) => String(typeof a === "object" && a ? a.texto ?? a.text ?? "" : a ?? "").replace(/^\s*[A-Ea-e][).:-]\s+/, "").trim()) : [];
  const tipoTxt = semAcento(pega(q, "tipo", "type") ?? "");
  const tipo = tipoTxt.startsWith("disc") || tipoTxt === "aberta" ? "discursiva" : tipoTxt.startsWith("mult") || tipoTxt.startsWith("obj") || alts.filter(Boolean).length >= 2 ? "multipla" : "discursiva";
  const difTxt = semAcento(pega(q, "dificuldade", "nivel", "nível", "difficulty") ?? "media");
  const dificuldade = /^(f|eas|1)/.test(difTxt) ? "facil" : /^(d|har|3)/.test(difTxt) ? "dificil" : "media";
  let correta = null;
  if (tipo === "multipla") {
    const c = pega(q, "correta", "resposta", "gabarito", "answer", "correct");
    if (typeof c === "number") correta = c;
    else if (typeof c === "string" && /^[A-Ea-e]$/.test(c.trim())) correta = "ABCDE".indexOf(c.trim().toUpperCase());
    else if (typeof c === "string" && /^\d$/.test(c.trim())) correta = Number(c.trim());
    else if (typeof c === "string") correta = alts.findIndex((a) => semAcento(a) === semAcento(c));
  }
  const dados = {
    disciplina: String(pega(q, "disciplina", "materia", "matéria") ?? padrao.disciplina ?? "").trim(),
    tema: String(pega(q, "tema", "assunto", "topico", "tópico") ?? padrao.tema ?? "").trim(),
    dificuldade, tipo, enunciado,
    alternativas: tipo === "multipla" ? alts.slice(0, 5) : [],
    correta: tipo === "multipla" ? correta : null,
    resolucao: String(pega(q, "resolucao", "resolução", "explicacao", "explicação", "comentario", "comentário", "justificativa") ?? "").trim(),
  };
  let erro = "";
  if (!enunciado) erro = "sem enunciado";
  else if (!dados.disciplina) erro = "sem disciplina";
  else if (tipo === "multipla" && alts.filter(Boolean).length < 2) erro = "menos de 2 alternativas";
  else if (tipo === "multipla" && alts.length > 5) erro = "mais de 5 alternativas";
  else if (tipo === "multipla" && (correta === null || correta < 0 || correta >= alts.length || !alts[correta])) erro = "resposta certa não reconhecida";
  return { n, q: dados, erro };
}

// prof-listas.html: Listas e atividades — montar com questões do banco, vincular à aula,
// definir prazo e programar a liberação do gabarito.
import { areaProfessor, avisar, confirmarDuasVezes } from "../lib/prof-shell.js";
import { listarListas, listarQuestoes, listarAulas, salvarLista, apagarLista, rotuloTurma } from "../lib/prof-dados.js";
import { esc, icone, dataCurta } from "../lib/ui.js";

const DIF = { facil: "Fácil", media: "Média", dificil: "Difícil" };
const LETRAS = ["A", "B", "C", "D", "E"];
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const p2 = (n) => String(n).padStart(2, "0");
/** Timestamp do Firestore (ou texto) → "AAAA-MM-DDTHH:MM" local, para o campo datetime-local. */
const paraCampo = (v) => {
  const d = v?.toDate ? v.toDate() : v ? new Date(v) : null;
  return d && !isNaN(d) ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}` : "";
};
const legivel = (v) => { const s = paraCampo(v); return s ? `${dataCurta(s.slice(0, 10))}, ${s.slice(11)}` : ""; };

areaProfessor("listas", async (ctx, main) => {
  const [listas, questoes, aulas] = await Promise.all([listarListas(), listarQuestoes(), listarAulas()]);
  const estado = { editando: null, selecionadas: [], filtroTurma: "", fDisc: "", fTema: "", fDif: "", fBusca: "" };

  const desenhar = () => {
    const vis = listas.filter((l) => !estado.filtroTurma || l.turma === estado.filtroTurma);
    main.innerHTML = `
      <div class="saudacao"><div><h1>Listas e atividades</h1><p>Monte listas com o banco de questões, vincule às aulas e programe o gabarito.</p></div>
        <button class="btn btn-principal" type="button" id="btn-nova">${icone("novo")}Nova lista</button></div>
      ${estado.editando ? formulario() : ""}
      <div class="barra-filtros">
        <select id="filtro-turma" aria-label="Turma"><option value="">Todas as turmas</option>${ctx.turmas.map((t) => `<option value="${esc(t.id)}"${t.id === estado.filtroTurma ? " selected" : ""}>${esc(rotuloTurma(t))}</option>`).join("")}</select>
      </div>
      ${vis.length ? `<section class="cartao"><ul class="tabela-linhas">${vis.map((l) => {
        const aula = aulas.find((a) => a.id === l.aula);
        return `<li>
          <span class="ladrilho">${icone("listas")}</span>
          <div class="tl-principal">
            <p class="ativ-titulo">${esc(l.titulo)}</p>
            <p class="legenda">${esc([rotuloTurma(ctx.turmaDe(l.turma)), aula ? `Aula ${aula.numero} · ${aula.titulo}` : "", `${(l.questoes || []).length} ${(l.questoes || []).length === 1 ? "questão" : "questões"}`].filter(Boolean).join(" · "))}</p>
            <p class="legenda">${l.prazo ? `Prazo: ${esc(dataCurta(l.prazo))}` : "Sem prazo"}${l.libera_em ? ` · Gabarito: ${esc(legivel(l.libera_em))}` : " · Gabarito não programado"}</p>
          </div>
          <span class="selo ${l.status === "publicada" ? "selo-ok" : "selo-cinza"}">${l.status === "publicada" ? "Publicada" : "Rascunho"}</span>
          <div class="tl-acoes">
            <button class="btn btn-gelo btn-pequeno" type="button" data-editar="${esc(l.id)}">${icone("lapis")}Editar</button>
            <button class="btn btn-perigo btn-pequeno" type="button" data-apagar="${esc(l.id)}">${icone("lixo")}<span>Apagar</span></button>
          </div>
        </li>`;
      }).join("")}</ul></section>` : `<section class="cartao"><p class="vazio">${listas.length ? "Nenhuma lista nessa turma." : "Nenhuma lista ainda. Clique em Nova lista."}</p></section>`}`;
    ligar();
  };

  function formulario() {
    const l = estado.editando === "nova" ? {} : listas.find((x) => x.id === estado.editando);
    const turma = l.turma || estado.filtroTurma || ctx.turmas[0]?.id || "";
    if (!estado.fDisc) estado.fDisc = ctx.turmaDe(turma)?.disciplina || "";
    return `<section class="cartao" id="form-lista" aria-labelledby="t-l">
      <h2 id="t-l">${l.id ? "Editar lista" : "Nova lista"}</h2>
      <form class="formulario" id="f-l" novalidate>
        <label class="campo"><span>Título</span><input name="titulo" required maxlength="160" value="${esc(l.titulo || "")}" placeholder="Lista 3 — Oferta e demanda"></label>
        <div class="campos-2">
          <label class="campo"><span>Turma</span><select name="turma">${ctx.turmas.map((t) => `<option value="${esc(t.id)}"${t.id === turma ? " selected" : ""}>${esc(rotuloTurma(t))}</option>`).join("")}</select></label>
          <label class="campo"><span>Aula vinculada <em class="opcional">(opcional)</em></span><select name="aula" id="sel-aula">${opcoesAula(turma, l.aula)}</select></label>
        </div>
        <div class="campos-2">
          <label class="campo"><span>Prazo de entrega</span><input name="prazo" type="date" value="${esc(l.prazo || "")}"></label>
          <label class="campo"><span>Liberar o gabarito em</span><input name="libera_em" type="datetime-local" value="${esc(paraCampo(l.libera_em))}"></label>
        </div>
        <label class="campo"><span>Instruções <em class="opcional">(opcional)</em></span><textarea name="instrucoes" rows="2" maxlength="5000">${esc(l.instrucoes || "")}</textarea></label>
        <fieldset class="campo"><legend>Questões da lista (${estado.selecionadas.length})</legend><div id="selecionadas"></div></fieldset>
        <details class="picker" open><summary>Adicionar questões do banco</summary><div id="picker"></div></details>
        <fieldset class="campo"><legend>Situação</legend><div class="radios">
          <label class="check check-simples"><input type="radio" name="status" value="rascunho"${l.status === "publicada" ? "" : " checked"}><span>Rascunho (só você vê)</span></label>
          <label class="check check-simples"><input type="radio" name="status" value="publicada"${l.status === "publicada" ? " checked" : ""}><span>Publicada (aparece em Atividades para a turma)</span></label>
        </div></fieldset>
        <p class="erro" id="erro" role="alert" hidden></p>
        <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit">Salvar lista</button><button class="btn btn-gelo" type="button" id="cancelar">Cancelar</button></div>
      </form>
    </section>`;
  }

  const opcoesAula = (turma, atual) => `<option value="">Nenhuma</option>${aulas.filter((a) => a.turma === turma).map((a) => `<option value="${esc(a.id)}"${a.id === atual ? " selected" : ""}>Aula ${esc(a.numero)} · ${esc(a.titulo)}</option>`).join("")}`;

  function desenharSelecionadas() {
    const el = main.querySelector("#selecionadas"); if (!el) return;
    el.closest("fieldset").querySelector("legend").textContent = `Questões da lista (${estado.selecionadas.length})`;
    el.innerHTML = estado.selecionadas.length ? `<ol class="sel-questoes">${estado.selecionadas.map((id, i) => {
      const q = questoes.find((x) => x.id === id);
      return `<li><span class="q-num">${i + 1}</span><span class="sel-txt">${esc(q ? q.enunciado.slice(0, 160) : "Questão apagada do banco")}</span>
        <button class="btn-icone-claro" type="button" data-sobe="${i}" aria-label="Subir"${i === 0 ? " disabled" : ""}>↑</button>
        <button class="btn-icone-claro" type="button" data-tira="${i}" aria-label="Tirar da lista">${icone("x")}</button></li>`;
    }).join("")}</ol>` : '<p class="legenda">Nenhuma questão. Adicione do banco abaixo.</p>';
    el.querySelectorAll("[data-tira]").forEach((b) => b.addEventListener("click", () => { estado.selecionadas.splice(Number(b.dataset.tira), 1); desenharSelecionadas(); desenharPicker(); }));
    el.querySelectorAll("[data-sobe]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.sobe); [estado.selecionadas[i - 1], estado.selecionadas[i]] = [estado.selecionadas[i], estado.selecionadas[i - 1]]; desenharSelecionadas(); }));
  }

  function desenharPicker() {
    const el = main.querySelector("#picker"); if (!el) return;
    const discs = [...new Set([...questoes.map((q) => q.disciplina), estado.fDisc].filter(Boolean))];
    const temas = [...new Set(questoes.filter((q) => !estado.fDisc || q.disciplina === estado.fDisc).map((q) => q.tema).filter(Boolean))];
    const termo = norm(estado.fBusca);
    const vis = questoes.filter((q) => !estado.selecionadas.includes(q.id) && (!estado.fDisc || q.disciplina === estado.fDisc) && (!estado.fTema || q.tema === estado.fTema) && (!estado.fDif || q.dificuldade === estado.fDif) && (!termo || norm(q.enunciado).includes(termo)));
    el.innerHTML = `
      <div class="barra-filtros">
        <select data-f="fDisc" aria-label="Disciplina"><option value="">Todas as disciplinas</option>${discs.map((d) => `<option${d === estado.fDisc ? " selected" : ""}>${esc(d)}</option>`).join("")}</select>
        <select data-f="fTema" aria-label="Tema"><option value="">Todos os temas</option>${temas.map((t) => `<option${t === estado.fTema ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <select data-f="fDif" aria-label="Dificuldade"><option value="">Qualquer dificuldade</option>${Object.entries(DIF).map(([k, v]) => `<option value="${k}"${k === estado.fDif ? " selected" : ""}>${v}</option>`).join("")}</select>
      </div>
      ${vis.length ? `<ul class="picker-lista">${vis.slice(0, 50).map((q) => `<li>
        <div class="tl-principal"><p>${esc(q.enunciado.slice(0, 220))}</p><p class="legenda">${esc([q.tema, DIF[q.dificuldade], q.tipo === "multipla" ? "múltipla escolha" : "discursiva"].filter(Boolean).join(" · "))}</p></div>
        <button class="btn btn-gelo btn-pequeno" type="button" data-add="${esc(q.id)}">${icone("novo")}Adicionar</button></li>`).join("")}</ul>`
        : `<p class="legenda">${questoes.length ? "Nenhuma questão com esses filtros." : 'O banco está vazio. Crie questões em <a href="prof-questoes.html">Banco de questões</a>.'}</p>`}`;
    el.querySelectorAll("[data-f]").forEach((s) => s.addEventListener("change", () => { estado[s.dataset.f] = s.value; if (s.dataset.f === "fDisc") estado.fTema = ""; desenharPicker(); }));
    el.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => { estado.selecionadas.push(b.dataset.add); desenharSelecionadas(); desenharPicker(); }));
  }

  function ligar() {
    main.querySelector("#btn-nova").addEventListener("click", () => { estado.editando = "nova"; estado.selecionadas = []; estado.fDisc = ""; desenhar(); main.querySelector("#form-lista").scrollIntoView({ behavior: "smooth" }); });
    main.querySelector("#filtro-turma").addEventListener("change", (e) => { estado.filtroTurma = e.target.value; desenhar(); });
    main.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => {
      const l = listas.find((x) => x.id === b.dataset.editar);
      estado.editando = l.id; estado.selecionadas = [...(l.ids || (l.questoes || []).map((q) => q.id))]; estado.fDisc = "";
      desenhar(); main.querySelector("#form-lista").scrollIntoView({ behavior: "smooth" });
    }));
    main.querySelectorAll("[data-apagar]").forEach((b) => confirmarDuasVezes(b, async () => { await apagarLista(b.dataset.apagar); listas.splice(listas.findIndex((x) => x.id === b.dataset.apagar), 1); avisar("Lista apagada."); desenhar(); }));
    const f = main.querySelector("#f-l"); if (!f) return;
    desenharSelecionadas(); desenharPicker();
    f.turma.addEventListener("change", () => { main.querySelector("#sel-aula").innerHTML = opcoesAula(f.turma.value, ""); estado.fDisc = ctx.turmaDe(f.turma.value)?.disciplina || ""; desenharPicker(); });
    main.querySelector("#cancelar").addEventListener("click", () => { estado.editando = null; desenhar(); });
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const erro = main.querySelector("#erro"); erro.hidden = true;
      const falha = (m, c) => { erro.textContent = m; erro.hidden = false; c?.focus(); };
      if (!f.titulo.value.trim()) return falha("Dê um título à lista.", f.titulo);
      if (!f.turma.value) return falha("Escolha a turma.", f.turma);
      if (!estado.selecionadas.length) return falha("Adicione pelo menos uma questão.");
      if (f.status.value === "publicada" && !f.prazo.value) return falha("Para publicar, defina o prazo de entrega.", f.prazo);
      const anterior = estado.editando === "nova" ? null : listas.find((x) => x.id === estado.editando);
      const dados = { titulo: f.titulo.value, turma: f.turma.value, aula: f.aula.value, prazo: f.prazo.value, libera_em: f.libera_em.value, instrucoes: f.instrucoes.value, status: f.status.value, questoes: estado.selecionadas };
      try {
        const id = await salvarLista(anterior?.id, dados, questoes, anterior);
        const salva = { ...dados, id, ids: [...estado.selecionadas], questoes: estado.selecionadas.map((qid) => questoes.find((q) => q.id === qid)).filter(Boolean), libera_em: dados.libera_em || null, atualizado_em: new Date().toISOString() };
        if (anterior) Object.assign(anterior, salva); else listas.unshift(salva);
        estado.editando = null; avisar("Lista salva."); desenhar();
      } catch (e) { console.error(e); falha("Não foi possível salvar. Tente de novo."); }
    });
  }
  desenhar();
});

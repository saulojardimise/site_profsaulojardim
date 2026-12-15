// Lista de aulas de UMA turma (programação): liberar/ocultar, data, horário, prazos,
// Board da turma e o cronograma automático (datas pelos dias da semana da turma).
// Usada em Aulas e materiais → Programação e na página da turma.
import { avisar } from "./prof-shell.js";
import { salvarProgramacao, salvarTurma } from "./prof-dados.js";
import { idProgramacao, linkFolha } from "./programacao.js";
import { esc, icone, dataCurta, hojeISO } from "./ui.js";

const boardFolhas = () => import("../../../board/assets/js/lib/folhas-api.js");
const DIAS = [["1", "Seg"], ["2", "Ter"], ["3", "Qua"], ["4", "Qui"], ["5", "Sex"], ["6", "Sáb"]];

/** Datas das próximas aulas a partir de `inicio`, nos dias da semana escolhidos (0=dom … 6=sáb). */
export function datasCronograma(inicio, dias, n) {
  const out = [], d = new Date(`${inicio}T12:00:00`), set = new Set(dias.map(Number));
  if (!set.size) return out;
  for (let guarda = 0; out.length < n && guarda < 800; guarda++) {
    if (set.has(d.getDay())) out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/**
 * @param el            onde desenhar
 * @param op.t          turma
 * @param op.lista      aulas da biblioteca da disciplina da turma (em ordem)
 * @param op.programacao lista de programação (todas as turmas; é atualizada aqui)
 * @param op.aoMudar    redesenhar a página
 * @param op.aoEditar   (aula) → abrir a edição da aula (opcional)
 */
export function montarProgramacao(el, op) {
  const { t, lista, programacao } = op;
  const progDe = (aulaId) => programacao.find((p) => p.turma === t.id && p.aula === aulaId);
  const nLib = lista.filter((a) => progDe(a.id)?.status === "liberada").length;
  const ag = t.agenda || {};
  el.innerHTML = `
    <div class="barra-lote">
      <p class="tl-principal"><strong>${nLib} de ${lista.length}</strong> ${lista.length === 1 ? "aula liberada" : "aulas liberadas"}</p>
      ${lista.length ? `<button class="btn btn-gelo btn-pequeno" type="button" id="abrir-crono">${icone("calendario")}Cronograma automático</button>
        <button class="btn btn-gelo btn-pequeno" type="button" id="liberar-todas">Liberar todas</button>` : ""}
    </div>
    <section class="cartao" id="crono" hidden aria-labelledby="t-crono">
      <h3 id="t-crono">Cronograma automático</h3>
      <p class="legenda" style="margin-bottom:12px">Informe os dias da semana e o horário da turma: as datas das aulas são preenchidas em sequência, na ordem dos números. Depois você ajusta qualquer uma.</p>
      <form class="formulario" id="f-crono" novalidate>
        <div class="campos-3">
          <label class="campo"><span>Primeira aula em</span><input type="date" name="inicio" value="${esc(ag.inicio || hojeISO())}"></label>
          <label class="campo"><span>Horário</span><input name="hora" maxlength="40" placeholder="19h às 21h" value="${esc(ag.hora || "")}"></label>
        </div>
        <fieldset class="campo"><legend>Dias de aula</legend><div class="opcoes-inst">${DIAS.map(([v, n]) => `<label class="check check-simples"><input type="checkbox" name="dia" value="${v}"${(ag.dias || []).includes(v) ? " checked" : ""}><span>${n}</span></label>`).join("")}</div></fieldset>
        <label class="check check-simples"><input type="checkbox" name="substituir"><span>Substituir também as datas já preenchidas</span></label>
        <div id="previa-crono"></div>
        <p class="erro" id="erro-crono" role="alert" hidden></p>
        <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit">Preencher datas</button><button class="btn btn-gelo" type="button" id="fechar-crono">Fechar</button></div>
      </form>
    </section>
    ${lista.length ? `<ul class="lista-alunos">${lista.map((a) => {
      const p = progDe(a.id) || {};
      const lib = p.status === "liberada";
      const boardOk = a.board && p.folha && p.folhaMaterial === a.board.material;
      return `<li class="cartao prog-item${lib ? " liberada" : ""}" data-aula="${esc(a.id)}">
        <div class="aluno-cab">
          ${a.board?.capa ? `<img class="mini-capa" src="${esc(a.board.capa)}" alt="">` : `<span class="mini-capa mini-capa-vazia" aria-hidden="true"><small>Aula</small>${esc(String(a.numero ?? "").padStart(2, "0"))}</span>`}
          <div class="tl-principal"><p class="ativ-titulo">Aula ${esc(a.numero ?? "")} · ${esc(a.titulo)}</p>
            <p class="legenda">${lib ? `Liberada${p.data ? ` · ${esc(dataCurta(p.data))}` : ""}` : `Oculta para os alunos${p.data ? ` · ${esc(dataCurta(p.data))}` : ""}`}${(a.materiais || []).length ? ` · ${a.materiais.length} ${a.materiais.length === 1 ? "material" : "materiais"}` : ""}</p></div>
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
            : '<span class="legenda">Sem Board</span>'}
          <a class="btn btn-gelo btn-pequeno" href="aula.html?id=${encodeURIComponent(a.id)}&t=${encodeURIComponent(t.id)}" target="_blank" rel="noopener">${icone("olho")}Ver como aluno</a>
          ${op.aoEditar ? `<button class="btn btn-gelo btn-pequeno" type="button" data-editar-aula>${icone("lapis")}Editar aula</button>` : ""}
          <span class="legenda salvo" aria-live="polite"></span>
        </div>
      </li>`;
    }).join("")}</ul>` : '<section class="cartao"><p class="vazio">Esta disciplina ainda não tem aulas.</p></section>'}`;

  async function gravarProg(aula, mudancas) {
    const atual = progDe(aula.id) || { turma: t.id, aula: aula.id, status: "oculta", prazos: {} };
    const novo = { ...atual, ...mudancas, disciplinaId: t.disciplinaId };
    await salvarProgramacao(novo);
    const i = programacao.findIndex((p) => p.turma === novo.turma && p.aula === novo.aula);
    const comId = { ...novo, id: idProgramacao(novo.turma, novo.aula) };
    if (i >= 0) programacao[i] = comId; else programacao.push(comId);
  }

  // ---------- cronograma ----------
  const crono = el.querySelector("#crono"), fc = el.querySelector("#f-crono");
  el.querySelector("#abrir-crono")?.addEventListener("click", () => { crono.hidden = !crono.hidden; if (!crono.hidden) { previa(); crono.scrollIntoView({ behavior: "smooth", block: "nearest" }); } });
  el.querySelector("#fechar-crono")?.addEventListener("click", () => { crono.hidden = true; });
  const plano = () => {
    const dias = [...fc.querySelectorAll("[name=dia]:checked")].map((c) => c.value);
    const alvo = fc.substituir.checked ? lista : lista.filter((a) => !progDe(a.id)?.data);
    const datas = fc.inicio.value ? datasCronograma(fc.inicio.value, dias, alvo.length) : [];
    return { dias, alvo, datas };
  };
  function previa() {
    const { dias, alvo, datas } = plano();
    fc.querySelector("#previa-crono").innerHTML = !dias.length ? "" : !alvo.length
      ? '<p class="legenda">Todas as aulas já têm data. Marque "Substituir" para refazer.</p>'
      : `<p class="legenda"><strong>${alvo.length} ${alvo.length === 1 ? "aula" : "aulas"}</strong>: ${alvo.slice(0, 4).map((a, i) => `Aula ${esc(a.numero ?? "")} em ${esc(dataCurta(datas[i]))}`).join(" · ")}${alvo.length > 4 ? ` … até ${esc(dataCurta(datas[datas.length - 1]))}` : ""}</p>`;
  }
  fc?.addEventListener("input", previa);
  fc?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const err = fc.querySelector("#erro-crono"); err.hidden = true;
    const { dias, alvo, datas } = plano();
    if (!fc.inicio.value) { err.textContent = "Informe a data da primeira aula."; err.hidden = false; return; }
    if (!dias.length) { err.textContent = "Marque pelo menos um dia da semana."; err.hidden = false; return; }
    if (!alvo.length) { err.textContent = "Nenhuma aula para preencher."; err.hidden = false; return; }
    const btn = fc.querySelector("[type=submit]"); btn.disabled = true;
    try {
      const hora = fc.hora.value.trim();
      for (let i = 0; i < alvo.length; i++) {
        const p = progDe(alvo[i].id);
        await gravarProg(alvo[i], { data: datas[i], hora: p?.hora && !fc.substituir.checked ? p.hora : hora });
      }
      t.agenda = { inicio: fc.inicio.value, dias, hora };
      await salvarTurma(t.id, t).catch((e) => console.error(e)); // lembra os dias e o horário da turma
      avisar(`Datas preenchidas em ${alvo.length} ${alvo.length === 1 ? "aula" : "aulas"}.`);
      op.aoMudar();
    } catch (e) { console.error(e); err.textContent = "Algumas datas não foram salvas. Tente de novo."; err.hidden = false; btn.disabled = false; }
  });

  el.querySelector("#liberar-todas")?.addEventListener("click", async () => {
    try {
      for (const a of lista) if (progDe(a.id)?.status !== "liberada") await gravarProg(a, { status: "liberada" });
      avisar("Todas as aulas liberadas."); op.aoMudar();
    } catch (e) { console.error(e); avisar("Algumas não foram salvas.", "erro"); op.aoMudar(); }
  });

  el.querySelectorAll(".prog-item").forEach((li) => {
    const a = lista.find((x) => x.id === li.dataset.aula), info = li.querySelector(".salvo");
    let espera;
    const salvarAgora = async (mudancas, redesenhar = false) => {
      info.textContent = "Salvando…";
      try { await gravarProg(a, mudancas); info.textContent = "Salvo"; if (redesenhar) op.aoMudar(); }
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
    li.querySelector("[data-editar-aula]")?.addEventListener("click", () => op.aoEditar(a));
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

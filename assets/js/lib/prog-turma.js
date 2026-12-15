// Lista de aulas de UMA turma (programação): liberar/ocultar (liberar = aula e todos os materiais)
// e o Board da turma.
// Usada em Aulas e materiais → Programação e na página da turma.
import { avisar } from "./prof-shell.js";
import { salvarProgramacao } from "./prof-dados.js";
import { idProgramacao, linkFolha } from "./programacao.js";
import { esc, icone } from "./ui.js";

const boardFolhas = () => import("../../../board/assets/js/lib/folhas-api.js");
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
  el.innerHTML = `
    <div class="barra-lote">
      <p class="tl-principal"><strong>${nLib} de ${lista.length}</strong> ${lista.length === 1 ? "aula liberada" : "aulas liberadas"}</p>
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
            <p class="legenda">${lib ? "Liberada: a turma vê a aula e todos os materiais" : "Oculta para os alunos"}${(a.materiais || []).length ? ` · ${a.materiais.length} ${a.materiais.length === 1 ? "material" : "materiais"}` : ""}</p></div>
          <label class="interruptor"><input type="checkbox" data-campo="liberada"${lib ? " checked" : ""}><span>${lib ? "Liberada" : "Liberar"}</span></label>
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

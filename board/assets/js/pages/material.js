import { usuario, sair, toast, friendlyError, registerSW, setTitle, esc, icon, copiar, pronto, param } from "../lib/core.js";
import { carregarMaterial, atualizarMaterial, salvarCampos, excluirMaterial } from "../lib/materiais-api.js";
import { ligarApresentacao } from "../lib/apresentacao.js";
import { montarLousa, CORES, CORES_MARCA, ligarTamanho } from "../lib/lousa.js";
import { criarFolha, folhasDoMaterial, excluirFolhasDoMaterial } from "../lib/folhas-api.js";
import { abrirPartilha, linkDaFolha } from "../lib/partilha.js";

setTitle("Board");
registerSW();

const $ = (id) => document.getElementById(id);
const id = param("id");
let mat = null;
let lousa = null;
let ferramenta = "digitar";
const dataBr = (s) => (s ? new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");

function info() {
  const campos = mat.paginasDados.reduce((s, x) => s + x.campos.length, 0);
  $("mat-info").textContent = `${mat.paginasDados.length} página(s) · ${campos} campo(s) de resposta`;
  return campos;
}

function pintarCores() {
  const marca = ferramenta === "marca";
  const lista = marca ? CORES_MARCA : CORES;
  $("cores").hidden = !(ferramenta === "caneta" || marca);
  $("pen-hint").hidden = !((ferramenta === "caneta" || marca) && matchMedia("(pointer: coarse)").matches);
  $("cores").innerHTML = Object.entries(lista).map(([nome, c], i) =>
    `<button type="button" class="cor" data-cor="${c}" title="${nome}" aria-label="${nome}" style="--c:${c}" aria-pressed="${i === 0}"></button>`).join("");
  if (marca) lousa.setCorMarca(Object.values(lista)[0]); else lousa.setCor(Object.values(lista)[0]);
}

function pedirLink(atual = {}) {
  const d = $("dlg-link");
  $("lk-url").value = atual.url || "";
  $("lk-t").value = atual.t || "";
  $("lk-alert").className = "alert";
  return new Promise((resolve) => {
    let feito = false;
    const fim = (v) => { if (feito) return; feito = true; d.close(); resolve(v); };
    d.querySelectorAll("[data-lk-close]").forEach((b) => { b.onclick = () => fim(null); });
    d.onclose = () => fim(null);
    $("f-link").onsubmit = (e) => {
      e.preventDefault();
      let url = $("lk-url").value.trim();
      if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
      try { if (!url) throw 0; new URL(url); } catch { $("lk-alert").className = "alert err show"; $("lk-alert").textContent = "Cole um endereço válido (ex.: https://youtu.be/…)."; return; }
      fim({ url, t: $("lk-t").value.trim() });
    };
    d.showModal();
    setTimeout(() => $("lk-url").focus(), 50);
  });
}

const u = await usuario().catch(() => null);
if (!u || u.anonimo) location.replace("../prof-aulas.html");
else {
  pronto();
  $("sair").addEventListener("click", sair);
  try { mat = await carregarMaterial(id); }
  catch (err) { $("titulo").value = "Board não encontrado"; $("bar").hidden = true; $("sec-folhas").hidden = true; toast(friendlyError(err)); }
  if (mat && mat.dono && mat.dono !== u.id) { mat = null; $("titulo").value = "Este Board é de outro professor"; $("bar").hidden = true; $("sec-folhas").hidden = true; $("paginas").innerHTML = ""; }
}

if (mat) {
  setTitle(mat.titulo);
  $("titulo").value = mat.titulo;
  const crescer = () => { const t = $("titulo"); t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; };
  crescer(); $("titulo").addEventListener("input", crescer); addEventListener("resize", crescer);
  $("nivel").value = mat.nivel || "";
  info();

  lousa = montarLousa($("paginas"), mat.paginasDados, {
    aoMudarCampos: async (n, campos, links) => {
      try { await salvarCampos(mat.id, n, campos, info(), links); toast("Salvo."); }
      catch (err) { toast(friendlyError(err)); }
    },
    pedirLink: (atual) => pedirLink(atual),
  });
  pintarCores();
  ligarApresentacao(lousa);

  // modo: testar ou ajustar campos e links
  document.querySelectorAll("button[data-modo]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("button[data-modo]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    const ajustar = b.dataset.modo === "ajustar";
    $("tools").hidden = ajustar;
    $("ajuste-hint").hidden = !ajustar;
    lousa.setModo(b.dataset.modo);
  }));
  document.querySelectorAll("[data-ajtipo]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-ajtipo]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    lousa.setAjusteTipo(b.dataset.ajtipo);
    $("aj-dica-campo").hidden = b.dataset.ajtipo !== "campo";
    $("aj-dica-link").hidden = b.dataset.ajtipo !== "link";
  }));
  $("tools").addEventListener("click", (e) => {
    const t = e.target.closest("[data-tool]");
    if (t) {
      ferramenta = t.dataset.tool;
      $("tools").querySelectorAll("[data-tool]").forEach((x) => x.setAttribute("aria-pressed", String(x === t)));
      lousa.setFerramenta(ferramenta);
      pintarCores();
      return;
    }
    const c = e.target.closest("[data-cor]");
    if (c) {
      $("cores").querySelectorAll("[data-cor]").forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
      ferramenta === "marca" ? lousa.setCorMarca(c.dataset.cor) : lousa.setCor(c.dataset.cor);
    }
  });
  ligarTamanho(lousa, { menor: $("menor"), maior: $("maior"), sel: $("tam-val") });
  $("undo").addEventListener("click", () => { if (!lousa.desfazer()) toast("Nada para desfazer."); });
  $("limpar").addEventListener("click", () => {
    const n = lousa.paginaVisivel();
    if (confirm(`Limpar tudo o que foi feito na página ${n}?`)) lousa.limparPagina(n);
  });
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.target.closest("input, [contenteditable]")) { e.preventDefault(); lousa.desfazer(); }
  });

  // título e nível
  const salvarMeta = async () => {
    const titulo = $("titulo").value.trim() || mat.titulo;
    $("titulo").value = titulo;
    if (titulo === mat.titulo && ($("nivel").value || null) === (mat.nivel || null)) return;
    try { await atualizarMaterial(mat.id, { titulo, nivel: $("nivel").value || null }); mat.titulo = titulo; mat.nivel = $("nivel").value || null; setTitle(titulo); toast("Salvo."); }
    catch (err) { toast(friendlyError(err)); }
  };
  $("titulo").addEventListener("change", salvarMeta);
  $("titulo").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
  $("nivel").addEventListener("change", salvarMeta);

  // ---------- Boards das turmas ----------
  // As turmas e a biblioteca vêm do site: a cópia criada aqui já fica ligada à programação da turma.
  const site = await import("../../../../assets/js/lib/prof-dados.js");
  const [turmas, biblioteca, programacao] = await Promise.all([
    site.listarTurmas().catch(() => []), site.listarBiblioteca().catch(() => []), site.listarProgramacao().catch(() => []),
  ]);
  const aulaDoBoard = biblioteca.find((a) => a.board?.material === mat.id);
  const rotulo = (t) => [t.instituicao, t.disciplina, t.nome, t.semestre].filter(Boolean).join(" · ");
  // só as turmas da disciplina desta aula (a turma antiga sem disciplina ligada entra pelo nome)
  const norm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const daDisciplina = (t) => aulaDoBoard && (t.disciplinaId ? t.disciplinaId === aulaDoBoard.disciplinaId : norm(t.disciplina) === norm(aulaDoBoard.disciplina));
  const desenharTurmas = () => {
    const lista = turmas.filter((t) => t.ativa !== false && daDisciplina(t));
    const temBoard = (t) => folhas.some((f) => f.aluno_nome === `Turma ${rotulo(t)}`.slice(0, 80));
    const opc = (t) => `<option value="${esc(t.id)}">${esc(rotulo(t))}${temBoard(t) ? " (já tem Board)" : ""}</option>`;
    $("nova-turma").innerHTML = !aulaDoBoard ? '<option value="">Este Board não está numa aula da biblioteca</option>'
      : !lista.length ? `<option value="">Nenhuma turma ativa de ${esc(aulaDoBoard.disciplina || "esta disciplina")}: crie em Turmas e alunos</option>`
      : '<option value="" selected disabled>Escolha a turma…</option>' + lista.map(opc).join("");
    $("nova-turma").value = "";
    $("nova-btn").disabled = !lista.length;
  };
  let folhas = [];
  const status = (f) => (f.concluida ? `<span class="done-pill">${icon("check")}Concluída</span>`
    : f.reabrir || f.preparada ? `<span class="done-pill prep">Preparado</span>` : `<span class="done-pill warn">Em andamento</span>`);
  async function carregarFolhas() {
    try { folhas = await folhasDoMaterial(mat.id); } catch (err) { folhas = []; toast(friendlyError(err)); }
    $("folhas").innerHTML = folhas.length ? folhas.map((f) => `
      <div class="folha-row">
        <span class="nome"><b>${esc(f.aluno_nome || "Sem nome")}</b><small>Criado em ${dataBr(f.criado_em)}${f.sessoes.length ? ` · ${f.sessoes.length} aula(s)` : ""}</small></span>
        ${status(f)}
        <span class="acoes">
          <a class="btn btn-primary mini" href="f.html?id=${encodeURIComponent(f.id)}">Abrir</a>
          <button class="btn btn-soft mini" type="button" data-link="${esc(f.id)}">${icon("copy")}Link</button>
          <button class="btn btn-soft mini" type="button" data-partilha="${esc(f.id)}">Incorporar</button>
        </span>
      </div>`).join("") : `<p class="hint">Nenhum ainda. Escolha a turma e toque em “Criar Board da turma”.</p>`;
    desenharTurmas();
  }
  await carregarFolhas();
  $("folhas").addEventListener("click", (e) => {
    const l = e.target.closest("[data-link]");
    if (l) return copiar(linkDaFolha(l.dataset.link), "Link copiado. Mande para a turma.");
    const p = e.target.closest("[data-partilha]");
    if (p) abrirPartilha(folhas.find((f) => f.id === p.dataset.partilha));
  });
  $("f-nova").addEventListener("submit", async (e) => {
    e.preventDefault();
    const t = turmas.find((x) => x.id === $("nova-turma").value);
    if (!t) { toast("Escolha a turma antes de criar o Board."); $("nova-turma").focus(); return; }
    $("nova-btn").disabled = true;
    try {
      const novo = await criarFolha(mat, `Turma ${rotulo(t)}`.slice(0, 80));
      if (aulaDoBoard) { // liga à programação da turma (botão Apresentar em Aulas e materiais)
        const atual = programacao.find((p) => p.turma === t.id && p.aula === aulaDoBoard.id) || { turma: t.id, aula: aulaDoBoard.id, status: "oculta", prazos: {} };
        await site.salvarProgramacao({ ...atual, disciplinaId: t.disciplinaId || aulaDoBoard.disciplinaId, folha: novo, folhaMaterial: mat.id }).catch((e) => console.error(e));
      }
      await carregarFolhas();
      abrirPartilha(folhas.find((f) => f.id === novo) || { id: novo, titulo: mat.titulo });
    } catch (err) { toast(friendlyError(err)); }
    finally { $("nova-btn").disabled = false; }
  });

  $("btn-del").addEventListener("click", async () => {
    const extra = folhas.length ? ` Os ${folhas.length} Board(s) dos alunos feitos com ele também serão apagados.` : "";
    if (!confirm(`Excluir o Board “${mat.titulo}”?${extra} Isso não pode ser desfeito.`)) return;
    try { if (folhas.length) await excluirFolhasDoMaterial(mat.id); await excluirMaterial(mat.id); toast("Board excluído."); setTimeout(() => location.replace("../prof-aulas.html"), 600); }
    catch (err) { toast(friendlyError(err)); }
  });
}

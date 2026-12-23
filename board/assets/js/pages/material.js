import { usuario, sair, toast, friendlyError, registerSW, setTitle, esc, icon, copiar, pronto, param } from "../lib/core.js";
import { carregarMaterial, atualizarMaterial, salvarCampos, excluirMaterial, adicionarPaginaBranca, excluirPaginaBranca } from "../lib/materiais-api.js";
import { ligarApresentacao } from "../lib/apresentacao.js";
import { montarLousa, CORES, CORES_MARCA, ligarTamanho, ligarFormas, ligarCores, ytInfo } from "../lib/lousa.js";
import { ligarVideosBoard } from "../lib/video-board.js";
import { criarFolha, folhasDoMaterial, excluirFolhasDoMaterial, excluirFolha, ajustarLiberadas } from "../lib/folhas-api.js";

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
  const inicial = marca ? CORES_MARCA.amarelo : CORES.azul;
  $("cores").hidden = !(ferramenta === "caneta" || ferramenta === "forma" || marca);
  $("pen-hint").hidden = !((ferramenta === "caneta" || marca) && matchMedia("(pointer: coarse)").matches);
  $("cores").innerHTML = Object.entries(lista).map(([nome, c]) =>
    `<button type="button" class="cor" data-cor="${c}" title="${nome}" aria-label="${nome}" style="--c:${c}" aria-pressed="${c === inicial}"></button>`).join("");
  if (marca) lousa.setCorMarca(inicial); else lousa.setCor(inicial);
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
  let folhas = [];
  let contarNaAula = async () => {};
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

  ligarCores(document.querySelector(".cores-wrap"));
  ligarFormas(lousa, document.querySelector(".formas-wrap"));
  ligarVideosBoard($("paginas"), { prof: true }); // aqui, fora da aula: só para testar

  // ---------- páginas em branco / página de vídeo ----------
  const dlgPg = $("dlg-pg");
  let pgVideo = false;
  // posição que a página nova vai ocupar (1 = primeira), ou null se o número não existe no Board
  const novaPos = () => {
    const total = mat.paginasDados.length, onde = $("pg-onde").value, num = Number($("pg-qual").value);
    if (onde === "fim") return total + 1;
    return Number.isInteger(num) && num >= 1 && num <= total ? num + (onde === "depois" ? 1 : 0) : null;
  };
  const pintarLugar = () => {
    const total = mat.paginasDados.length, pos = novaPos();
    $("pg-qual-campo").hidden = $("pg-onde").value === "fim";
    $("pg-resumo").textContent = pos ? `A página nova será a ${pos} de ${total + 1}.` : `Digite um número de 1 a ${total}.`;
    if (pos) $("pg-alert").className = "alert";
  };
  $("pg-onde").addEventListener("change", pintarLugar);
  $("pg-qual").addEventListener("input", pintarLugar);
  $("pg-qual").addEventListener("focus", () => $("pg-qual").select());
  const abrirPg = (video) => {
    pgVideo = video;
    $("pg-titulo").textContent = video ? "Página de vídeo" : "Página em branco";
    $("pg-video-campo").hidden = !video;
    $("pg-video").value = "";
    $("pg-alert").className = "alert";
    $("pg-onde").value = "depois";
    $("pg-qual").max = mat.paginasDados.length;
    $("pg-qual").value = lousa.posDe(lousa.paginaVisivel()) || 1; // começa na página que está na tela
    pintarLugar();
    dlgPg.showModal();
    if (video) setTimeout(() => $("pg-video").focus(), 50);
  };
  $("btn-pg-branca").addEventListener("click", () => abrirPg(false));
  $("btn-pg-video").addEventListener("click", () => abrirPg(true));
  dlgPg.querySelectorAll("[data-close]").forEach((x) => x.addEventListener("click", () => dlgPg.close()));
  $("f-pg").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = $("pg-video").value.trim();
    if (pgVideo && !ytInfo(url)) { $("pg-alert").className = "alert err show"; $("pg-alert").textContent = "Cole o link de um vídeo do YouTube (ex.: https://youtu.be/…)."; return; }
    const pos = novaPos();
    if (!pos) { $("pg-alert").className = "alert err show"; $("pg-alert").textContent = `Esta página não existe. Digite um número de 1 a ${mat.paginasDados.length}.`; $("pg-qual").focus(); return; }
    $("pg-ok").disabled = true;
    try {
      const pg = await adicionarPaginaBranca(mat, { pos, video: pgVideo ? url : null });
      await contarNaAula(mat.paginasDados.length + 1);
      try { sessionStorage.setItem("board_ir_pagina", String(pg.n)); } catch {}
      toast(pgVideo ? "Página de vídeo acrescentada." : "Página em branco acrescentada.");
      setTimeout(() => location.reload(), 500);
    } catch (err) { toast(friendlyError(err)); $("pg-ok").disabled = false; }
  });
  // páginas em branco podem sair (as do arquivo importado, não)
  document.querySelectorAll(".lousa-pg.is-branca").forEach((sec) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pg-excluir"; b.textContent = "Excluir página";
    b.addEventListener("click", async () => {
      if (!confirm(`Excluir a página ${sec.dataset.pos}? Ela sai também das cópias das turmas.`)) return;
      const n = Number(sec.dataset.n), ant = mat.paginasDados[Number(sec.dataset.pos) - 2] || mat.paginasDados[1];
      try { await excluirPaginaBranca(mat, n); await ajustarLiberadas(folhas, n, ant?.n ?? null); await contarNaAula(mat.paginasDados.length - 1); toast("Página excluída."); setTimeout(() => location.reload(), 500); }
      catch (err) { toast(friendlyError(err)); }
    });
    sec.append(b);
  });
  // voltou do "acrescentar": vai direto para a página nova
  try {
    const ir = Number(sessionStorage.getItem("board_ir_pagina"));
    sessionStorage.removeItem("board_ir_pagina");
    if (ir) setTimeout(() => document.querySelector(`.lousa-pg[data-n="${ir}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
  } catch {}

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
    if (confirm(`Limpar tudo o que foi feito na página ${lousa.posDe(n)}?`)) lousa.limparPagina(n);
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
  // as aulas que usam este Board mostram quantas páginas ele tem
  contarNaAula = async (paginas) => {
    for (const a of biblioteca.filter((x) => x.board?.material === mat.id)) await site.salvarAulaBiblioteca(a.id, { ...a, board: { ...a.board, paginas } }, a).catch((err) => console.error(err));
  };
  const rotulo = (t) => [t.instituicao, t.disciplina, t.nome, t.semestre].filter(Boolean).join(" · ");
  const norm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  // disciplina da turma (a turma antiga sem disciplina ligada entra pelo nome)
  const discDaTurma = (t) => t.disciplinaId || biblioteca.find((a) => norm(a.disciplina) === norm(t.disciplina))?.disciplinaId || "";
  // turmas: as da disciplina deste Board (ou todas, se o Board ainda não está numa aula da biblioteca)
  const turmasOk = () => turmas.filter((t) => t.ativa !== false && (!aulaDoBoard || discDaTurma(t) === aulaDoBoard.disciplinaId));
  const aulasDa = (t) => biblioteca.filter((a) => a.disciplinaId === discDaTurma(t)).sort((x, y) => (x.numero ?? 0) - (y.numero ?? 0));
  const progDe = (turma, aula) => programacao.find((p) => p.turma === turma && p.aula === aula);
  const desenharTurmas = () => {
    const lista = turmasOk();
    $("nova-turma").innerHTML = !lista.length ? `<option value="">Nenhuma turma ativa${aulaDoBoard ? ` de ${esc(aulaDoBoard.disciplina || "esta disciplina")}` : ""}: crie em Turmas</option>`
      : '<option value="" selected disabled>Escolha a turma…</option>' + lista.map((t) => `<option value="${esc(t.id)}">${esc(rotulo(t))}</option>`).join("");
    $("nova-turma").value = "";
    desenharAulas();
  };
  const desenharAulas = () => {
    const t = turmas.find((x) => x.id === $("nova-turma").value);
    const sel = $("nova-aula");
    if (!t) { sel.innerHTML = '<option value="">Escolha antes a turma</option>'; sel.disabled = true; $("nova-btn").disabled = true; return; }
    const lista = aulasDa(t);
    sel.innerHTML = !lista.length ? '<option value="">Esta disciplina ainda não tem aulas na biblioteca</option>'
      : '<option value="" selected disabled>Em qual aula?</option>' + lista.map((a) => `<option value="${esc(a.id)}">Aula ${esc(a.numero ?? "")} · ${esc(a.titulo)}${progDe(t.id, a.id)?.folha ? " (já tem Board)" : ""}</option>`).join("");
    sel.value = ""; sel.disabled = !lista.length; $("nova-btn").disabled = !lista.length;
  };
  $("nova-turma").addEventListener("change", desenharAulas);

  const status = (f) => (f.concluida ? `<span class="done-pill">${icon("check")}Concluída</span>`
    : f.reabrir || f.preparada ? `<span class="done-pill prep">Preparado</span>` : `<span class="done-pill warn">Em andamento</span>`);
  // onde cada cópia está: turma e aula (pela programação)
  const ondeEsta = (f) => {
    const p = programacao.find((x) => x.folha === f.id);
    const a = p && biblioteca.find((x) => x.id === p.aula);
    return a ? `Aula ${a.numero ?? ""} · ${a.titulo}` : "Ainda não está em nenhuma aula";
  };
  // cópia feita para turma de outra disciplina (ou do jeito antigo, sem turma)
  const problema = (f) => {
    const t = turmas.find((x) => x.id === (f.turma || programacao.find((p) => p.folha === f.id)?.turma));
    if (!f.turma) return "Feita antes da escolha de turma: só você abre. Exclua e crie de novo.";
    if (aulaDoBoard && t && discDaTurma(t) !== aulaDoBoard.disciplinaId) return "Esta turma é de outra disciplina. Exclua se foi engano.";
    return "";
  };
  async function carregarFolhas() {
    try { folhas = await folhasDoMaterial(mat.id); } catch (err) { folhas = []; toast(friendlyError(err)); }
    $("folhas").innerHTML = folhas.length ? folhas.map((f) => `
      <div class="folha-row">
        <span class="nome"><b>${esc(f.aluno_nome || "Sem nome")}</b><small>${esc(ondeEsta(f))} · criado em ${dataBr(f.criado_em)}${f.sessoes.length ? ` · ${f.sessoes.length} aula(s)` : ""}</small>${problema(f) ? `<small class="folha-alerta">⚠ ${esc(problema(f))}</small>` : ""}</span>
        ${status(f)}
        <span class="acoes">
          <a class="btn btn-primary mini" href="f.html?id=${encodeURIComponent(f.id)}">Abrir</a>
          <button class="btn btn-soft mini perigo" type="button" data-excluir="${esc(f.id)}">Excluir</button>
        </span>
      </div>`).join("") : `<p class="hint">Nenhum ainda. Escolha a turma e a aula e toque em “Criar Board da turma”.</p>`;
    desenharTurmas();
  }
  await carregarFolhas();
  $("folhas").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-excluir]"); if (!b) return;
    const f = folhas.find((x) => x.id === b.dataset.excluir);
    if (!confirm(`Excluir o Board de ${f?.aluno_nome || "turma"}? O que foi escrito nele será apagado.`)) return;
    b.disabled = true;
    try {
      await excluirFolha(f.id);
      // tira o Board da aula da turma, para não ficar um link quebrado
      for (const p of programacao.filter((x) => x.folha === f.id)) { p.folha = ""; p.folhaMaterial = ""; await site.salvarProgramacao(p).catch((err) => console.error(err)); }
      toast("Board excluído.");
      await carregarFolhas();
    } catch (err) { toast(friendlyError(err)); b.disabled = false; }
  });
  $("f-nova").addEventListener("submit", async (e) => {
    e.preventDefault();
    const t = turmas.find((x) => x.id === $("nova-turma").value);
    if (!t) { toast("Escolha a turma."); $("nova-turma").focus(); return; }
    const aula = biblioteca.find((x) => x.id === $("nova-aula").value);
    if (!aula) { toast("Escolha em qual aula o Board vai ficar."); $("nova-aula").focus(); return; }
    const ant = progDe(t.id, aula.id);
    if (ant?.folha && !confirm(`A Aula ${aula.numero ?? ""} desta turma já tem um Board. Trocar por esta nova cópia? (a cópia antiga continua na lista)`)) return;
    $("nova-btn").disabled = true;
    try {
      const novo = await criarFolha(mat, `Turma ${rotulo(t)}`.slice(0, 80), t.id);
      const prog = { ...(ant || { turma: t.id, aula: aula.id, status: "oculta", prazos: {} }), disciplinaId: discDaTurma(t) || aula.disciplinaId, folha: novo, folhaMaterial: mat.id };
      await site.salvarProgramacao(prog);
      const i = programacao.indexOf(ant); if (i >= 0) programacao[i] = prog; else programacao.push(prog);
      await carregarFolhas();
      toast(`Board criado para a turma, na Aula ${aula.numero ?? ""} · ${aula.titulo}. Para liberar, use a Programação da turma.`);
    } catch (err) { toast(friendlyError(err)); }
    finally { $("nova-btn").disabled = false; }
  });

  $("btn-del").addEventListener("click", async () => {
    const extra = folhas.length ? ` Os ${folhas.length} Board(s) das turmas feitos com ele também serão apagados.` : "";
    if (!confirm(`Excluir o Board “${mat.titulo}”?${extra} Isso não pode ser desfeito.`)) return;
    try { if (folhas.length) await excluirFolhasDoMaterial(mat.id); await excluirMaterial(mat.id); toast("Board excluído."); setTimeout(() => location.replace("../prof-aulas.html"), 600); }
    catch (err) { toast(friendlyError(err)); }
  });
}

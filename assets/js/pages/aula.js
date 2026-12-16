// aula.html?id=… : uma aula com seus materiais; o Board aparece incorporado.
import { fb, modoDemo } from "../lib/firebase.js";
import { BOARD_URL } from "../config.js";
import { mesclar, idProgramacao } from "../lib/programacao.js";
import { esc, urlSegura, dataCurta, chipMaterial, registrarSW } from "../lib/ui.js";

registrarSW();
const el = document.getElementById("aula");
const id = new URLSearchParams(location.search).get("id");

carregar().catch((e) => {
  console.error(e);
  el.innerHTML = vazio("Não foi possível abrir esta aula agora. Tente de novo em instantes.");
});

async function carregar() {
  if (!id || modoDemo) { el.innerHTML = vazio("Aula não encontrada."); return; }
  const { db, fs } = await fb();
  const turma = new URLSearchParams(location.search).get("t") || "";
  // turma encerrada: a aula como ficou registrada no fim do semestre
  let hist = null;
  if (turma) { try { const h = await fs.getDoc(fs.doc(db, "historico", turma)); hist = h.exists() ? h.data() : null; } catch { hist = null; } }
  const fixa = hist?.aulas.find((x) => x.id === id);
  if (fixa) return mostrar(mesclar({ ...fixa, disciplinaId: hist.disciplina.id, disciplina: hist.disciplina.nome }, { turma, aula: id, status: fixa.liberada ? "liberada" : "oculta", folha: fixa.folha, folhaMaterial: fixa.folhaMaterial }));
  let doc;
  try { doc = await fs.getDoc(fs.doc(db, "aulas", id)); }
  catch (e) { if (e?.code === "permission-denied") { el.innerHTML = vazio("Esta aula ainda não foi liberada."); return; } throw e; }
  if (!doc.exists()) { el.innerHTML = vazio("Aula não encontrada."); return; }
  const base = { id: doc.id, ...doc.data() };
  // programação da turma (o Board da turma); sem turma, mostra a aula da biblioteca
  let prog = null;
  if (turma) {
    try { const p = await fs.getDoc(fs.doc(db, "programacao", idProgramacao(turma, id))); prog = p.exists() ? p.data() : null; }
    catch { prog = null; }
  }
  return mostrar(base.disciplinaId ? mesclar(base, prog) : base);
}

function mostrar(a) {
  document.title = `Aula ${a.numero ?? ""} · ${a.titulo} · Prof. Saulo Jardim`;

  const boards = (a.materiais || []).filter((m) => m?.tipo === "board" && ehBoard(m.url));
  const info = [a.disciplina, dataCurta(a.data), a.hora].filter(Boolean).join(" · ");
  el.innerHTML = `
    <p class="voltar"><a href="aulas.html">← Todas as aulas</a></p>
    <p class="rotulo">Aula ${esc(a.numero ?? "")}</p>
    <h1 class="aula-titulo">${esc(a.titulo)}</h1>
    ${info ? `<p class="legenda aula-info">${esc(info)}</p>` : ""}
    ${a.descricao ? `<p class="aula-desc">${esc(a.descricao)}</p>` : ""}
    ${a.materiais?.length ? `<div class="chips">${a.materiais.map(chipMaterial).join("")}</div>` : ""}
    ${boards.map((m, i) => `
      <section class="board-bloco" aria-label="${esc(m.titulo || "Slides")}">
        <div class="board-topo">
          <h2>${esc(m.titulo || "Slides")}</h2>
          <span class="selo selo-gelo" id="estado-${i}" hidden></span>
          <a class="btn btn-principal btn-pequeno" href="${esc(urlSegura(m.url))}" target="_blank" rel="noopener">Abrir em tela cheia</a>
        </div>
        <iframe class="board-frame" id="board-${i}" src="${esc(comEmbed(m.url))}" title="${esc(m.titulo || "Board")}"
          allow="fullscreen; clipboard-write" loading="lazy"></iframe>
      </section>`).join("")}`;

  // avisos do Board (postMessage): altura e estado da aula
  const ESTADOS = { aguardando: "Aguardando o professor", iniciado: "Aula em andamento", concluido: "Aula concluída", reaberto: "Aula reaberta" };
  window.addEventListener("message", (ev) => {
    if (ev.origin !== location.origin && !String(ev.origin).startsWith(new URL(BOARD_URL).origin)) return;
    const d = ev.data;
    if (!d || d.origem !== "board") return;
    const i = [...el.querySelectorAll(".board-frame")].findIndex((f) => f.contentWindow === ev.source);
    if (i < 0) return;
    if (d.evento === "altura" && Number(d.altura) > 200) el.querySelector(`#board-${i}`).style.height = `${Math.min(Number(d.altura), 4000)}px`;
    if (ESTADOS[d.evento]) { const s = el.querySelector(`#estado-${i}`); s.textContent = ESTADOS[d.evento]; s.hidden = false; }
  });
}

const BOARD_LOCAL = new URL("board/f.html", location.href).href;
function ehBoard(u) {
  try { const x = new URL(u, location.href); return (x.href.startsWith(BOARD_LOCAL) || x.href.startsWith(BOARD_URL)) && x.searchParams.get("id"); } catch { return false; }
}
function comEmbed(u) { const x = new URL(u, location.href); x.searchParams.set("embed", "1"); return x.href; }
const vazio = (t) => `<p class="voltar"><a href="aulas.html">← Todas as aulas</a></p><section class="cartao"><p class="vazio">${esc(t)}</p></section>`;

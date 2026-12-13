// Página inicial: aula de hoje (ou a próxima), avisos, "Economia hoje" e grade de aulas.
import { modoDemo } from "../lib/firebase.js";
import { aulasPublicas, avisosPublicos, aulaEmDestaque } from "../lib/dados.js";
import { indicadores } from "../lib/bcb.js";
import { esc, dataCurta, capaHTML, chipMaterial, cardAulaHTML, hojeISO, registrarSW } from "../lib/ui.js";

const $ = (id) => document.getElementById(id);
let todas = [];

if (modoDemo) $("aviso-demo").hidden = false;
registrarSW();

// ---------- aulas ----------
aulasPublicas()
  .then((aulas) => { todas = aulas; mostrarDestaque(aulas); mostrarGrade(); })
  .catch((e) => {
    console.error("aulas:", e);
    $("destaque-corpo").innerHTML = '<p class="vazio">Não foi possível carregar as aulas agora. Tente de novo em instantes.</p>';
    $("grade").innerHTML = '<p class="sem-resultado">Não foi possível carregar as aulas agora.</p>';
  });

function mostrarDestaque(aulas) {
  const d = aulaEmDestaque(aulas);
  const btn = $("btn-aula-hoje");
  if (!d) {
    $("destaque-rotulo").textContent = "AULAS";
    $("destaque-corpo").innerHTML = '<p class="vazio">Ainda não há aulas publicadas. Volte em breve.</p>';
    btn.hidden = true;
    return;
  }
  const { aula, tipo } = d;
  const rotulos = { hoje: "AULA DE HOJE", proxima: "PRÓXIMA AULA", ultima: "ÚLTIMA AULA" };
  const botoes = { hoje: "Abrir aula de hoje", proxima: "Ver próxima aula", ultima: "Abrir última aula" };
  $("destaque-rotulo").textContent = rotulos[tipo];
  $("destaque-data").textContent = [dataCurta(aula.data), aula.hora].filter(Boolean).join(" · ");
  const link = `aula.html?id=${encodeURIComponent(aula.id)}`;
  $("destaque-corpo").innerHTML = `
    <a href="${link}" aria-label="Abrir ${esc(aula.titulo)}">${capaHTML(aula, { disciplina: true })}</a>
    <p class="aula-hoje-nome"><a href="${link}">Aula ${esc(aula.numero ?? "")} · ${esc(aula.titulo)}</a></p>
    ${aula.materiais?.length ? `<div class="chips">${aula.materiais.map(chipMaterial).join("")}</div>` : ""}`;
  $("btn-aula-hoje-txt").textContent = botoes[tipo];
  btn.href = link;
}

function mostrarGrade(filtro = "") {
  const grade = $("grade");
  const hoje = hojeISO();
  const termo = normaliza(filtro);
  const lista = termo
    ? todas.filter((a) => normaliza([a.numero, a.titulo, a.descricao, a.disciplina, ...(a.materiais || []).map((m) => m.titulo)].join(" ")).includes(termo))
    : todas;

  let html = lista.map((a) => cardAulaHTML(a, a.data === hoje)).join("");
  if (!termo) {
    const prox = (todas.reduce((m, a) => Math.max(m, Number(a.numero) || 0), 0)) + 1;
    html += `<div class="card-em-breve"><strong>Aula ${prox}</strong><span>Publicada em breve</span></div>`;
  } else if (!lista.length) {
    html = `<p class="sem-resultado">Nenhuma aula encontrada para “${esc(filtro)}”.</p>`;
  }
  grade.innerHTML = html;
}

const normaliza = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
let espera;
$("busca").addEventListener("input", (e) => { clearTimeout(espera); espera = setTimeout(() => mostrarGrade(e.target.value), 120); });

// ---------- avisos ----------
avisosPublicos(3)
  .then((avisos) => {
    $("lista-avisos").innerHTML = avisos.length
      ? avisos.map((a) => `<li><span class="ponto" aria-hidden="true"></span><div><p class="texto">${esc(a.texto)}</p>${a.data ? `<p class="data">${esc(dataCurta(a.data))}</p>` : ""}</div></li>`).join("")
      : '<li><p class="vazio">Nenhum aviso no momento.</p></li>';
  })
  .catch((e) => {
    console.error("avisos:", e);
    $("lista-avisos").innerHTML = '<li><p class="vazio">Não foi possível carregar os avisos agora.</p></li>';
  });

// ---------- Economia hoje (some se a API falhar) ----------
indicadores()
  .then((itens) => {
    if (!itens.length) return;
    $("indicadores").innerHTML = itens.map((i) => `
      <div class="indicador">
        <p class="nome">${esc(i.nome)}</p>
        <p class="valor">${esc(i.texto)}</p>
        <p class="quando">${esc(i.quando)}</p>
      </div>`).join("");
    $("economia").hidden = false;
  })
  .catch(() => { /* cartão continua escondido */ });

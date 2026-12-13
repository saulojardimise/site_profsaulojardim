// aulas.html: todas as aulas publicadas, com busca.
import { aulasPublicas } from "../lib/dados.js";
import { esc, cardAulaHTML, hojeISO, registrarSW } from "../lib/ui.js";

registrarSW();
const grade = document.getElementById("grade");
let todas = [];

aulasPublicas()
  .then((a) => { todas = a; mostrar(); })
  .catch((e) => { console.error(e); grade.innerHTML = '<p class="sem-resultado">Não foi possível carregar as aulas agora.</p>'; });

const normaliza = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
function mostrar(filtro = "") {
  const t = normaliza(filtro), hoje = hojeISO();
  const lista = t ? todas.filter((a) => normaliza([a.numero, a.titulo, a.descricao, a.disciplina, ...(a.materiais || []).map((m) => m.titulo)].join(" ")).includes(t)) : todas;
  grade.innerHTML = lista.length
    ? lista.map((a) => cardAulaHTML(a, a.data === hoje)).join("")
    : `<p class="sem-resultado">${t ? `Nenhuma aula encontrada para “${esc(filtro)}”.` : "Ainda não há aulas publicadas. Volte em breve."}</p>`;
}
let espera;
document.getElementById("busca").addEventListener("input", (e) => { clearTimeout(espera); espera = setTimeout(() => mostrar(e.target.value), 120); });

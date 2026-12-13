// Ajudantes de interface: datas, ícones, cartões de aula, service worker.

/** Escapa texto para colocar com segurança dentro do HTML. */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Só deixa passar links http(s) ou relativos (nada de javascript:). */
export const urlSegura = (u) => (/^(https?:\/\/|\/|\.\/|#|[\w-]+\.html)/i.test(String(u || "").trim()) ? String(u).trim() : "#");

// ---------- datas (sempre no fuso do aparelho) ----------
const p2 = (n) => String(n).padStart(2, "0");
export const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const deISO = (iso) => { const [a, m, d] = String(iso).split("-").map(Number); return new Date(a, m - 1, d); };
export const somaDias = (iso, n) => { const d = deISO(iso); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** "2026-03-18" → "Qua, 18 de mar" */
export function dataCurta(iso) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(iso || ""))) return "";
  const d = deISO(iso.slice(0, 10));
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

// ---------- ícones (traço fino, estilo Tabler) ----------
const PATHS = {
  slides: '<path d="M3 4h18M4 4v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4M12 16v4M9 20h6"/><path d="M8 12l3-3 2 2 3-3"/>',
  colab: '<path d="M7 8l-4 4 4 4M17 8l4 4-4 4M14 4l-4 16"/>',
  link: '<path d="M9 15l6-6"/><path d="M11 6l.46-.54a5 5 0 0 1 7.07 7.07L18 13M13 18l-.4.53a5.07 5.07 0 0 1-7.12 0 4.97 4.97 0 0 1 0-7.07L6 11"/>',
  pdf: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="M9 13h6M9 17h4"/>',
  video: '<circle cx="12" cy="12" r="9"/><path d="M10 9l5 3-5 3z"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
};
export const icone = (nome, cls = "icone") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[nome] || ""}</svg>`;

// ---------- materiais ----------
const ROTULO = { board: "Slides", colab: "Colab", link: "Link", pdf: "PDF", video: "Vídeo" };
const ICONE = { board: "slides", colab: "colab", link: "link", pdf: "pdf", video: "video" };
export const rotuloMaterial = (m) => (m?.titulo || ROTULO[m?.tipo] || "Material").trim();
export const resumoMateriais = (lista = []) => lista.map(rotuloMaterial).join(" · ");

/** Chip de material: abre em nova aba (o Board abre em tela cheia). */
export const chipMaterial = (m) =>
  `<a class="chip" href="${esc(urlSegura(m.url))}" target="_blank" rel="noopener">${icone(ICONE[m.tipo] || "link")}${esc(rotuloMaterial(m))}</a>`;

/** Capa 16:9: imagem (se houver) ou bloco marinho/cobalto com o título. */
export function capaHTML(aula, { hoje = false, disciplina = false } = {}) {
  const img = aula.capa && /^data:image\/(jpeg|png|webp);base64,/.test(aula.capa) ? aula.capa : "";
  const cls = ["capa", aula.cor === "cobalto" ? "cobalto" : "", img ? "com-imagem" : ""].filter(Boolean).join(" ");
  return `<div class="${cls}">
    ${img ? `<img src="${img}" alt="">` : ""}
    ${hoje ? '<span class="selo selo-hoje">HOJE</span>' : ""}
    ${disciplina && aula.disciplina ? `<span class="disciplina">${esc(aula.disciplina)}</span>` : ""}
    <span class="titulo">${esc(aula.titulo)}</span>
  </div>`;
}

/** Cartão da grade de aulas. */
export function cardAulaHTML(aula, hoje = false) {
  return `<a class="card-aula${hoje ? " hoje" : ""}" href="aula.html?id=${encodeURIComponent(aula.id)}">
    ${capaHTML(aula, { hoje })}
    <div class="corpo">
      <p class="rotulo">Aula ${esc(aula.numero ?? "")}</p>
      <p class="nome">${esc(aula.titulo)}</p>
      ${aula.materiais?.length ? `<p class="materiais">${esc(resumoMateriais(aula.materiais))}</p>` : ""}
    </div>
  </a>`;
}

// ---------- PWA ----------
export function registrarSW() {
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

// ---------- área do aluno ----------
/** Selo de prazo: "Faltam N dias", "Vence hoje", "Atrasada" ou "Entregue". */
export function seloPrazo(at) {
  if (at.entregue) return '<span class="selo selo-ok">Entregue</span>';
  if (at.dias < 0) return '<span class="selo selo-atraso">Atrasada</span>';
  if (at.dias === 0) return '<span class="selo selo-aviso">Vence hoje</span>';
  if (at.dias === 1) return '<span class="selo selo-aviso">Falta 1 dia</span>';
  return `<span class="selo selo-aviso">Faltam ${at.dias} dias</span>`;
}
/** 8.5 → "8,5" */
export const formatarNota = (v) => (Number.isFinite(Number(v)) ? Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : "–");
/** Primeiro material do tipo pedido. */
export const material = (aula, tipo) => (aula?.materiais || []).find((m) => m?.tipo === tipo);

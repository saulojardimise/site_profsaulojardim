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
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "2026-03-18" → "18 de março" */
export function dataLonga(iso) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(iso || ""))) return "";
  const d = deISO(String(iso).slice(0, 10));
  return `${d.getDate()} de ${MESES_LONGOS[d.getMonth()]}`;
}
/** "Hoje", "Ontem" ou "Qua, 18 de mar" */
export function dataRelativa(iso) {
  const dia = String(iso || "").slice(0, 10), h = hojeISO();
  if (dia === h) return "Hoje";
  if (dia === somaDias(h, -1)) return "Ontem";
  if (dia === somaDias(h, 1)) return "Amanhã";
  return dataCurta(dia);
}
/** "Ana Beatriz Souza" → "AS" */
export function iniciais(nome) {
  const p = String(nome || "").trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return ((p[0][0] || "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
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
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  aulas: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
  atividades: '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 14l2 2 4-4"/>',
  anotacoes: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5"/><path d="M8 8h6M8 12h4"/><path d="M18.4 12.6a1.9 1.9 0 0 1 2.7 2.7L16 20.4 13 21l.6-3z"/>',
  notas: '<path d="M4 20h16"/><rect x="5" y="12" width="3" height="6" rx=".5"/><rect x="10.5" y="8" width="3" height="10" rx=".5"/><rect x="16" y="4" width="3" height="14" rx=".5"/>',
  avisos: '<path d="M18 8a3 3 0 0 1 0 6"/><path d="M10 8v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-5"/><path d="M12 8l4.6-3.8A.9.9 0 0 1 18 5v12a.9.9 0 0 1-1.4.8L12 14H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h8"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  sair: '<path d="M14 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M9 12h12l-3-3M18 15l3-3"/>',
  sino: '<path d="M10 5a2 2 0 1 1 4 0 7 7 0 0 1 4 6v3a4 4 0 0 0 2 3H4a4 4 0 0 0 2-3v-3a7 7 0 0 1 4-6"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/>',
  mais: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  horarios: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M9 4v17M15 4v17M6 13h0M12 15h0"/>',
  calendario: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  voltar: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  turmas: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M21 21v-2a4 4 0 0 0-3-3.9"/>',
  questoes: '<path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  listas: '<path d="M3.5 5.5L5 7l2.5-2.5M3.5 11.5L5 13l2.5-2.5M3.5 17.5L5 19l2.5-2.5M11 6h9M11 12h9M11 18h9"/>',
  entregas: '<path d="M4 4h16v12H15l-3 3-3-3H4z"/><path d="M9 10l2 2 4-4"/>',
  config: '<path d="M10.3 4.3c.4-1.8 3-1.8 3.4 0a1.7 1.7 0 0 0 2.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 0 0 1 2.5c1.8.4 1.8 3 0 3.4a1.7 1.7 0 0 0-1 2.6c.9 1.5-.9 3.3-2.4 2.4a1.7 1.7 0 0 0-2.6 1c-.4 1.8-3 1.8-3.4 0a1.7 1.7 0 0 0-2.6-1c-1.5.9-3.3-.9-2.4-2.4a1.7 1.7 0 0 0-1-2.6c-1.8-.4-1.8-3 0-3.4a1.7 1.7 0 0 0 1-2.6C4.4 5.9 6.2 4 7.8 4.9a1.7 1.7 0 0 0 2.5-1z"/><circle cx="12" cy="12" r="3"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  novo: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5 5-5M12 4v12"/>',
  upload: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 9l5-5 5 5M12 4v12"/>',
  olho: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  bloquear: '<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>',
  lixo: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  lapis: '<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3"/><path d="M13.5 6.5l3 3"/>',
};
export const icone = (nome, cls = "icone") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[nome] || ""}</svg>`;

// ---------- materiais ----------
const ROTULO = { board: "Slides", colab: "Colab", notebook: "Notebook do Colab", link: "Link", pdf: "PDF", video: "Vídeo" };
const ICONE = { board: "slides", colab: "colab", notebook: "colab", link: "link", pdf: "pdf", video: "video" };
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

/** Endereço da página da aula (com a turma, para abrir o Board certo). */
export const linkAula = (aula) => `aula.html?id=${encodeURIComponent(aula.id)}${aula.turma ? `&t=${encodeURIComponent(aula.turma)}` : ""}`;

/** Cartão da grade de aulas. */
export function cardAulaHTML(aula, hoje = false) {
  return `<a class="card-aula${hoje ? " hoje" : ""}" href="${linkAula(aula)}">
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
  // perfil do professor (foto e nome editáveis no painel) em todas as páginas
  import("./perfil-prof.js").then((m) => m.iniciarPerfilProfessor()).catch(() => {});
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

/** Título e texto de um aviso (o título é opcional: usa a primeira linha). */
export function partesAviso(a) {
  const texto = String(a.texto || "").trim();
  if (a.titulo) return { titulo: a.titulo, corpo: texto };
  const [primeira, ...resto] = texto.split("\n");
  return { titulo: primeira, corpo: resto.join("\n").trim() };
}


/** Reduz uma foto escolhida pelo aluno para um quadrado JPEG leve (data URL), para guardar no banco. */
export function fotoReduzida(arquivo, lado = 256) {
  return new Promise((ok, falha) => {
    if (!arquivo || !/^image\//.test(arquivo.type)) return falha(new Error("tipo"));
    const url = URL.createObjectURL(arquivo), img = new Image();
    img.onload = () => {
      const m = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement("canvas"); c.width = c.height = lado;
      c.getContext("2d").drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, lado, lado);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error("imagem")); };
    img.src = url;
  });
}
/** Foto do aluno (a dele ou a do Google) ou as iniciais. */
export function avatarHTML(aluno, user, cls = "avatar-foto") {
  const f = aluno?.foto || user?.photoURL;
  const seguro = f && (/^https:\/\//.test(f) || /^data:image\/(jpeg|png|webp);base64,/.test(f));
  return seguro
    ? `<img class="${cls}" src="${esc(f)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="${cls} avatar-letras" aria-hidden="true">${esc(iniciais(aluno?.nome || user?.displayName))}</span>`;
}

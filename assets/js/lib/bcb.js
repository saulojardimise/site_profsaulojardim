// "Economia hoje": últimos valores do Banco Central (API pública SGS).
// Guarda no aparelho por 4 horas. Se a API falhar, devolve só o que veio;
// nunca inventa número. Sem nenhum valor, a página esconde o cartão.

const SERIES = [
  { chave: "selic", codigo: 432,   nome: "Selic",    formato: (v) => `${br(v, 2)}%`,   quando: "dia" },  // meta Selic (Copom), % a.a.
  { chave: "ipca",  codigo: 13522, nome: "IPCA 12m", formato: (v) => `${br(v, 2)}%`,   quando: "mes" },  // IPCA acumulado em 12 meses
  { chave: "dolar", codigo: 1,     nome: "Dólar",    formato: (v) => `R$ ${br(v, 2)}`, quando: "dia" },  // dólar comercial (venda), PTAX
];
const CHAVE_CACHE = "sj-bcb-v1";
const VALIDADE = 4 * 60 * 60 * 1000;

const br = (v, casas) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
// a API devolve "dd/mm/aaaa"
const rotuloData = (s, tipo) => {
  const [d, m, a] = String(s).split("/");
  return tipo === "mes" ? `${MESES[Number(m) - 1]}/${a}` : `${d}/${m}`;
};

async function buscar(codigo) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codigo}/dados/ultimos/1?formato=json`, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    const item = Array.isArray(j) ? j[j.length - 1] : null;
    const valor = Number(String(item?.valor ?? "").replace(",", "."));
    if (!item?.data || !Number.isFinite(valor)) throw new Error("resposta inesperada");
    return { data: item.data, valor };
  } finally { clearTimeout(t); }
}

/** Devolve [{ chave, nome, texto, quando }] só com os indicadores que vieram. */
export async function indicadores() {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE_CACHE) || "null");
    if (c && Date.now() - c.em < VALIDADE && Array.isArray(c.itens) && c.itens.length) return c.itens;
  } catch { /* sem localStorage: segue */ }

  const res = await Promise.allSettled(SERIES.map((s) => buscar(s.codigo)));
  const itens = [];
  res.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const s = SERIES[i];
    itens.push({ chave: s.chave, nome: s.nome, texto: s.formato(r.value.valor), quando: rotuloData(r.value.data, s.quando) });
  });
  if (itens.length) {
    try { localStorage.setItem(CHAVE_CACHE, JSON.stringify({ em: Date.now(), itens })); } catch { /* ok */ }
  }
  return itens;
}

// Dias e horários das aulas de uma turma: agenda = { dias: ["1","3"], horarios: { "1": { ini: "19:00", fim: "21:00" }, … } }
export const DIAS = [["1", "Seg", "segunda"], ["2", "Ter", "terça"], ["3", "Qua", "quarta"], ["4", "Qui", "quinta"], ["5", "Sex", "sexta"], ["6", "Sáb", "sábado"]];
const curto = Object.fromEntries(DIAS.map(([v, c]) => [v, c]));
const hora = (h) => (h ? h.replace(/^0/, "").replace(":00", "h").replace(":", "h") : "");
const faixa = (x) => (x?.ini ? `${hora(x.ini)}${x.fim ? ` às ${hora(x.fim)}` : ""}` : "");

/** "Seg e Qua · 19h às 21h" (mesmo horário) ou "Seg 19h às 21h · Qua 8h às 10h". */
export function textoAgenda(ag) {
  const dias = (ag?.dias || []).filter((d) => curto[d]);
  if (!dias.length) return ag?.hora || "";
  const fx = dias.map((d) => faixa(ag.horarios?.[d]) || ag.hora || "");
  const iguais = fx.every((x) => x === fx[0]);
  const nomes = dias.map((d) => curto[d]);
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}` : nomes[0];
  return iguais ? `${lista}${fx[0] ? ` · ${fx[0]}` : ""}` : dias.map((d, i) => `${curto[d]} ${fx[i]}`.trim()).join(" · ");
}

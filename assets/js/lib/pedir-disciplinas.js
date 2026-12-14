// Quadro "Minhas disciplinas": mostra a situação de cada uma (aprovada, aguardando, não aprovada)
// e deixa o aluno marcar várias disciplinas da instituição dele para pedir acesso de uma vez.
import { solicitarTurma, lerTurmas } from "./aluno-dados.js";
import { esc } from "./ui.js";

export const nomeDisciplina = (t) => (t ? [t.disciplina || t.nome, t.disciplina ? t.nome : "", t.semestre].filter(Boolean).join(" · ") : "Disciplina");

/**
 * @param {HTMLElement} el
 * @param {{ user, aluno, turmas: object[], mostrarSituacao?: boolean, aoPedir?: () => void }} op
 *   turmas = turmas abertas da instituição do aluno (turmasAtivas(email))
 */
export async function montarPedidoDisciplinas(el, { user, aluno, turmas, mostrarSituacao = true, aoPedir }) {
  // nomes de disciplinas que o aluno já tem (mesmo de outra instituição ou encerradas)
  const nomes = [...turmas];
  const faltam = [...(aluno.aprovadas || []), ...(aluno.pendentes || []), ...(aluno.recusadas || [])].filter((id) => !nomes.some((t) => t.id === id));
  if (faltam.length) nomes.push(...(await lerTurmas([...new Set(faltam)]).catch(() => [])));
  const desenhar = (msg = "") => {
    const ap = aluno.aprovadas || [], pe = aluno.pendentes || [], re = aluno.recusadas || [];
    const porId = (id) => nomes.find((t) => t.id === id);
    const livres = turmas.filter((t) => ![...ap, ...pe, ...re].includes(t.id));
    const linha = (id, selo, cls) => `<li><span>${esc(nomeDisciplina(porId(id)))}</span><span class="selo ${cls}">${selo}</span></li>`;
    el.innerHTML = `
      ${mostrarSituacao && (ap.length + pe.length + re.length) ? `<ul class="lista-status">
        ${ap.map((id) => linha(id, "Aprovada", "selo-ok")).join("")}
        ${pe.map((id) => linha(id, "Aguardando", "selo-aviso")).join("")}
        ${re.map((id) => linha(id, "Não aprovada", "selo-atraso")).join("")}
      </ul>` : ""}
      ${livres.length ? `<form class="formulario pedir-form" novalidate>
        <fieldset class="campo"><legend>Pedir acesso a ${ap.length || pe.length ? "outras disciplinas" : "disciplinas"}</legend>
          <div class="checks">${livres.map((t) => `<label class="check"><input type="checkbox" name="pedir" value="${esc(t.id)}">
            <span><strong>${esc(t.disciplina || t.nome)}</strong><small>${esc([t.instituicao, t.disciplina ? t.nome : "", t.semestre].filter(Boolean).join(" · "))}</small></span></label>`).join("")}</div>
        </fieldset>
        <p class="erro" role="alert" hidden></p>
        <div><button class="btn btn-principal btn-pequeno" type="submit">Pedir acesso</button></div>
      </form>` : `<p class="legenda">${turmas.length ? "Você já pediu acesso a todas as disciplinas abertas da sua instituição." : "Não há outras disciplinas abertas da sua instituição no momento."}</p>`}
      ${msg ? `<p class="ok-msg" role="status">${esc(msg)}</p>` : ""}`;
    const f = el.querySelector(".pedir-form"); if (!f) return;
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const ids = [...f.querySelectorAll("input[name=pedir]:checked")].map((c) => c.value);
      const erro = f.querySelector(".erro");
      if (!ids.length) { erro.textContent = "Marque pelo menos uma disciplina."; erro.hidden = false; return; }
      const b = f.querySelector("button"); b.disabled = true; b.textContent = "Enviando…";
      try {
        await solicitarTurma(user.uid, aluno, ids);
        desenhar(ids.length === 1 ? "Pedido enviado. O professor vai analisar." : `${ids.length} pedidos enviados. O professor vai analisar.`);
        aoPedir?.();
      } catch (e) { console.error(e); erro.textContent = "Não foi possível enviar o pedido. Tente de novo."; erro.hidden = false; b.disabled = false; b.textContent = "Pedir acesso"; }
    });
  };
  desenhar();
}

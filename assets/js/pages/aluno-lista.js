// aluno-lista.html?id=… : uma lista de exercícios. O gabarito aparece depois da data de liberação.
import { areaAluno, atualizarContador } from "../lib/aluno-shell.js";
import { lerLista, lerGabarito, salvarProgresso } from "../lib/aluno-dados.js";
import { esc, icone, dataLonga } from "../lib/ui.js";

const LETRAS = ["A", "B", "C", "D", "E"];

areaAluno("atividades", async (ctx, main) => {
  const id = new URLSearchParams(location.search).get("id") || "";
  const lista = id ? await lerLista(id).catch(() => null) : null;
  if (!lista) { main.innerHTML = '<p class="voltar"><a href="aluno-atividades.html">← Atividades</a></p><section class="cartao"><p class="vazio">Lista não encontrada.</p></section>'; return; }
  const gab = await lerGabarito(id);
  const resp = new Map((gab?.respostas || []).map((r) => [r.id, r]));
  const chave = `lista:${id}`;
  const libera = lista.libera_em?.toDate ? lista.libera_em.toDate() : lista.libera_em ? new Date(lista.libera_em) : null;
  const quandoLibera = libera ? `${libera.toLocaleDateString("pt-BR")} às ${libera.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "";

  const desenhar = () => {
    const entregue = !!ctx.progresso.feitas[chave];
    main.innerHTML = `
      <p class="voltar"><a href="aluno-atividades.html">← Atividades</a></p>
      <div class="saudacao"><div>
        <p class="rotulo">${esc(ctx.disciplinaDe({ turma: lista.turma }) || "Lista de exercícios")}</p>
        <h1>${esc(lista.titulo)}</h1>
        <p>${lista.prazo ? `Prazo: ${esc(dataLonga(lista.prazo))}` : ""}${gab ? " · Gabarito liberado" : quandoLibera ? ` · Gabarito em ${esc(quandoLibera)}` : ""}</p>
      </div>
      <div class="acoes" style="margin:0">
        <button class="btn ${entregue ? "btn-secundario" : "btn-principal"} btn-pequeno" type="button" id="btn-entregar">${entregue ? "Desfazer entrega" : "Marcar como entregue"}</button>
        <button class="btn btn-gelo btn-pequeno" type="button" id="btn-imprimir">Imprimir ou salvar PDF</button>
      </div></div>
      ${lista.instrucoes ? `<section class="cartao"><p class="aviso-corpo">${esc(lista.instrucoes)}</p></section>` : ""}
      <ol class="questoes">
        ${(lista.questoes || []).map((q, i) => {
          const r = resp.get(q.id);
          return `<li class="questao cartao">
            <p class="q-num">Questão ${i + 1}</p>
            <p class="q-enunciado">${esc(q.enunciado)}</p>
            ${q.tipo === "multipla" ? `<ol class="alternativas">${(q.alternativas || []).map((a, k) => a ? `<li class="${r && r.correta === k ? "certa" : ""}"><span class="letra">${LETRAS[k]}</span><span>${esc(a)}</span>${r && r.correta === k ? icone("check") : ""}</li>` : "").join("")}</ol>` : '<div class="espaco-resposta" aria-hidden="true"></div>'}
            ${r?.resolucao ? `<div class="feedback"><strong>Resolução</strong>${esc(r.resolucao)}</div>` : ""}
          </li>`;
        }).join("")}
      </ol>`;
    main.querySelector("#btn-imprimir").addEventListener("click", () => window.print());
    main.querySelector("#btn-entregar").addEventListener("click", async (ev) => {
      const b = ev.currentTarget, marcar = !ctx.progresso.feitas[chave];
      if (marcar) ctx.progresso.feitas[chave] = true; else delete ctx.progresso.feitas[chave];
      b.disabled = true;
      try { await salvarProgresso(ctx.user.uid, ctx.progresso); atualizarContador(ctx.atividades().filter((a) => !a.entregue).length); desenhar(); }
      catch (e) { console.error(e); if (marcar) delete ctx.progresso.feitas[chave]; else ctx.progresso.feitas[chave] = true; b.disabled = false; }
    });
  };
  desenhar();
});

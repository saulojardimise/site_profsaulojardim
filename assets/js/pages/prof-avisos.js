// prof-avisos.html: publicar comunicados para todos, uma turma ou várias.
import { areaProfessor, avisar, confirmarDuasVezes } from "../lib/prof-shell.js";
import { listarAvisos, publicarAviso, apagarAviso, rotuloTurma } from "../lib/prof-dados.js";
import { esc, icone, dataRelativa } from "../lib/ui.js";

areaProfessor("avisos", async (ctx, main) => {
  let avisos = await listarAvisos();
  const grupos = () => {
    const m = new Map();
    for (const a of avisos) { const k = a.grupo || a.id; if (!m.has(k)) m.set(k, []); m.get(k).push(a); }
    return [...m.values()];
  };

  const desenhar = () => {
    const gs = grupos();
    main.innerHTML = `
      <div class="saudacao"><div><h1>Avisos</h1><p>Os alunos veem no sino e no Início. Avisos para "todos" aparecem também no site.</p></div></div>
      <section class="cartao" aria-labelledby="t-novo">
        <h2 id="t-novo">Novo aviso</h2>
        <form class="formulario" id="f-aviso" novalidate>
          <label class="campo"><span>Título</span><input name="titulo" maxlength="120" required placeholder="Material da próxima aula disponível"></label>
          <label class="campo"><span>Mensagem</span><textarea name="texto" rows="3" maxlength="2000" required placeholder="Confira o conteúdo antes do nosso encontro."></textarea></label>
          <fieldset class="campo"><legend>Para quem</legend>
            <div class="radios">
              <label class="check check-simples"><input type="radio" name="destino" value="todas" checked><span>Todos os alunos (aparece também na página inicial do site)</span></label>
              <label class="check check-simples"><input type="radio" name="destino" value="turmas"><span>Turmas escolhidas</span></label>
            </div>
            <div class="checks checks-grade" id="turmas-aviso" hidden>${ctx.turmas.map((t) => `<label class="check"><input type="checkbox" name="turmas" value="${esc(t.id)}"><span><strong>${esc(t.disciplina)}</strong><small>${esc([t.instituicao, t.nome, t.semestre].filter(Boolean).join(" · "))}</small></span></label>`).join("")}</div>
          </fieldset>
          <p class="erro" id="erro" role="alert" hidden></p>
          <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit">${icone("avisos")}Publicar aviso</button></div>
        </form>
      </section>
      <section class="painel" aria-labelledby="t-pub">
        <div class="painel-topo">${icone("avisos")}<h2 id="t-pub">Publicados</h2></div>
        ${gs.length ? `<ul class="linhas avisos-lista">${gs.map((g) => {
          const a = g[0];
          const destino = g.some((x) => x.turma === "todas") ? "Todos os alunos" : g.map((x) => rotuloTurma(ctx.turmaDe(x.turma))).join(" | ");
          return `<li><div class="linha-item">
            <span class="ladrilho">${icone(a.turma === "todas" ? "avisos" : "info")}</span>
            <span class="linha-txt">
              <span class="linha-titulo" style="display:block">${esc(a.titulo || String(a.texto).split("\n")[0])}</span>
              ${a.titulo ? `<span class="aviso-corpo" style="display:block">${esc(a.texto)}</span>` : ""}
              <span class="legenda" style="display:block;margin-top:6px">${esc(destino)}</span>
            </span>
            <span class="selo-data">${esc(dataRelativa(a.data))}</span>
            <button class="btn btn-perigo btn-pequeno" type="button" data-apagar="${esc(g.map((x) => x.id).join(","))}" aria-label="Apagar aviso">${icone("lixo")}<span>Apagar</span></button>
          </div></li>`;
        }).join("")}</ul>` : '<p class="vazio" style="padding:18px 4px">Nenhum aviso publicado.</p>'}
      </section>`;

    const f = main.querySelector("#f-aviso"), erro = main.querySelector("#erro"), box = main.querySelector("#turmas-aviso");
    f.querySelectorAll("input[name=destino]").forEach((r) => r.addEventListener("change", () => { box.hidden = f.destino.value !== "turmas"; }));
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault(); erro.hidden = true;
      const turmas = f.destino.value === "todas" ? "todas" : [...f.querySelectorAll("input[name=turmas]:checked")].map((c) => c.value);
      if (!f.titulo.value.trim()) { erro.textContent = "Dê um título ao aviso."; erro.hidden = false; f.titulo.focus(); return; }
      if (!f.texto.value.trim()) { erro.textContent = "Escreva a mensagem."; erro.hidden = false; f.texto.focus(); return; }
      if (turmas !== "todas" && !turmas.length) { erro.textContent = "Marque pelo menos uma turma."; erro.hidden = false; return; }
      const b = f.querySelector("button[type=submit]"); b.disabled = true;
      try { await publicarAviso({ titulo: f.titulo.value, texto: f.texto.value, turmas }); avisos = await listarAvisos(); avisar("Aviso publicado."); desenhar(); }
      catch (e) { console.error(e); erro.textContent = "Não foi possível publicar. Tente de novo."; erro.hidden = false; b.disabled = false; }
    });
    main.querySelectorAll("[data-apagar]").forEach((b) => confirmarDuasVezes(b, async () => {
      const ids = b.dataset.apagar.split(",");
      await Promise.all(ids.map(apagarAviso)); avisos = avisos.filter((a) => !ids.includes(a.id)); avisar("Aviso apagado."); desenhar();
    }));
  };
  desenhar();
});

// aluno-anotacoes.html: anotações pessoais do aluno (só ele vê), opcionalmente ligadas a uma aula.
import { areaAluno } from "../lib/aluno-shell.js";
import { minhasAnotacoes, salvarAnotacao, apagarAnotacao } from "../lib/aluno-dados.js";
import { esc, icone, dataRelativa } from "../lib/ui.js";

const p2 = (n) => String(n).padStart(2, "0");
const diaLocal = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

areaAluno("anotacoes", async (ctx, main) => {
  const uid = ctx.user.uid;
  let notas = [];
  try { notas = await minhasAnotacoes(uid); } catch (e) { console.error(e); }
  const nomeAula = (id) => { const a = ctx.aulas.find((x) => x.id === id); return a ? `Aula ${a.numero ?? ""} · ${a.titulo}` : ""; };
  const opcoesAula = ctx.aulas.map((a) => `<option value="${esc(a.id)}">Aula ${esc(a.numero ?? "")} · ${esc(a.titulo)}</option>`).join("");

  main.innerHTML = `
    <div class="saudacao"><div><h1>Minhas anotações</h1><p>Só você vê o que escrever aqui.</p></div></div>
    <section class="cartao" aria-labelledby="t-form">
      <h2 id="t-form">Nova anotação</h2>
      <form class="formulario" id="form-anot" novalidate>
        <input type="hidden" name="id">
        <label class="campo"><span>Título (opcional)</span><input name="titulo" maxlength="120" placeholder="Ex.: Dúvidas sobre elasticidade"></label>
        <label class="campo"><span>Aula (opcional)</span><select name="aula"><option value="">Nenhuma</option>${opcoesAula}</select></label>
        <label class="campo"><span>Anotação</span><textarea name="texto" maxlength="20000" required></textarea></label>
        <p class="erro" id="erro" role="alert" hidden></p>
        <div class="acoes" style="margin-top:0">
          <button class="btn btn-principal" type="submit" id="btn-salvar">Salvar anotação</button>
          <button class="btn btn-gelo" type="button" id="btn-cancelar" hidden>Cancelar edição</button>
        </div>
      </form>
    </section>
    <section aria-labelledby="t-lista">
      <h2 id="t-lista" class="sr-only">Anotações salvas</h2>
      <div id="lista"></div>
    </section>`;

  const f = main.querySelector("#form-anot"), erro = main.querySelector("#erro");
  const titForm = main.querySelector("#t-form"), cancelar = main.querySelector("#btn-cancelar");

  const limpar = () => { f.reset(); f.id.value = ""; titForm.textContent = "Nova anotação"; cancelar.hidden = true; main.querySelector("#btn-salvar").textContent = "Salvar anotação"; };
  cancelar.addEventListener("click", limpar);

  const desenhar = () => {
    const el = main.querySelector("#lista");
    el.innerHTML = notas.length ? `<div class="anot-grade">${notas.map((n) => `
      <article class="anot">
        <h3>${esc(n.titulo || "Sem título")}</h3>
        <p class="legenda">${[nomeAula(n.aula), n.atualizado ? dataRelativa(diaLocal(n.atualizado)) : ""].filter(Boolean).map(esc).join(" · ")}</p>
        <p class="texto">${esc(n.texto)}</p>
        <div class="anot-acoes">
          <button class="btn btn-gelo btn-pequeno" type="button" data-editar="${esc(n.id)}">${icone("lapis")}Editar</button>
          <button class="btn btn-perigo btn-pequeno" type="button" data-apagar="${esc(n.id)}">${icone("lixo")}<span>Apagar</span></button>
        </div>
      </article>`).join("")}</div>` : '<section class="cartao"><p class="vazio">Nenhuma anotação ainda. Escreva a primeira acima.</p></section>';

    el.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => {
      const n = notas.find((x) => x.id === b.dataset.editar); if (!n) return;
      f.id.value = n.id; f.titulo.value = n.titulo || ""; f.aula.value = n.aula || ""; f.texto.value = n.texto || "";
      titForm.textContent = "Editar anotação"; cancelar.hidden = false; main.querySelector("#btn-salvar").textContent = "Salvar alterações";
      titForm.scrollIntoView({ behavior: "smooth", block: "start" }); f.texto.focus({ preventScroll: true });
    }));
    // apagar em dois toques: o primeiro pede confirmação
    el.querySelectorAll("[data-apagar]").forEach((b) => b.addEventListener("click", async () => {
      const span = b.querySelector("span");
      if (!b.dataset.confirmar) {
        b.dataset.confirmar = "1"; span.textContent = "Toque de novo para apagar";
        setTimeout(() => { if (b.isConnected) { delete b.dataset.confirmar; span.textContent = "Apagar"; } }, 4000);
        return;
      }
      b.disabled = true;
      try { await apagarAnotacao(uid, b.dataset.apagar); notas = notas.filter((x) => x.id !== b.dataset.apagar); if (f.id.value === b.dataset.apagar) limpar(); desenhar(); }
      catch (e) { console.error(e); b.disabled = false; span.textContent = "Não foi possível apagar"; }
    }));
  };
  desenhar();

  f.addEventListener("submit", async (ev) => {
    ev.preventDefault(); erro.hidden = true;
    const dados = { id: f.id.value, titulo: f.titulo.value, aula: f.aula.value, texto: f.texto.value };
    if (!dados.texto.trim()) { erro.textContent = "Escreva alguma coisa na anotação."; erro.hidden = false; f.texto.focus(); return; }
    const b = main.querySelector("#btn-salvar"); b.disabled = true;
    try {
      const id = await salvarAnotacao(uid, dados);
      const agora = new Date().toISOString();
      const nova = { id, titulo: dados.titulo.trim(), aula: dados.aula, texto: dados.texto, atualizado: agora };
      notas = [nova, ...notas.filter((x) => x.id !== id)];
      limpar(); desenhar();
    } catch (e) { console.error(e); erro.textContent = "Não foi possível salvar. Tente de novo."; erro.hidden = false; }
    finally { b.disabled = false; }
  });
});

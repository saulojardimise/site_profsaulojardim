// aluno-perfil.html: dados do aluno; ele pode corrigir o próprio nome.
import { areaAluno } from "../lib/aluno-shell.js";
import { atualizarNome } from "../lib/aluno-dados.js";
import { sair } from "../lib/auth.js";
import { esc, iniciais } from "../lib/ui.js";

areaAluno("perfil", async (ctx, main) => {
  const { aluno, user } = ctx;
  main.innerHTML = `
    <div class="saudacao"><div><h1>Meu perfil</h1><p>Seus dados na área do aluno.</p></div></div>
    <section class="cartao">
      <div class="perfil-topo">
        ${user.photoURL ? `<img class="avatar-grande" src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span class="btn-iniciais" aria-hidden="true">${esc(iniciais(aluno.nome))}</span>`}
        <div><h2>${esc(aluno.nome)}</h2><p class="legenda">${esc(ctx.turma?.nome || "Turma a definir")}</p></div>
      </div>
      <form class="formulario perfil-form" id="form-perfil" novalidate>
        <label class="campo"><span>Nome completo</span><input name="nome" maxlength="80" autocomplete="name" value="${esc(aluno.nome)}" required></label>
        <label class="campo"><span>E-mail institucional</span><input value="${esc(user.email)}" readonly></label>
        <label class="campo"><span>Turma</span><input value="${esc(ctx.turma?.nome || "A definir pelo professor")}" readonly></label>
        <p class="ajuda">Para mudar de turma, fale com o professor.</p>
        <p class="erro" id="erro" role="alert" hidden></p>
        <p class="ok-msg" id="ok" role="status" hidden>Nome salvo.</p>
        <div class="acoes" style="margin-top:4px">
          <button class="btn btn-principal" type="submit">Salvar</button>
          <button class="btn btn-gelo" type="button" id="btn-sair">Sair da conta</button>
        </div>
      </form>
    </section>`;
  main.querySelector("#btn-sair").addEventListener("click", () => sair());
  const f = main.querySelector("#form-perfil"), erro = main.querySelector("#erro"), ok = main.querySelector("#ok");
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault(); erro.hidden = true; ok.hidden = true;
    const nome = f.nome.value.trim();
    if (nome.length < 3) { erro.textContent = "Escreva seu nome completo."; erro.hidden = false; return; }
    const b = f.querySelector("button[type=submit]"); b.disabled = true;
    try {
      await atualizarNome(user.uid, nome);
      aluno.nome = nome;
      main.querySelector(".perfil-topo h2").textContent = nome;
      document.querySelectorAll(".btn-iniciais").forEach((el) => { el.textContent = iniciais(nome); });
      ok.hidden = false;
    } catch (e) { console.error(e); erro.textContent = "Não foi possível salvar. Tente de novo."; erro.hidden = false; }
    finally { b.disabled = false; }
  });
});

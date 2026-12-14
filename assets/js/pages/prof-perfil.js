// prof-perfil.html: Meu perfil (professor).
import { areaProfessor } from "../lib/prof-shell.js";
import { sair } from "../lib/auth.js";
import { esc } from "../lib/ui.js";

areaProfessor("perfil", async (ctx, main) => {
  const u = ctx.user;
  main.innerHTML = `
    <div class="saudacao"><div><h1>Meu perfil</h1><p>Conta usada para entrar no painel.</p></div></div>
    <section class="cartao">
      <div class="perfil-topo">
        <img class="foto-previa" src="assets/img/saulo-perfil.jpg" alt="">
        <div><h2>Prof. Saulo Jardim</h2><p class="legenda">Ensino, pesquisa e extensão</p></div>
      </div>
      <dl class="dados">
        <div><dt>Nome na conta Google</dt><dd>${esc(u.displayName || "—")}</dd></div>
        <div><dt>E-mail desta sessão</dt><dd>${esc(u.email)}</dd></div>
      </dl>
      <p class="ajuda" style="margin-top:12px">A foto e o nome que aparecem no site ficam em <code>assets/img/saulo-perfil.jpg</code> e nas páginas do site.</p>
      <div class="acoes"><a class="btn btn-gelo" href="index.html">Ver o site</a><button class="btn btn-secundario" type="button" id="sair">Sair</button></div>
    </section>`;
  main.querySelector("#sair").addEventListener("click", () => sair());
});

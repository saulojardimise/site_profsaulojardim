// prof.html: por enquanto só confere o login. O painel completo vem na próxima etapa.
import { observarUsuario, entrarComGoogle, sair, ehProfessor } from "../lib/auth.js";
import { esc } from "../lib/ui.js";

const el = document.getElementById("painel");
observarUsuario((u) => {
  if (!u) {
    el.innerHTML = `<h1>Painel do professor</h1><p>Entre com a conta Google do professor.</p>
      <button class="btn btn-principal btn-largo" type="button" id="entrar">Entrar com Google</button>`;
    el.querySelector("#entrar").addEventListener("click", () => entrarComGoogle().catch(() => {}));
    return;
  }
  if (!ehProfessor(u)) { location.replace("aluno.html"); return; }
  el.innerHTML = `<h1>Olá, ${esc((u.displayName || "professor").split(" ")[0])}</h1>
    <p>O painel para criar aulas, aprovar alunos e publicar avisos está sendo construído.</p>
    <p class="ajuda">Conta: ${esc(u.email)}</p>
    <div class="acoes"><a class="btn btn-secundario" href="index.html">Ir para o início</a>
    <button class="btn btn-gelo" type="button" id="sair">Sair</button></div>`;
  el.querySelector("#sair").addEventListener("click", () => sair());
});

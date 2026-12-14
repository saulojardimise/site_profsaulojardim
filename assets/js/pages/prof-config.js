// prof-config.html: Configurações — quem é professor, domínios aceitos e atalhos de manutenção.
import { areaProfessor } from "../lib/prof-shell.js";
import { PROFESSOR_EMAILS, DOMINIOS_ALUNO, FIREBASE_CONFIG, BOARD_URL } from "../config.js";
import { esc, icone } from "../lib/ui.js";

areaProfessor("config", async (ctx, main) => {
  const proj = FIREBASE_CONFIG?.projectId || "";
  main.innerHTML = `
    <div class="saudacao"><div><h1>Configurações</h1><p>Quem acessa o quê, e atalhos para manutenção.</p></div></div>
    <section class="cartao"><h2>Contas de professor</h2>
      <ul class="lista-status">${PROFESSOR_EMAILS.map((e) => `<li><span>${esc(e)}</span><span class="selo selo-ok">Professor</span></li>`).join("")}</ul>
      <p class="ajuda" style="margin-top:10px">Para mudar, edite <code>assets/js/config.js</code> (PROFESSOR_EMAILS) e a função <code>professor()</code> em <code>firestore.rules</code>, e publique as regras.</p>
    </section>
    <section class="cartao"><h2>E-mails aceitos para alunos</h2>
      <ul class="lista-status">${DOMINIOS_ALUNO.map((d) => `<li><span>@${esc(d)}</span><span class="selo selo-gelo">Institucional</span></li>`).join("")}</ul>
      <p class="ajuda" style="margin-top:10px">Para aceitar outro domínio, edite DOMINIOS_ALUNO em <code>assets/js/config.js</code> e a função <code>institucional()</code> em <code>firestore.rules</code>.</p>
    </section>
    <section class="cartao"><h2>Atalhos</h2>
      <div class="acoes" style="margin:0">
        ${proj ? `<a class="btn btn-gelo" href="https://console.firebase.google.com/project/${esc(proj)}/firestore/databases/-default-/rules" target="_blank" rel="noopener">${icone("config")}Regras do Firestore</a>
        <a class="btn btn-gelo" href="https://console.firebase.google.com/project/${esc(proj)}/firestore/databases/-default-/data" target="_blank" rel="noopener">${icone("questoes")}Dados no Firebase</a>` : ""}
        <a class="btn btn-gelo" href="https://github.com/saulojardimise/site_profsaulojardim" target="_blank" rel="noopener">${icone("copiar")}Código no GitHub</a>
        <a class="btn btn-gelo" href="${esc(BOARD_URL)}" target="_blank" rel="noopener">${icone("aulas")}Abrir o Board</a>
      </div>
    </section>`;
});

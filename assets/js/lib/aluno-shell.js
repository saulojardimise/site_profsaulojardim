// Moldura da área do aluno: confere login e cadastro, mostra a tela certa
// (entrar, cadastro, aguardando, recusado) e, para aluno aprovado, desenha a
// barra lateral (computador) / abas embaixo (celular) e chama a página.
import { modoDemo } from "./firebase.js";
import { observarUsuario, entrarComGoogle, sair, ehProfessor, erroLogin, emailInstitucional, listaDominios } from "./auth.js";
import { meuCadastro, criarCadastro, turmasAtivas, turma as lerTurma } from "./aluno-dados.js";
import { esc, registrarSW } from "./ui.js";

const ICONES = {
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  aulas: '<path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"/>',
  atividades: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/>',
  notas: '<path d="M5 20v-6M10 20V10M15 20V6M20 20V3"/>',
  sair: '<path d="M14 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2M9 12h12l-3-3M18 15l3-3"/>',
};
const ic = (n, cls = "icone") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
const PAGINAS = [
  { id: "inicio", rotulo: "Início", href: "aluno.html" },
  { id: "aulas", rotulo: "Aulas", href: "aluno-aulas.html" },
  { id: "atividades", rotulo: "Atividades", href: "aluno-atividades.html" },
  { id: "notas", rotulo: "Notas", href: "aluno-notas.html" },
];
const FOTO_PROF = "assets/img/saulo-perfil.jpg";

export const primeiroNome = (nome) => String(nome || "").trim().split(/\s+/)[0] || "";

/**
 * @param {string} pagina  "inicio" | "aulas" | "atividades" | "notas"
 * @param {(ctx, main: HTMLElement) => Promise<void>} render
 */
export function areaAluno(pagina, render) {
  registrarSW();
  const app = document.getElementById("app");
  if (modoDemo) { app.innerHTML = cartaoSimples("Área do aluno", "<p>O site ainda não está ligado ao Firebase.</p>"); return; }

  let atual = 0;
  observarUsuario(async (user) => {
    const vez = ++atual;
    try {
      if (!user) return telaEntrar(app);
      if (ehProfessor(user)) { location.replace("prof.html"); return; }
      if (!emailInstitucional(user.email)) return telaDominio(app, user);
      app.innerHTML = '<div class="tela-centro"><p class="vazio">Carregando…</p></div>';
      const aluno = await meuCadastro(user.uid);
      if (vez !== atual) return;
      if (!aluno) return telaCadastro(app, user);
      if (aluno.status === "pendente") return telaAviso(app, "Cadastro enviado", `Seu cadastro está aguardando aprovação do professor. Assim que ele aprovar, esta página mostra a sua área de estudos.`, user);
      if (aluno.status !== "aprovado") return telaAviso(app, "Cadastro não aprovado", "Seu cadastro não foi aprovado. Se achar que é um engano, fale com o professor.", user);

      const t = await lerTurma(aluno.turma).catch(() => null);
      const ctx = { user, aluno, turma: t, nome: primeiroNome(aluno.nome || user.displayName) };
      const main = moldura(app, pagina, ctx);
      await render(ctx, main);
    } catch (e) {
      console.error(e);
      app.innerHTML = cartaoSimples("Algo deu errado", `<p>Não foi possível abrir a sua área agora. Recarregue a página em instantes.</p>
        <div class="acoes"><button class="btn btn-secundario" type="button" id="btn-sair">Sair</button></div>`);
      app.querySelector("#btn-sair")?.addEventListener("click", () => sair());
    }
  });
}

// ---------- telas antes da área ----------
function cartaoSimples(titulo, corpo) {
  return `<div class="tela-centro">
    <section class="cartao cartao-entrada">
      <a class="marca marca-centro" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="56" height="56" alt=""><span><span class="marca-nome">Prof. Saulo Jardim</span><span class="marca-sub">Ensino, pesquisa e extensão</span></span></a>
      <h1>${titulo}</h1>
      ${corpo}
    </section>
  </div>`;
}

function telaEntrar(app) {
  app.innerHTML = cartaoSimples("Área do aluno", `
    <p>Entre com o seu <strong>e-mail institucional</strong> (${esc(listaDominios())}) para ver as aulas da sua turma, as atividades e as notas.</p>
    <button class="btn btn-principal btn-largo" type="button" id="btn-entrar">Entrar com Google</button>
    <p class="erro" id="erro" role="alert" hidden></p>
    <p class="nota-rodape"><a href="index.html">Voltar ao início</a></p>`);
  const btn = app.querySelector("#btn-entrar");
  btn.addEventListener("click", async () => {
    btn.disabled = true; btn.textContent = "Abrindo o Google…";
    try { await entrarComGoogle(); }
    catch (e) {
      const msg = erroLogin(e); const el = app.querySelector("#erro");
      if (msg) { el.textContent = msg; el.hidden = false; }
      btn.disabled = false; btn.textContent = "Entrar com Google";
    }
  });
}

function telaDominio(app, user) {
  app.innerHTML = cartaoSimples("Use o e-mail institucional", `
    <p>A conta <strong>${esc(user.email)}</strong> não é institucional. O cadastro só aceita e-mails ${esc(listaDominios())}.</p>
    <p class="ajuda">Na janela do Google, escolha a conta da sua instituição. Se ela não aparecer, clique em "Usar outra conta" lá dentro.</p>
    <button class="btn btn-principal btn-largo" type="button" id="btn-outra">Entrar com o e-mail institucional</button>
    <p class="erro" id="erro" role="alert" hidden></p>
    <p class="nota-rodape"><button class="link" type="button" id="btn-sair">Sair</button> · <a href="index.html">Voltar ao início</a></p>`);
  const btn = app.querySelector("#btn-outra");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try { await entrarComGoogle(); }
    catch (e) { const m = erroLogin(e), el = app.querySelector("#erro"); if (m) { el.textContent = m; el.hidden = false; } }
    btn.disabled = false;
  });
  app.querySelector("#btn-sair").addEventListener("click", () => sair());
}

async function telaCadastro(app, user) {
  let turmas = [];
  try { turmas = await turmasAtivas(); } catch (e) { console.error(e); }
  const opcoes = turmas.map((t) => `<option value="${esc(t.id)}">${esc(t.nome)}${t.semestre ? ` · ${esc(t.semestre)}` : ""}</option>`).join("");
  app.innerHTML = cartaoSimples("Complete seu cadastro", `
    <p>Confira seu nome e escolha a sua turma. Depois, o professor aprova o cadastro.</p>
    <form id="form-cadastro" class="formulario" novalidate>
      <label class="campo"><span>Nome completo</span>
        <input name="nome" required maxlength="80" autocomplete="name" value="${esc(user.displayName || "")}"></label>
      <label class="campo"><span>Turma</span>
        <select name="turma" ${turmas.length ? "required" : ""}>
          ${turmas.length ? '<option value="">Escolha a turma</option>' : ""}
          ${opcoes}
          <option value="${turmas.length ? "?" : ""}">Não encontrei minha turma</option>
        </select></label>
      <p class="ajuda">Entrando como ${esc(user.email)}</p>
      <p class="erro" id="erro" role="alert" hidden></p>
      <button class="btn btn-principal btn-largo" type="submit">Enviar cadastro</button>
    </form>
    <p class="nota-rodape"><button class="link" type="button" id="btn-sair">Usar outra conta</button></p>`);
  app.querySelector("#btn-sair").addEventListener("click", () => sair());
  const form = app.querySelector("#form-cadastro");
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const nome = form.nome.value.trim();
    let tid = form.turma.value;
    const erro = app.querySelector("#erro");
    if (nome.length < 3) { erro.textContent = "Escreva seu nome completo."; erro.hidden = false; form.nome.focus(); return; }
    if (turmas.length && !tid) { erro.textContent = "Escolha a sua turma."; erro.hidden = false; form.turma.focus(); return; }
    if (tid === "?") tid = "";
    const b = form.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Enviando…";
    try {
      await criarCadastro(user, { nome, turma: tid });
      telaAviso(app, "Cadastro enviado", "Seu cadastro está aguardando aprovação do professor. Assim que ele aprovar, esta página mostra a sua área de estudos.", user);
    } catch (e) {
      console.error(e);
      erro.textContent = "Não foi possível enviar agora. Tente de novo."; erro.hidden = false;
      b.disabled = false; b.textContent = "Enviar cadastro";
    }
  });
}

function telaAviso(app, titulo, texto, user) {
  app.innerHTML = cartaoSimples(titulo, `
    <p>${esc(texto)}</p>
    <p class="ajuda">Conta: ${esc(user.email)}</p>
    <div class="acoes">
      <a class="btn btn-secundario" href="index.html">Ir para o início</a>
      <button class="btn btn-gelo" type="button" id="btn-sair">Sair</button>
    </div>`);
  app.querySelector("#btn-sair").addEventListener("click", () => sair());
}

// ---------- moldura do aluno aprovado ----------
function moldura(app, pagina, ctx) {
  const foto = ctx.user.photoURL
    ? `<img class="avatar" src="${esc(ctx.user.photoURL)}" alt="" referrerpolicy="no-referrer" width="36" height="36">`
    : `<span class="avatar avatar-letra" aria-hidden="true">${esc((ctx.nome[0] || "A").toUpperCase())}</span>`;
  const nav = PAGINAS.map((p) => `<a href="${p.href}"${p.id === pagina ? ' aria-current="page"' : ""}>${ic(p.id)}<span>${p.rotulo}</span></a>`).join("");
  app.innerHTML = `
    <div class="area">
      <header class="area-topo">
        <a class="marca" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="40" height="40" alt=""><span class="marca-nome">Prof. Saulo Jardim</span></a>
        <button class="btn-avatar" type="button" id="btn-conta" aria-haspopup="true" aria-expanded="false" aria-label="Minha conta">${foto}</button>
        <div class="menu-conta" id="menu-conta" hidden>
          <p class="nome">${esc(ctx.aluno.nome)}</p><p class="email">${esc(ctx.user.email)}</p>
          <button class="btn btn-gelo btn-pequeno" type="button" data-sair>${ic("sair")}Sair</button>
        </div>
      </header>
      <aside class="lateral">
        <a class="marca" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="40" height="40" alt=""><span><span class="marca-nome">Prof. Saulo Jardim</span><span class="marca-sub">Área do aluno</span></span></a>
        <nav class="nav-aluno" aria-label="Área do aluno">${nav}</nav>
        <div class="conta">
          ${foto}
          <span class="conta-txt"><span class="nome">${esc(ctx.aluno.nome)}</span><span class="turma">${esc(ctx.turma?.nome || "Turma a definir")}</span></span>
          <button class="btn-icone" type="button" data-sair aria-label="Sair">${ic("sair")}</button>
        </div>
      </aside>
      <main class="area-main" id="conteudo"><div class="area-wrap" id="area-main"><p class="vazio">Carregando…</p></div></main>
    </div>`;
  app.querySelectorAll("[data-sair]").forEach((b) => b.addEventListener("click", () => sair()));
  const bc = app.querySelector("#btn-conta"), mc = app.querySelector("#menu-conta");
  bc.addEventListener("click", () => { const abrir = mc.hidden; mc.hidden = !abrir; bc.setAttribute("aria-expanded", String(abrir)); });
  document.addEventListener("click", (e) => { if (!mc.hidden && !mc.contains(e.target) && !bc.contains(e.target)) { mc.hidden = true; bc.setAttribute("aria-expanded", "false"); } });
  return app.querySelector("#area-main");
}

// Moldura da área do aluno: confere login e cadastro, mostra a tela certa
// (entrar, e-mail não institucional, cadastro, aguardando, recusado) e, para o
// aluno aprovado, desenha a barra lateral (computador) ou as abas (celular),
// o topo com caminho, sino e iniciais, e chama a página.
import { modoDemo } from "./firebase.js";
import { observarUsuario, entrarComGoogle, sair, ehProfessor, erroLogin, emailInstitucional, listaDominios } from "./auth.js";
import { meuCadastro, criarCadastro, turmasAtivas, turma as lerTurma, aulasDaTurma, meuProgresso, avisosDaTurma, atividadesDasAulas } from "./aluno-dados.js";
import { esc, icone, iniciais, registrarSW } from "./ui.js";

const PAGINAS = [
  { id: "inicio", rotulo: "Início", href: "aluno.html" },
  { id: "aulas", rotulo: "Minhas aulas", curto: "Aulas", href: "aluno-aulas.html" },
  { id: "atividades", rotulo: "Atividades", href: "aluno-atividades.html" },
  { id: "anotacoes", rotulo: "Minhas anotações", curto: "Anotações", href: "aluno-anotacoes.html" },
  { id: "notas", rotulo: "Notas e feedbacks", curto: "Notas", href: "aluno-notas.html" },
  { id: "avisos", rotulo: "Avisos", href: "aluno-avisos.html" },
];
const NAS_ABAS = ["inicio", "aulas", "atividades", "notas"]; // o resto fica em "Mais" no celular
const FOTO_PROF = "assets/img/saulo-perfil.jpg";
const CHAVE_VISTO = "sj-avisos-visto";

export const primeiroNome = (nome) => String(nome || "").trim().split(/\s+/)[0] || "";

/** Marca os avisos como lidos (apaga o ponto do sino). */
export function marcarAvisosLidos(avisos) {
  const ultimo = avisos.map((a) => String(a.data || "")).sort().pop();
  if (ultimo) try { localStorage.setItem(CHAVE_VISTO, ultimo); } catch { /* ok */ }
  document.querySelectorAll(".sino-ponto").forEach((e) => e.remove());
}

/** Atualiza o número de pendências na barra lateral e nas abas. */
export function atualizarContador(n) {
  document.querySelectorAll("[data-contador]").forEach((el) => { el.textContent = n; el.hidden = !n; });
}

/**
 * @param {string} pagina  id em PAGINAS, ou "perfil"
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
      if (aluno.status === "pendente") return telaAviso(app, "Cadastro enviado", "Seu cadastro está aguardando aprovação do professor. Assim que ele aprovar, esta página mostra a sua área de estudos.", user);
      if (aluno.status !== "aprovado") return telaAviso(app, "Cadastro não aprovado", "Seu cadastro não foi aprovado. Se achar que é um engano, fale com o professor.", user);

      // dados que várias páginas usam: carregados uma vez só
      const falha = (v) => (e) => { console.error(e); return v; };
      const [t, aulas, progresso, avisos] = await Promise.all([
        lerTurma(aluno.turma).catch(falha(null)),
        aulasDaTurma(aluno.turma).catch(falha([])),
        meuProgresso(user.uid).catch(falha({ aulasVistas: {}, feitas: {} })),
        avisosDaTurma(aluno.turma, 30).catch(falha([])),
      ]);
      if (vez !== atual) return;
      const ctx = {
        user, aluno, turma: t, aulas, progresso, avisos,
        nome: primeiroNome(aluno.nome || user.displayName),
        atividades: () => atividadesDasAulas(aulas, progresso.feitas),
      };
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
  const pend = ctx.atividades().filter((a) => !a.entregue).length;
  let visto = ""; try { visto = localStorage.getItem(CHAVE_VISTO) || ""; } catch { /* ok */ }
  const novos = ctx.avisos.some((a) => String(a.data || "") > visto);
  const atualP = PAGINAS.find((p) => p.id === pagina);
  const tituloPag = atualP?.rotulo || (pagina === "perfil" ? "Meu perfil" : "");
  const contador = (id) => id === "atividades" ? `<span class="contador" data-contador${pend ? "" : " hidden"}>${pend}</span>` : "";
  const item = (p) => `<a href="${p.href}"${p.id === pagina ? ' aria-current="page"' : ""}>${icone(p.id)}<span class="txt">${p.rotulo}</span>${contador(p.id)}</a>`;
  const aba = (p) => `<a href="${p.href}"${p.id === pagina ? ' aria-current="page"' : ""}><span class="aba-ic">${icone(p.id)}${contador(p.id)}</span><span>${p.curto || p.rotulo}</span></a>`;
  const noMais = PAGINAS.filter((p) => !NAS_ABAS.includes(p.id));
  const maisAtivo = noMais.some((p) => p.id === pagina) || pagina === "perfil";

  app.innerHTML = `
    <div class="area">
      <aside class="lateral">
        <a class="marca" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="44" height="44" alt=""><span><span class="marca-nome">Prof. Saulo Jardim</span><span class="marca-sub">Ensino, pesquisa e extensão</span></span></a>
        <nav class="nav-aluno" aria-label="Área do aluno">${PAGINAS.map(item).join("")}</nav>
        <div class="nav-rodape">
          <a href="aluno-perfil.html"${pagina === "perfil" ? ' aria-current="page"' : ""}>${icone("perfil")}<span class="txt">Meu perfil</span></a>
          <button type="button" data-sair>${icone("sair")}<span class="txt">Sair</span></button>
        </div>
      </aside>

      <div class="area-col">
        <header class="area-topo">
          <a class="marca marca-cel" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="36" height="36" alt=""><span class="marca-nome">Prof. Saulo Jardim</span></a>
          <nav class="trilha" aria-label="Você está em"><a href="aluno.html">Área do aluno</a><span aria-hidden="true">/</span><span aria-current="page">${esc(tituloPag)}</span></nav>
          <div class="topo-acoes">
            <a class="btn-sino" href="aluno-avisos.html" aria-label="Avisos${novos ? " (há avisos novos)" : ""}">${icone("sino")}${novos ? '<span class="sino-ponto"></span>' : ""}</a>
            <span class="divisor" aria-hidden="true"></span>
            <a class="btn-iniciais" href="aluno-perfil.html" aria-label="Meu perfil" title="${esc(ctx.aluno.nome)}">${esc(iniciais(ctx.aluno.nome))}</a>
          </div>
        </header>
        <main class="area-main" id="conteudo"><div class="area-wrap" id="area-main"><p class="vazio">Carregando…</p></div></main>
      </div>

      <nav class="abas" aria-label="Área do aluno (atalhos)">
        ${PAGINAS.filter((p) => NAS_ABAS.includes(p.id)).map(aba).join("")}
        <button type="button" class="aba-mais" id="btn-mais" aria-expanded="false" aria-controls="folha-mais"${maisAtivo ? ' data-ativo="1"' : ""}><span class="aba-ic">${icone("mais")}</span><span>Mais</span></button>
      </nav>
      <div class="folha-mais" id="folha-mais" hidden>
        <div class="folha-fundo" data-fechar></div>
        <div class="folha" role="dialog" aria-label="Mais opções">
          ${noMais.map((p) => `<a href="${p.href}"${p.id === pagina ? ' aria-current="page"' : ""}>${icone(p.id)}${p.rotulo}</a>`).join("")}
          <a href="aluno-perfil.html"${pagina === "perfil" ? ' aria-current="page"' : ""}>${icone("perfil")}Meu perfil</a>
          <button type="button" data-sair>${icone("sair")}Sair</button>
        </div>
      </div>
    </div>`;

  app.querySelectorAll("[data-sair]").forEach((b) => b.addEventListener("click", () => sair()));
  const bm = app.querySelector("#btn-mais"), fm = app.querySelector("#folha-mais");
  const abrir = (v) => { fm.hidden = !v; bm.setAttribute("aria-expanded", String(v)); if (v) fm.querySelector("a")?.focus(); };
  bm.addEventListener("click", () => abrir(fm.hidden));
  fm.querySelector("[data-fechar]").addEventListener("click", () => abrir(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !fm.hidden) { abrir(false); bm.focus(); } });
  return app.querySelector("#area-main");
}

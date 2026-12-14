// Moldura da área do aluno: confere login e cadastro, mostra a tela certa
// (entrar, e-mail não institucional, cadastro, aguardando, recusado) e, para o
// aluno aprovado, desenha a barra lateral (computador) ou as abas (celular),
// o topo com caminho, sino e iniciais, e chama a página.
import { modoDemo } from "./firebase.js";
import { observarUsuario, entrarComGoogle, sair, ehProfessor, erroLogin, emailInstitucional, listaDominios } from "./auth.js";
import { meuCadastro, criarCadastro, turmasAtivas, lerTurmas, idsTurmas, aulasDasTurmas, meuProgresso, avisosDasTurmas, atividadesDasAulas } from "./aluno-dados.js";
import { esc, icone, iniciais, registrarSW, avatarHTML, fotoReduzida } from "./ui.js";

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
      const ids = idsTurmas(aluno);
      const [turmas, aulas, progresso, avisos] = await Promise.all([
        lerTurmas(ids).catch(falha([])),
        aulasDasTurmas(ids).catch(falha([])),
        meuProgresso(user.uid).catch(falha({ aulasVistas: {}, feitas: {} })),
        avisosDasTurmas(ids, 30).catch(falha([])),
      ]);
      if (vez !== atual) return;
      const ctx = {
        user, aluno, turmas, aulas, progresso, avisos,
        turmaDe: (id) => turmas.find((t) => t.id === id) || null,
        /** "Introdução à Economia" (a disciplina da turma) ou o nome da turma */
        disciplinaDe: (aula) => aula?.disciplina || turmas.find((t) => t.id === aula?.turma)?.disciplina || turmas.find((t) => t.id === aula?.turma)?.nome || (turmas.length === 1 ? (turmas[0].disciplina || turmas[0].nome) : ""),
        nomesDisciplinas: () => turmas.map((t) => t.disciplina || t.nome).join(" · "),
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
const G_LOGO = `<svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>`;
const CAPELO = `<svg class="capelo" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 9L12 5 2 9l10 4 10-4v6"/><path d="M6 10.6V16a6 3 0 0 0 12 0v-5.4"/></svg>`;
const ONDAS = `<svg class="ondas" viewBox="0 0 800 360" preserveAspectRatio="none" aria-hidden="true">
  <path d="M800 60 C 690 120 610 190 560 260 L 800 260 Z" fill="#5BC2F5" opacity=".55"/>
  <path d="M0 120 C 170 110 300 180 430 260 C 560 340 680 350 800 340 L 800 360 L 0 360 Z" fill="#5BC2F5"/>
  <path d="M800 150 C 640 170 520 220 420 270 C 520 330 680 350 800 345 Z" fill="#0A4FD9"/>
  <path d="M0 300 C 160 250 330 250 560 300 C 650 320 730 330 800 330 L 800 360 L 0 360 Z" fill="#0A5CFF"/>
</svg>`;

/** Tela dividida: painel cobalto à esquerda (marca e frase) e o conteúdo à direita. */
function cartaoSimples(titulo, corpo, { icone: comIcone = true } = {}) {
  return `<div class="entrada">
    <section class="entrada-azul" aria-label="Prof. Saulo Jardim">
      <a class="marca entrada-marca" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="56" height="56" alt=""><span><span class="marca-nome">Prof. Saulo Jardim</span><span class="marca-sub">Ensino, pesquisa e extensão</span></span></a>
      <div class="entrada-frase">
        <p class="entrada-titulo">Aprender abre novos caminhos.</p>
        <p class="entrada-sub">Conhecimento que conecta ideias e transforma o futuro.</p>
      </div>
      ${ONDAS}
    </section>
    <main class="entrada-form" id="conteudo">
      <div class="entrada-caixa">
        ${comIcone ? CAPELO : ""}
        <h1>${titulo}</h1>
        ${corpo}
      </div>
      <p class="entrada-rodape">Prof. Saulo Jardim · Ambiente de aprendizagem</p>
    </main>
  </div>`;
}

function telaEntrar(app) {
  app.innerHTML = cartaoSimples("Bem-vindo à sua área de estudos", `
    <p class="entrada-lead">Acesse suas aulas, atividades e anotações em um só lugar.</p>
    <button class="btn btn-google" type="button" id="btn-entrar">${G_LOGO}<span>Continuar com Google</span></button>
    <p class="entrada-dica">${icone("cadeado")}<span>Use seu e-mail institucional.</span></p>
    <p class="entrada-dominios">${esc(listaDominios())}</p>
    <p class="erro" id="erro" role="alert" hidden></p>
    <a class="link-voltar" href="index.html">${icone("voltar")}Voltar ao site</a>`);
  const btn = app.querySelector("#btn-entrar");
  btn.addEventListener("click", async () => {
    btn.disabled = true; btn.querySelector("span").textContent = "Abrindo o Google…";
    try { await entrarComGoogle(); }
    catch (e) {
      const msg = erroLogin(e); const el = app.querySelector("#erro");
      if (msg) { el.textContent = msg; el.hidden = false; }
      btn.disabled = false; btn.querySelector("span").textContent = "Continuar com Google";
    }
  });
}

function telaDominio(app, user) {
  app.innerHTML = cartaoSimples("Use o e-mail institucional", `
    <p>A conta <strong>${esc(user.email)}</strong> não é institucional. O cadastro só aceita e-mails ${esc(listaDominios())}.</p>
    <p class="ajuda">Na janela do Google, escolha a conta da sua instituição. Se ela não aparecer, clique em "Usar outra conta" lá dentro.</p>
    <button class="btn btn-google" type="button" id="btn-outra">${G_LOGO}<span>Entrar com o e-mail institucional</span></button>
    <p class="erro" id="erro" role="alert" hidden></p>
    <p class="nota-rodape"><button class="link" type="button" id="btn-sair">Sair desta conta</button></p>
    <a class="link-voltar" href="index.html">${icone("voltar")}Voltar ao site</a>`);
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
  let foto = user.photoURL || "";
  const hoje = new Date();
  const maxNasc = `${hoje.getFullYear() - 10}-12-31`;
  app.innerHTML = cartaoSimples("Primeiro acesso", `
    <p>Complete o seu cadastro e marque as disciplinas que você cursa. Depois, o professor aprova o cadastro.</p>
    <form id="form-cadastro" class="formulario" novalidate>
      <div class="foto-campo">
        <span id="foto-previa">${avatarHTML({ foto, nome: user.displayName }, user, "foto-previa")}</span>
        <div class="foto-botoes">
          <label class="btn btn-gelo btn-pequeno">Trocar foto<input type="file" accept="image/*" id="foto-arquivo" class="sr-only"></label>
          ${user.photoURL ? '<button class="link" type="button" id="foto-google" hidden>Usar a do Google</button>' : ""}
        </div>
      </div>
      <label class="campo"><span>Nome completo</span>
        <input name="nome" required maxlength="80" autocomplete="name" value="${esc(user.displayName || "")}"></label>
      <label class="campo"><span>E-mail institucional</span><input value="${esc(user.email)}" readonly></label>
      <div class="campos-2">
        <label class="campo"><span>Data de nascimento</span>
          <input name="nascimento" type="date" required min="1930-01-01" max="${maxNasc}" autocomplete="bday"></label>
        <label class="campo"><span>Matrícula</span>
          <input name="matricula" required maxlength="30" inputmode="numeric" autocomplete="off"></label>
      </div>
      <label class="campo"><span>Curso</span>
        <input name="curso" required maxlength="80" placeholder="Ciências Econômicas"></label>
      <label class="campo"><span>Telefone / WhatsApp <em class="opcional">(opcional)</em></span>
        <input name="telefone" type="tel" maxlength="20" autocomplete="tel" placeholder="(22) 99999-9999"></label>
      <fieldset class="campo disciplinas">
        <legend>Disciplinas que você cursa</legend>
        ${turmas.length ? `<div class="checks">${turmas.map((t) => `
          <label class="check"><input type="checkbox" name="turmas" value="${esc(t.id)}">
            <span><strong>${esc(t.disciplina || t.nome)}</strong>${[t.disciplina ? t.nome : "", t.semestre].filter(Boolean).length ? `<small>${esc([t.disciplina ? t.nome : "", t.semestre].filter(Boolean).join(" · "))}</small>` : ""}</span>
          </label>`).join("")}</div>
          <p class="ajuda">Marque todas as que você cursa com o professor.</p>`
        : '<p class="ajuda">Ainda não há disciplinas abertas. Envie o cadastro assim mesmo: o professor inclui você na disciplina certa.</p>'}
      </fieldset>
      <p class="ajuda">Seus dados ficam visíveis só para você e para o professor, e servem apenas para as aulas.</p>
      <p class="erro" id="erro" role="alert" hidden></p>
      <button class="btn btn-principal btn-largo" type="submit">Enviar cadastro</button>
    </form>
    <p class="nota-rodape"><button class="link" type="button" id="btn-sair">Usar outra conta</button></p>`, { icone: false });
  app.querySelector("#btn-sair").addEventListener("click", () => sair());
  const form = app.querySelector("#form-cadastro");
  const erro = app.querySelector("#erro");
  const mostrarErro = (msg, campo) => { erro.textContent = msg; erro.hidden = false; campo?.focus(); };
  const previa = app.querySelector("#foto-previa"), btnGoogle = app.querySelector("#foto-google");
  const desenharFoto = () => { previa.innerHTML = avatarHTML({ foto, nome: form.nome.value }, null, "foto-previa"); if (btnGoogle) btnGoogle.hidden = foto === user.photoURL; };
  app.querySelector("#foto-arquivo").addEventListener("change", async (ev) => {
    const arq = ev.target.files?.[0]; if (!arq) return;
    try { foto = await fotoReduzida(arq); desenharFoto(); erro.hidden = true; }
    catch { mostrarErro("Não foi possível usar essa imagem. Escolha uma foto JPG ou PNG."); }
  });
  btnGoogle?.addEventListener("click", () => { foto = user.photoURL; desenharFoto(); });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault(); erro.hidden = true;
    const v = (n) => form[n].value.trim();
    const escolhidas = [...form.querySelectorAll("input[name=turmas]:checked")].map((c) => c.value);
    if (v("nome").length < 3) return mostrarErro("Escreva seu nome completo.", form.nome);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v("nascimento")) || v("nascimento") > maxNasc || v("nascimento") < "1930-01-01") return mostrarErro("Informe a sua data de nascimento.", form.nascimento);
    if (!v("matricula")) return mostrarErro("Informe o seu número de matrícula.", form.matricula);
    if (v("curso").length < 2) return mostrarErro("Informe o seu curso.", form.curso);
    if (v("telefone") && v("telefone").replace(/\D/g, "").length < 10) return mostrarErro("Confira o telefone, com DDD.", form.telefone);
    if (turmas.length && !escolhidas.length) return mostrarErro("Marque pelo menos uma disciplina.", form.querySelector("input[name=turmas]"));
    const b = form.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Enviando…";
    try {
      await criarCadastro(user, { nome: v("nome"), turmas: escolhidas, nascimento: v("nascimento"), matricula: v("matricula"), curso: v("curso"), telefone: v("telefone"), foto });
      telaAviso(app, "Cadastro enviado", "Seu cadastro está aguardando aprovação do professor. Assim que ele aprovar, esta página mostra a sua área de estudos.", user);
    } catch (e) {
      console.error(e);
      mostrarErro("Não foi possível enviar agora. Tente de novo.");
      b.disabled = false; b.textContent = "Enviar cadastro";
    }
  });
}

function telaAviso(app, titulo, texto, user) {
  app.innerHTML = cartaoSimples(titulo, `
    <p>${esc(texto)}</p>
    <p class="ajuda">Conta: ${esc(user.email)}</p>
    <div class="acoes">
      <a class="btn btn-secundario" href="index.html">Voltar ao site</a>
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
            <a class="btn-iniciais" href="aluno-perfil.html" aria-label="Meu perfil" title="${esc(ctx.aluno.nome)}">${avatarHTML(ctx.aluno, ctx.user, "avatar-topo")}</a>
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

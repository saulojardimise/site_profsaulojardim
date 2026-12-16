// Moldura da área do professor: mesmo visual da área do aluno, com outro menu.
// Confere se quem entrou é o professor; se não for, manda para a área do aluno.
import { modoDemo } from "./firebase.js";
import { observarUsuario, entrarComGoogle, sair, ehProfessor, erroLogin } from "./auth.js";
import { listarAlunos, listarTurmas } from "./prof-dados.js";
import { esc, icone, registrarSW } from "./ui.js";
import { cartaoSimples, G_LOGO } from "./entrada.js";

const PAGINAS = [
  { id: "inicio", rotulo: "Início", href: "prof.html" },
  { id: "horarios", rotulo: "Quadro de horários", curto: "Horários", href: "prof-horarios.html" },
  { id: "turmas", rotulo: "Turmas e alunos", curto: "Turmas", href: "prof-turmas.html" },
  { id: "aulas", rotulo: "Aulas e materiais", curto: "Aulas", href: "prof-aulas.html" },
  { id: "questoes", rotulo: "Banco de questões", curto: "Questões", href: "prof-questoes.html" },
  { id: "listas", rotulo: "Listas e atividades", curto: "Listas", href: "prof-listas.html" },
  { id: "entregas", rotulo: "Entregas e correções", curto: "Correções", href: "prof-entregas.html" },
  { id: "notas", rotulo: "Notas", href: "prof-notas.html" },
  { id: "avisos", rotulo: "Avisos", href: "prof-avisos.html" },
];
const RODAPE = [
  { id: "config", rotulo: "Configurações", href: "prof-config.html" },
  { id: "perfil", rotulo: "Meu perfil", href: "prof-perfil.html" },
];
const NAS_ABAS = ["inicio", "turmas", "aulas", "entregas"];
const FOTO_PROF = "assets/img/saulo-perfil.jpg";

/** Quantas solicitações (aluno × turma) estão pendentes. */
export const contarSolicitacoes = (alunos) => alunos.reduce((n, a) => n + (a.bloqueado ? 0 : (a.pendentes || []).length), 0);

/** Atualiza o contador de solicitações no menu e nas abas. */
export function atualizarContadorSolic(n) {
  document.querySelectorAll("[data-contador-solic]").forEach((el) => { el.textContent = n; el.hidden = !n; });
}

/** Mensagem curta no rodapé da tela. */
export function avisar(msg, tipo = "ok") {
  let el = document.querySelector(".toast");
  if (!el) { el = document.createElement("p"); el.className = "toast"; el.setAttribute("role", "status"); document.body.append(el); }
  el.textContent = msg; el.dataset.tipo = tipo; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 3500);
}

/** Botão de apagar em dois toques (o primeiro pede confirmação). */
export function confirmarDuasVezes(botao, acao, texto = "Toque de novo para apagar") {
  botao.addEventListener("click", async () => {
    const alvo = botao.querySelector("span") || botao;
    if (!botao.dataset.confirmar) {
      botao.dataset.original = alvo.textContent; botao.dataset.confirmar = "1"; alvo.textContent = texto;
      setTimeout(() => { if (botao.isConnected && botao.dataset.confirmar) { delete botao.dataset.confirmar; alvo.textContent = botao.dataset.original; } }, 4000);
      return;
    }
    delete botao.dataset.confirmar; botao.disabled = true;
    try { await acao(); } catch (e) { console.error(e); avisar("Não foi possível concluir. Tente de novo.", "erro"); botao.disabled = false; alvo.textContent = botao.dataset.original; }
  });
}

/**
 * @param {string} pagina  id em PAGINAS ou RODAPE
 * @param {(ctx, main: HTMLElement) => Promise<void>} render
 */
export function areaProfessor(pagina, render) {
  registrarSW();
  const app = document.getElementById("app");
  if (modoDemo) { app.innerHTML = cartaoSimples("Área do professor", "<p>O site ainda não está ligado ao Firebase.</p>"); return; }
  let atual = 0;
  observarUsuario(async (user) => {
    const vez = ++atual;
    try {
      if (!user) return telaEntrar(app);
      if (!ehProfessor(user)) { location.replace("aluno.html"); return; }
      app.innerHTML = '<div class="tela-centro"><p class="vazio">Carregando…</p></div>';
      const [alunos, turmas] = await Promise.all([listarAlunos(), listarTurmas()]);
      if (vez !== atual) return;
      const ctx = {
        user, alunos, turmas,
        turmaDe: (id) => turmas.find((t) => t.id === id) || null,
        nome: (user.displayName || "Professor").split(/\s+/)[0],
      };
      const main = moldura(app, pagina, ctx);
      await render(ctx, main);
    } catch (e) {
      console.error(e);
      app.innerHTML = cartaoSimples("Algo deu errado", `<p>Não foi possível abrir o painel agora. Confira se as regras do Firestore estão publicadas e recarregue a página.</p>
        <div class="acoes"><button class="btn btn-secundario" type="button" id="btn-sair">Sair</button></div>`);
      app.querySelector("#btn-sair")?.addEventListener("click", () => sair());
    }
  });
}

function telaEntrar(app) {
  app.innerHTML = cartaoSimples("Área do professor", `
    <p class="entrada-lead">Organize turmas, aulas, listas, correções e avisos em um só lugar.</p>
    <button class="btn btn-google" type="button" id="btn-entrar">${G_LOGO}<span>Continuar com Google</span></button>
    <p class="erro" id="erro" role="alert" hidden></p>
    <a class="link-voltar" href="index.html">${icone("voltar")}Voltar ao site</a>`);
  const btn = app.querySelector("#btn-entrar");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try { await entrarComGoogle(); }
    catch (e) { const m = erroLogin(e), el = app.querySelector("#erro"); if (m) { el.textContent = m; el.hidden = false; } btn.disabled = false; }
  });
}

function moldura(app, pagina, ctx) {
  const solic = contarSolicitacoes(ctx.alunos);
  const todasPag = [...PAGINAS, ...RODAPE];
  const titulo = todasPag.find((p) => p.id === pagina)?.rotulo || "";
  const contador = (id) => id === "turmas" ? `<span class="contador" data-contador-solic${solic ? "" : " hidden"}>${solic}</span>` : "";
  const item = (p) => `<a href="${p.href}"${p.id === pagina ? ' aria-current="page"' : ""}>${icone(p.id)}<span class="txt">${p.rotulo}</span>${contador(p.id)}</a>`;
  const aba = (p) => `<a href="${p.href}"${p.id === pagina ? ' aria-current="page"' : ""}><span class="aba-ic">${icone(p.id)}${contador(p.id)}</span><span>${p.curto || p.rotulo}</span></a>`;
  const noMais = [...PAGINAS.filter((p) => !NAS_ABAS.includes(p.id)), ...RODAPE];
  const maisAtivo = noMais.some((p) => p.id === pagina);

  app.innerHTML = `
    <div class="area area-prof">
      <aside class="lateral">
        <a class="marca" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="44" height="44" alt=""><span><span class="marca-nome">Prof. Saulo Jardim</span><span class="marca-sub">Área do professor</span></span></a>
        <nav class="nav-aluno" aria-label="Área do professor">${PAGINAS.map(item).join("")}</nav>
        <div class="nav-rodape">
          ${RODAPE.map((p) => `<a href="${p.href}"${p.id === pagina ? ' aria-current="page"' : ""}>${icone(p.id)}<span class="txt">${p.rotulo}</span></a>`).join("")}
          <button type="button" data-sair>${icone("sair")}<span class="txt">Sair</span></button>
        </div>
      </aside>
      <div class="area-col">
        <header class="area-topo">
          <a class="marca marca-cel" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="36" height="36" alt=""><span class="marca-nome">Área do professor</span></a>
          <nav class="trilha" aria-label="Você está em"><a href="prof.html">Área do professor</a><span aria-hidden="true">/</span><span aria-current="page">${esc(titulo)}</span></nav>
          <div class="topo-acoes">
            <a class="btn btn-gelo btn-pequeno ver-site" href="index.html">${icone("olho")}<span>Ver o site</span></a>
            <span class="divisor" aria-hidden="true"></span>
            <a class="btn-iniciais" href="prof-perfil.html" aria-label="Meu perfil"><img class="avatar-topo" src="${FOTO_PROF}" alt=""></a>
          </div>
        </header>
        <main class="area-main" id="conteudo"><div class="area-wrap" id="area-main"><p class="vazio">Carregando…</p></div></main>
      </div>
      <nav class="abas" aria-label="Área do professor (atalhos)">
        ${PAGINAS.filter((p) => NAS_ABAS.includes(p.id)).map(aba).join("")}
        <button type="button" class="aba-mais" id="btn-mais" aria-expanded="false" aria-controls="folha-mais"${maisAtivo ? ' data-ativo="1"' : ""}><span class="aba-ic">${icone("mais")}</span><span>Mais</span></button>
      </nav>
      <div class="folha-mais" id="folha-mais" hidden>
        <div class="folha-fundo" data-fechar></div>
        <div class="folha" role="dialog" aria-label="Mais opções">
          ${noMais.map((p) => `<a href="${p.href}"${p.id === pagina ? ' aria-current="page"' : ""}>${icone(p.id)}${p.rotulo}</a>`).join("")}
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

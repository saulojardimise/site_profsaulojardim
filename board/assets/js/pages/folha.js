import { usuario, garantirLogin, toast, friendlyError, registerSW, setTitle, param, store, avisarSite, pronto, EMBED, esc } from "../lib/core.js";
import { abrirPartilha } from "../lib/partilha.js";
import { carregarMaterial } from "../lib/materiais-api.js";
import { ligarApresentacao } from "../lib/apresentacao.js";
import { montarLousa, CORES, CORES_MARCA, CORES_TEXTO, ligarTamanho, ligarFormas, ligarCores } from "../lib/lousa.js";
import { ligarVideosBoard } from "../lib/video-board.js";
import { imagemParaTexto } from "../lib/firebase.js";
import { carregarFolha, ouvirFolha, ouvirEstado, salvarPagina, concluirFolha, iniciarFolha, excluirFolha, continuarFolha, porPagina, daPagina, vazia, iguais, mesclar, marcarPresenca, ouvirPresenca, marcarProfessor, ouvirProfessor, registrarFrequencia, ouvirImagens, salvarImagem, apagarImagem, marcarVideo, ouvirVideo, folhasDaTurma, irParaBoard, limparTroca, ouvirTroca, professorEstaEm } from "../lib/folhas-api.js";

setTitle("Board");
registerSW();

const $ = (id) => document.getElementById(id);
const id = param("id");
const dataBr = (s) => (s ? new Date(s).toLocaleDateString("pt-BR") : "");

// quem está abrindo: o professor dono (logado com Google) ou o aluno (entra sem senha)
let p = null;
try { p = await usuario(); if (!p) p = await garantirLogin(); }
catch (err) { pronto(); $("titulo").textContent = "Não consegui abrir o Board"; $("info").textContent = friendlyError(err); }

// barra mais baixa na tela cheia: ?topo=76 no link, ou a preferência do professor neste computador
const topo = Number(param("topo") ?? store.get("board_topo") ?? 0) || 0;
if (topo > 0) document.documentElement.style.setProperty("--topo", Math.min(topo, 200) + "px");

// dentro de outro site: avisa a altura para quem quiser ajustar o iframe sozinho
if (EMBED && "ResizeObserver" in window) {
  let ult = 0;
  new ResizeObserver(() => { const h = document.documentElement.scrollHeight; if (Math.abs(h - ult) > 4) { ult = h; avisarSite("altura", { altura: h }); } }).observe(document.body);
}

let folha = null, mat = null, lousa = null;
let ferramenta = "digitar";

// cor escolhida em cada grupo de ferramenta (fica lembrada ao trocar de ferramenta)
const corEscolhida = { caneta: CORES.azul, marca: CORES_MARCA.amarelo, texto: CORES_TEXTO.azul };
const grupoCor = () => (ferramenta === "marca" ? "marca" : ferramenta === "caneta" || ferramenta === "forma" ? "caneta" : ["digitar", "texto"].includes(ferramenta) ? "texto" : null);
function pintarCores() {
  const g = grupoCor();
  const lista = g === "marca" ? CORES_MARCA : g === "caneta" ? CORES : CORES_TEXTO;
  $("cores").hidden = !g;
  $("pen-hint").hidden = !((g === "caneta" || g === "marca") && matchMedia("(pointer: coarse)").matches);
  if (!g) return;
  $("cores").innerHTML = Object.entries(lista).map(([nome, c]) =>
    `<button type="button" class="cor" data-cor="${c}" title="${nome}" aria-label="${nome}" style="--c:${c}" aria-pressed="${c === corEscolhida[g]}"></button>`).join("");
  aplicarCor(g, corEscolhida[g], false);
}
function aplicarCor(g, c, noTexto = true) {
  corEscolhida[g] = c;
  if (g === "marca") lousa.setCorMarca(c); else if (g === "caneta") lousa.setCor(c); else lousa.setCorTexto(c, noTexto);
}

if (p) {
  pronto();
  try {
    if (!id) throw Object.assign(new Error("sem id"), { code: "not-found" });
    folha = await carregarFolha(id);
    mat = await carregarMaterial(folha.material);
  } catch (err) {
    $("titulo").textContent = folha ? "O Board original foi excluído" : "Board não encontrado";
    $("info").textContent = "Confira se o link está completo.";
    toast(friendlyError(err));
    avisarSite("erro", { folha: id });
  }
  const prof = !!(folha && !p.anonimo && folha.dono === p.id);
  document.body.classList.toggle("sou-prof", prof);
  const quem = folha?.aluno_nome ? `Board de ${folha.aluno_nome}` : "Board";

  if (folha && mat && !prof && folha.preparada) {
    // Board preparado: o aluno só vê depois que o professor iniciar a aula
    $("titulo").textContent = mat.titulo;
    setTitle(mat.titulo);
    $("info").textContent = quem;
    $("espera").hidden = false;
    avisarSite("aguardando", { folha: folha.id });
    await ouvirFolha(folha.id, (f) => { if (!f.preparada) location.reload(); });
  } else if (folha && mat) {
    $("voltar").href = `material.html?id=${encodeURIComponent(folha.material)}`;
    $("voltar").hidden = !prof;
    $("titulo").textContent = mat.titulo;
    setTitle(mat.titulo);
    $("info").textContent = prof ? `${quem}${folha.sessoes.length ? ` · ${folha.sessoes.length} aula(s), a última em ${dataBr(folha.sessoes[folha.sessoes.length - 1])}` : ""}` : quem;
    $("btn-partilha").hidden = true; // o acesso é pela página da aula, só para os alunos da turma
    $("btn-partilha").addEventListener("click", () => abrirPartilha(folha));
    $("status-box").hidden = false;
    $("bar").hidden = false;
    $("zona-prof").hidden = !prof;

    // ---------- sincronização ----------
    // depois de concluído, o aluno só vê até a página que a professora liberou
    // (liberado_ate guarda o n da página: acrescentar outra no meio não muda o que foi liberado)
    const posLiberada = () => (folha.liberado_ate ? mat.paginasDados.findIndex((x) => x.n === folha.liberado_ate) + 1 || 1 : null);
    const limite = !prof && folha.concluida ? posLiberada() : null;
    const paginas = limite ? mat.paginasDados.slice(0, limite) : mat.paginasDados;
    const total = mat.paginasDados.length;
    const servidor = {};          // n → última versão conhecida no banco
    const timers = {};            // n → gravação agendada
    let gravando = 0;
    const sync = (t) => { $("sync").textContent = t; };

    // grava em intervalos fixos enquanto houver mudança (não espera a pessoa parar de digitar):
    // ~3 gravações por segundo por página, no máximo; o estado é lido na hora de gravar
    const INTERVALO = 300;
    function gravar(n) {
      if (timers[n]) return; // já tem gravação marcada: ela leva tudo o que mudar até lá
      timers[n] = setTimeout(async () => {
        delete timers[n];
        const atual = porPagina(lousa.getEstado(), paginas)[n];
        const antes = servidor[n] || vazia();
        if (iguais(atual, antes)) return;
        servidor[n] = atual;
        gravando++; sync("Salvando…");
        try { await salvarPagina(folha.id, n, antes, atual); sync("Salvo"); avisarSite("salvo", { folha: folha.id, pagina: n }); }
        catch (err) { servidor[n] = antes; sync("Não salvou"); toast(friendlyError(err)); }
        finally { gravando--; }
      }, INTERVALO);
    }

    lousa = montarLousa($("paginas"), paginas, {
      podeImagens: prof,
      aoMudarImagem: async (acao, im) => {
        sync("Salvando…");
        try {
          if (acao === "apagar") await apagarImagem(folha.id, im.id);
          else await salvarImagem(folha.id, im, acao === "novo");
          sync("Salvo");
        } catch (err) { sync("Não salvou"); toast(friendlyError(err)); }
      },
      aoMudar: (estado) => {
        const atual = porPagina(estado, paginas);
        for (const pg of paginas) {
          if (!iguais(atual[pg.n], servidor[pg.n])) gravar(pg.n);
        }
      },
    });
    pintarCores();
    ligarCores(document.querySelector(".cores-wrap"));
    if (prof) ligarFormas(lousa, document.querySelector(".formas-wrap")); else document.querySelector(".formas-wrap").remove();
    ligarApresentacao(lousa);
    // veio de "Continuar da página N" (Meus Alunos): já abre nessa página
    const pagPedida = Number(new URLSearchParams(location.search).get("pagina"));
    if (pagPedida) setTimeout(() => document.querySelector(`.lousa-pg[data-pos="${pagPedida}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
    if (limite && limite < total) {
      $("paginas").insertAdjacentHTML("beforeend", `<div class="paginas-trancadas"><svg aria-hidden="true"><use href="assets/icons/sprite.svg#lock"/></svg>
        <b>Páginas ${limite + 1} a ${total}</b><span>O professor libera a continuação na próxima aula.</span></div>`);
    }

    // o que chega do outro lado (professora ↔ aluno)
    const visivel = new Set(paginas.map((x) => x.n));
    await ouvirImagens(folha.id, (lista) => lousa.setImagens(lista.filter((x) => visivel.has(x.n))));
    await ouvirEstado(folha.id, (n, remoto) => {
      if (!visivel.has(n)) return;                 // página ainda não liberada para a turma
      // nada se perde: junta o que chegou com o que eu mudei e ainda não foi (ou está a caminho)
      const local = porPagina(lousa.getEstado(), paginas)[n];
      const junto = mesclar(servidor[n] || vazia(), local, remoto);
      servidor[n] = remoto;
      if (!iguais(local, junto)) lousa.setPagina(n, daPagina(n, junto));
      if (!iguais(junto, remoto)) gravar(n);       // a minha parte ainda não está no servidor
    });

    // concluída / reaberta
    let travaAtual = null;
    const emAula = () => !!folha && !folha.preparada && !folha.concluida && !folha.reabrir;
    let aoMudarEstado = () => {};
    function aplicarTrava() {
      const trava = folha.concluida && !(prof && folha.reabrir);
      const prep = (!folha.concluida && folha.preparada) || !!folha.reabrir;
      $("status").className = trava ? "done-pill" : prep ? "done-pill prep" : "done-pill warn";
      $("status").textContent = folha.reabrir ? (prof ? "Continua em outra aula · toque em Iniciar aula" : "Em pausa · o professor vai continuar") : trava ? "✓ Concluída" : prep ? "Preparado · a turma ainda não vê" : "Em andamento";
      $("aviso-trava").hidden = !trava || prof;
      $("bar").hidden = trava && !prof;
      $("btn-concluir").hidden = !prof;
      $("btn-concluir").textContent = trava ? "Reabrir para a turma" : prep ? "Iniciar aula" : "Concluir aula";
      $("btn-concluir").classList.toggle("is-iniciar", prep);
      $("btn-continuar").hidden = !(prof && trava) || !!folha.reabrir;
      $("btn-lib").hidden = !(prof && trava) || !!folha.reabrir;
      $("btn-lib").textContent = posLiberada() && posLiberada() < total ? `A turma vê até a página ${posLiberada()} · alterar` : "A turma vê todas as páginas · alterar";
      // a professora sempre pode mexer; o aluno só enquanto a folha estiver aberta
      if (travaAtual !== (trava && !prof)) { travaAtual = trava && !prof; lousa.setTravada(travaAtual); }
      aoMudarEstado();
    }
    aplicarTrava();
    avisarSite("pronto", { folha: folha.id, estado: folha.concluida ? "concluida" : folha.preparada || folha.reabrir ? "preparada" : "aberta", professor: prof });
    await ouvirFolha(folha.id, (f) => {
      if (!prof && f.preparada) { location.reload(); return; }
      const mudou = f.concluida !== folha.concluida;
      const mudouLimite = (f.concluida && f.liberado_ate) !== (folha.concluida && folha.liberado_ate);
      folha = f; aplicarTrava();
      if (mudou) avisarSite(f.concluida ? "concluido" : "reaberto", { folha: f.id });
      if (!prof && mudouLimite) { toast(f.concluida ? "O professor concluiu este Board." : "O professor reabriu este Board."); setTimeout(() => location.reload(), 1200); return; }
      if (mudou && !prof) toast(f.concluida ? "O professor concluiu este Board." : "O professor reabriu este Board.");
    });

    // ---------- tamanho da letra ----------
    ligarTamanho(lousa, { menor: $("menor"), maior: $("maior"), sel: $("tam-val") });

    // ---------- colar imagem (professora) ----------
    if (prof) {
      $("btn-img").hidden = false;
      const colar = async (blob) => {
        try {
          const src = await imagemParaTexto(blob, { max: 1000, qualidade: 0.82 });
          const ar = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalHeight / i.naturalWidth); i.onerror = () => ok(0.75); i.src = src; });
          lousa.addImagem(lousa.paginaVisivel(), src, ar);
          toast("Imagem colada. Arraste para mover; puxe o canto para mudar o tamanho.");
        } catch { toast("Não consegui usar essa imagem."); }
      };
      document.addEventListener("paste", (e) => {
        if (e.target.closest?.("input, textarea, [contenteditable]") && ![...(e.clipboardData?.items || [])].some((i) => i.type.startsWith("image/"))) return;
        const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
        if (!item) return;
        e.preventDefault();
        colar(item.getAsFile());
      });
      $("btn-img").addEventListener("click", async () => {
        // tenta a área de transferência (print ou imagem copiada); se não der, escolhe do aparelho
        try {
          if (navigator.clipboard?.read) {
            for (const it of await navigator.clipboard.read()) {
              const tipo = it.types.find((t) => t.startsWith("image/"));
              if (tipo) return colar(await it.getType(tipo));
            }
          }
        } catch {}
        $("img-file").click();
      });
      $("img-file").addEventListener("change", () => { const f = $("img-file").files[0]; if (f) colar(f); $("img-file").value = ""; });
    }

    // ---------- trocar de Board durante a aula ----------
    // guarda o que falta (até ~5 s) e abre o outro Board no mesmo modo (tela cheia ou não)
    const abrirBoard = async (novo) => {
      for (let i = 0; i < 50 && (gravando || Object.keys(timers).length); i++) await new Promise((r) => setTimeout(r, 100));
      try { if (document.body.classList.contains("em-apresentacao")) sessionStorage.setItem("board_tela", "1"); } catch {}
      const u = new URL(location.href);
      u.searchParams.set("id", novo); u.searchParams.delete("pagina");
      location.replace(u.href);
    };
    let pintarTroca = () => {};
    if (prof && folha.turma) {
      limparTroca(folha.id).catch(() => {}); // o professor está aqui: a turma fica aqui
      let outros = [];
      const wrap = $("troca"), menu = $("troca-menu"), btn = $("btn-troca");
      const abrir = (sim) => { menu.hidden = !sim; btn.setAttribute("aria-expanded", String(sim)); };
      pintarTroca = () => { wrap.hidden = !emAula() || !outros.length; if (wrap.hidden) abrir(false); };
      const listar = async () => {
        try { outros = (await folhasDaTurma(folha.turma)).filter((x) => x.id !== folha.id); } catch (err) { console.warn("Boards da turma", err); }
        const estado = (x) => (x.reabrir || (!x.concluida && x.preparada) ? "Ainda não iniciado · inicia ao abrir" : x.concluida ? "Concluído · a turma só consulta" : "Em andamento");
        menu.innerHTML = "<b>Levar a turma para…</b>" + outros.map((x) => `<button type="button" role="menuitem" data-ir="${esc(x.id)}">${esc(x.titulo)}<small>${estado(x)}</small></button>`).join("");
        pintarTroca();
      };
      listar();
      btn.addEventListener("click", async () => { if (!menu.hidden) return abrir(false); await listar(); abrir(!wrap.hidden); });
      document.addEventListener("pointerdown", (e) => { if (!menu.hidden && !wrap.contains(e.target)) abrir(false); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") abrir(false); });
      menu.addEventListener("click", async (e) => {
        const x = outros.find((o) => o.id === e.target.closest("[data-ir]")?.dataset.ir);
        if (!x) return;
        abrir(false);
        try {
          if (x.reabrir || (!x.concluida && x.preparada)) await iniciarFolha(x.id);
          await limparTroca(x.id);          // troca antiga do outro Board não puxa a turma de volta
          await irParaBoard(folha.id, x.id);
          await abrirBoard(x.id);
        } catch (err) { toast(friendlyError(err)); }
      });
    } else if (!prof) {
      let primeira = true;
      await ouvirTroca(folha.id, async (x) => {
        const antiga = primeira; primeira = false;
        if (!x || x.foiPara === folha.id) return;
        // aluno que chegou depois da troca: só vai se o professor estiver mesmo no outro Board agora
        // (senão ele não conseguiria consultar este depois da aula)
        if (antiga && !(await professorEstaEm(x.foiPara).catch(() => false))) return;
        toast("O professor abriu outro Board.");
        abrirBoard(x.foiPara);
      });
    }

    // ---------- turma segue o professor durante a aula ----------
    if (prof) {
      let guiar = store.get("board_guiar") !== "0";
      let enviado = null, timerG = null; // último registro gravado
      const btn = $("btn-guiar");
      const pintarBotao = () => {
        btn.hidden = !emAula();
        btn.setAttribute("aria-pressed", String(guiar));
        btn.textContent = guiar ? "🔒 Turma segue você" : "🔓 Turma navega livre";
        btn.title = guiar ? "A turma vê só a página em que você está. Toque para deixar a turma navegar livre." : "A turma navega pelas páginas. Toque para a turma seguir você.";
      };
      const avisarProfessor = (forcar = false) => {
        const ativo = emAula() && document.visibilityState === "visible";
        if (!emAula() && !(enviado && enviado.ativo)) return; // fora de aula: só desliga o que estava ligado
        const reg = { pagina: lousa.paginaVisivel(), ativo, guiar };
        if (!forcar && enviado && enviado.pagina === reg.pagina && enviado.ativo === reg.ativo && enviado.guiar === reg.guiar) return;
        enviado = reg;
        marcarProfessor(folha.id, reg).catch(() => {});
      };
      btn.addEventListener("click", () => { guiar = !guiar; store.set("board_guiar", guiar ? "1" : "0"); pintarBotao(); avisarProfessor(true); toast(guiar ? "A turma segue você." : "A turma navega livre."); });
      // rolou ou pulou de página: espera ~400 ms parado antes de gravar (capture pega a rolagem da tela cheia)
      document.addEventListener("scroll", () => { clearTimeout(timerG); timerG = setTimeout(() => avisarProfessor(), 400); }, { passive: true, capture: true });
      addEventListener("board:pagina", () => { clearTimeout(timerG); timerG = setTimeout(() => avisarProfessor(), 400); });
      setInterval(() => { if (document.visibilityState === "visible" && emAula()) avisarProfessor(true); }, 25000); // "estou aqui"
      document.addEventListener("visibilitychange", () => avisarProfessor(true));
      addEventListener("pagehide", () => { if (emAula()) marcarProfessor(folha.id, { pagina: lousa.paginaVisivel(), ativo: false, guiar }).catch(() => {}); });
      // Iniciar aula / concluir: avisa na hora, sem esperar o próximo "estou aqui"
      aoMudarEstado = () => { pintarBotao(); pintarTroca(); avisarProfessor(true); };
      pintarBotao();
      avisarProfessor(true);
      // vídeo do YouTube: play, pausa, ponto e legenda vão para a turma
      ligarVideosBoard($("paginas"), { prof: true, emAula, marcar: (x) => marcarVideo(folha.id, x) });
    } else {
      // frequência: o aluno está com o Board da turma aberto durante a aula
      let presente = false;
      const marcarFrequencia = () => {
        if (presente || !emAula() || !folha.turma || !p?.id) return;
        presente = true;
        registrarFrequencia(folha, p).catch((e) => { presente = false; console.warn("frequência", e); });
      };
      let guia = null, seguindo = false, paginaGuia = null;
      const faixa = $("faixa-guia");
      const avaliar = () => {
        const el = guia && document.querySelector(`.lousa-pg[data-n="${guia.pagina}"]`);
        const vale = !!(guia && el && emAula() && guia.ativo && guia.guiar && Date.now() - new Date(guia.em).getTime() < 70000);
        if (!vale) {
          if (seguindo) {
            const onde = paginaGuia;
            seguindo = false; paginaGuia = null;
            document.body.classList.remove("seguindo");
            document.querySelectorAll(".lousa-pg.is-guia").forEach((x) => x.classList.remove("is-guia"));
            faixa.hidden = true;
            // continua na página em que estava, agora com todas visíveis
            requestAnimationFrame(() => { dispatchEvent(new CustomEvent("board:ir", { detail: onde })); setTimeout(() => dispatchEvent(new Event("board:numero")), 500); });
          }
          return;
        }
        const mudou = !seguindo || paginaGuia !== guia.pagina;
        document.querySelectorAll(".lousa-pg.is-guia").forEach((x) => { if (x !== el) x.classList.remove("is-guia"); });
        el.classList.add("is-guia");
        document.body.classList.add("seguindo");
        faixa.textContent = `Acompanhando o professor · página ${lousa.posDe(guia.pagina)}`;
        faixa.hidden = false;
        seguindo = true; paginaGuia = guia.pagina;
        if (mudou) requestAnimationFrame(() => dispatchEvent(new CustomEvent("board:ir", { detail: guia.pagina })));
        dispatchEvent(new Event("board:numero"));
      };
      await ouvirProfessor(folha.id, (x) => {
        guia = x; avaliar();
        // o professor está numa página acrescentada depois que este aparelho abriu o Board: busca de novo (uma vez por página)
        if (guia?.ativo && emAula() && !mat.paginasDados.some((pg) => pg.n === guia.pagina)) {
          const k = `board_nova_${folha.id}_${guia.pagina}`;
          try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch { return; }
          abrirBoard(folha.id);
        }
      });
      const profAqui = () => emAula() && !!guia?.ativo && Date.now() - new Date(guia.em).getTime() < 70000;
      ligarVideosBoard($("paginas"), { prof: false, emAula: profAqui, ouvir: (cb) => ouvirVideo(folha.id, cb) });
      setInterval(avaliar, 10000);               // libera a turma se o professor sumir
      aoMudarEstado = () => { avaliar(); marcarFrequencia(); }; // iniciou / concluiu
      marcarFrequencia();
    }

    // ---------- onde o aluno está ----------
    if (!prof) {
      let ultima = null, timerP = null;
      const avisarPagina = (forcar = false) => {
        const ativo = document.visibilityState === "visible";
        const n = lousa.paginaVisivel();
        if (!forcar && ativo && n === ultima) return;
        ultima = ativo ? n : null;
        marcarPresenca(folha.id, n, ativo).catch(() => {});
      };
      avisarPagina(true);
      // capture: também pega a rolagem dentro da tela cheia
      document.addEventListener("scroll", () => { clearTimeout(timerP); timerP = setTimeout(() => avisarPagina(), 600); }, { passive: true, capture: true });
      setInterval(() => { if (document.visibilityState === "visible") avisarPagina(true); }, 25000);
      document.addEventListener("visibilitychange", () => avisarPagina(true));
      addEventListener("pagehide", () => marcarPresenca(folha.id, lousa.paginaVisivel(), false).catch(() => {}));
    }
    if (prof) {
      let pres = null;
      const nome = "A turma";
      const pintarPresenca = () => {
        document.querySelectorAll(".lousa-num.aluno-aqui").forEach((el) => { el.classList.remove("aluno-aqui"); el.removeAttribute("data-quem"); });
        const online = pres && pres.ativo && Date.now() - new Date(pres.em).getTime() < 70000;
        const b = $("presenca");
        b.hidden = false;
        b.classList.toggle("on", !!online);
        b.textContent = online ? `${nome} está na página ${lousa.posDe(pres.pagina)}` : `${nome} não está com o Board aberto`;
        b.disabled = !online;
        if (online) {
          const num = document.querySelector(`.lousa-pg[data-n="${pres.pagina}"] .lousa-num`);
          if (num) { num.classList.add("aluno-aqui"); num.dataset.quem = `${lousa.posDe(pres.pagina)} · turma aqui`; }
        }
      };
      await ouvirPresenca(folha.id, (x) => { pres = x; pintarPresenca(); });
      setInterval(pintarPresenca, 10000);
      pintarPresenca();
      $("presenca").addEventListener("click", () => {
        if (pres) document.querySelector(`.lousa-pg[data-n="${pres.pagina}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    // ---------- concluir (com até qual página o aluno vê) / reabrir ----------
    const dlgC = $("dlg-concluir");
    dlgC.querySelectorAll("[data-close]").forEach((x) => x.addEventListener("click", () => dlgC.close()));
    let soAlterar = false;
    async function abrirConcluir(alterar) {
      soAlterar = alterar;
      // sugestão: a última página em que alguém escreveu ou riscou
      const est = porPagina(lousa.getEstado(), paginas);
      const usadas = Object.entries(est).filter(([, v]) => !iguais(v, vazia())).map(([n]) => Number(n));
      const sugestao = posLiberada() || (usadas.length ? Math.max(...usadas.map(lousa.posDe)) : lousa.posDe(lousa.paginaVisivel()));
      $("c-ate").innerHTML = mat.paginasDados.map((x, i) => `<option value="${x.n}" ${i + 1 === sugestao ? "selected" : ""}>Até a página ${i + 1}${i + 1 === total ? " (todas)" : ""}</option>`).join("");
      $("c-title").textContent = alterar ? "Páginas liberadas" : "Concluir aula";
      $("c-save").textContent = alterar ? "Salvar" : "Concluir aula";
      dlgC.showModal();
    }
    $("f-concluir").addEventListener("submit", async (e) => {
      e.preventDefault();
      const ate = Number($("c-ate").value);
      const liberado = ate === mat.paginasDados[total - 1].n ? null : ate;
      $("c-save").disabled = true;
      try {
        await concluirFolha(folha.id, true, liberado);
        Object.assign(folha, { concluida: true, liberado_ate: liberado });
        aplicarTrava(); dlgC.close();
        toast(soAlterar ? "Páginas liberadas atualizadas." : "Aula concluída. Board guardado.");
        if (!soAlterar) avisarSite("concluido", { folha: folha.id });
      } catch (err) { toast(friendlyError(err)); }
      finally { $("c-save").disabled = false; }
    });
    $("btn-lib").addEventListener("click", () => abrirConcluir(true));
    $("btn-continuar").addEventListener("click", async () => {
      $("btn-continuar").disabled = true;
      try { await continuarFolha(folha.id); folha.reabrir = true; aplicarTrava(); toast("Pronto. Na próxima aula, toque em Iniciar aula: a turma continua de onde parou."); }
      catch (err) { toast(friendlyError(err)); }
      finally { $("btn-continuar").disabled = false; }
    });
    $("btn-concluir").addEventListener("click", async () => {
      if (folha.reabrir || (!folha.concluida && folha.preparada)) {
        $("btn-concluir").disabled = true;
        try { await iniciarFolha(folha.id); Object.assign(folha, { preparada: false, reabrir: false, concluida: false, liberado_ate: null }); aplicarTrava(); toast("Aula iniciada: a turma já vê o Board."); avisarSite("iniciado", { folha: folha.id }); }
        catch (err) { toast(friendlyError(err)); }
        finally { $("btn-concluir").disabled = false; }
        return;
      }
      if (!folha.concluida) return abrirConcluir(false);
      if (!confirm("Reabrir o Board? A turma volta a poder escrever e vê todas as páginas.")) return;
      $("btn-concluir").disabled = true;
      try { await concluirFolha(folha.id, false); Object.assign(folha, { concluida: false, liberado_ate: null }); aplicarTrava(); toast("Board reaberto para a turma."); }
      catch (err) { toast(friendlyError(err)); }
      finally { $("btn-concluir").disabled = false; }
    });

    // ---------- ferramentas ----------
    $("tools").addEventListener("click", (e) => {
      const t = e.target.closest("[data-tool]");
      if (t) {
        ferramenta = t.dataset.tool;
        $("tools").querySelectorAll("[data-tool]").forEach((x) => x.setAttribute("aria-pressed", String(x === t)));
        lousa.setFerramenta(ferramenta);
        pintarCores();
        return;
      }
      const c = e.target.closest("[data-cor]");
      if (c) {
        $("cores").querySelectorAll("[data-cor]").forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
        aplicarCor(grupoCor(), c.dataset.cor);
      }
    });
    // tocar numa cor não tira o cursor do texto: assim dá para mudar a cor do que está sendo escrito
    $("cores").addEventListener("pointerdown", (e) => { if (e.target.closest("[data-cor]")) e.preventDefault(); });
    $("undo").addEventListener("click", () => { if (!lousa.desfazer()) toast("Nada para desfazer."); });
    $("limpar").addEventListener("click", () => {
      const n = lousa.paginaVisivel();
      if (confirm(`Limpar tudo o que foi feito na página ${lousa.posDe(n)}?`)) lousa.limparPagina(n);
    });
    addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.target.closest("input, [contenteditable]")) { e.preventDefault(); lousa.desfazer(); }
    });
    addEventListener("beforeunload", (e) => { if (gravando || Object.keys(timers).length) { e.preventDefault(); e.returnValue = ""; } });

    $("btn-del").addEventListener("click", async () => {
      if (!confirm(`Excluir o Board de ${folha.aluno_nome || "turma"}? O que foi feito nele será apagado.`)) return;
      try { await excluirFolha(folha.id); toast("Board excluído."); setTimeout(() => location.replace($("voltar").href), 600); }
      catch (err) { toast(friendlyError(err)); }
    });
  }
}

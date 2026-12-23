// ============================================================
// APRESENTAÇÃO — o Board em tela cheia, uma página por vez na tela,
// com as mesmas ferramentas (caneta, texto, ✓/✗…) e setas para trocar de página.
// Marcação esperada: #apres (envolve a barra e as páginas), #btn-tela, #btn-sair-tela,
// #pg-ant, #pg-prox, #pg-num.
// ============================================================
export function ligarApresentacao(lousa) {
  const $ = (id) => document.getElementById(id);
  const box = $("apres");
  if (!box || !$("btn-tela")) return;
  let t = null;
  const paginas = () => [...box.querySelectorAll(".lousa-pg")];
  const ativa = () => box.classList.contains("is-apresentacao");
  // turma acompanhando o professor: só a página dele aparece e a navegação fica travada
  const seguindo = () => document.body.classList.contains("seguindo");
  const guia = () => box.querySelector(".lousa-pg.is-guia");
  const irPara = (n, suave = true) => {
    const el = box.querySelector(`.lousa-pg[data-n="${n}"]`);
    if (!el) return;
    if (ativa()) { el.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" }); return; }
    // fora da tela cheia a barra de ferramentas fica grudada no topo: a página começa logo abaixo dela
    const bar = box.querySelector(".lousa-bar");
    const alt = bar && getComputedStyle(bar).position === "sticky" ? bar.getBoundingClientRect().height : 0;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY - alt - 10, behavior: suave ? "smooth" : "auto" });
  };
  // no fim da rolagem, a última página conta como a da tela (ela pode não chegar ao meio)
  const atual = () => {
    if (seguindo() && guia()) return Number(guia().dataset.n);
    const l = paginas();
    if (ativa() && box.scrollTop + box.clientHeight >= box.scrollHeight - 4) return Number(l[l.length - 1]?.dataset.n);
    // a página "da vez" é a primeira que aparece logo abaixo da barra de ferramentas
    const barra = box.querySelector(".lousa-bar")?.getBoundingClientRect().bottom || 0;
    const p = l.find((x) => x.getBoundingClientRect().bottom > Math.max(barra, 0) + 60);
    return p ? Number(p.dataset.n) : lousa.paginaVisivel();
  };
  const numero = () => {
    const l = paginas(), n = atual();
    const total = Number(l[l.length - 1]?.dataset.pos) || l.length;
    if (seguindo()) { // número da página do professor e total real
      $("pg-ir").value = String(lousa.posDe(n)); $("pg-ir").disabled = true;
      $("pg-tot").textContent = `/ ${total}`;
      $("pg-ant").disabled = true; $("pg-prox").disabled = true;
      return;
    }
    $("pg-ir").disabled = false;
    const i = Math.max(0, l.findIndex((x) => Number(x.dataset.n) === n));
    if (document.activeElement !== $("pg-ir")) $("pg-ir").value = String(l[i]?.dataset.pos ?? i + 1);
    $("pg-tot").textContent = `/ ${total}`;
    $("pg-ant").disabled = i <= 0;
    $("pg-prox").disabled = i >= l.length - 1;
  };
  const passo = (d) => {
    if (seguindo()) return;
    const l = paginas(), n = atual();
    const i = l.findIndex((x) => Number(x.dataset.n) === n);
    const alvo = l[Math.min(Math.max(i + d, 0), l.length - 1)];
    if (alvo) irPara(alvo.dataset.n);
  };

  function entrar() {
    const n = lousa.paginaVisivel();
    box.classList.add("is-apresentacao");
    document.body.classList.add("em-apresentacao");
    box.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); // iPhone não deixa: fica em tela cheia "por dentro" da página
    requestAnimationFrame(() => { irPara(n, false); numero(); });
  }
  function sair() {
    if (!ativa()) return;
    const n = lousa.paginaVisivel();
    box.classList.remove("is-apresentacao");
    document.body.classList.remove("em-apresentacao");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    requestAnimationFrame(() => irPara(n, false));
  }

  $("btn-tela").addEventListener("click", entrar);
  // veio de outro Board que estava em tela cheia: continua em tela cheia
  // (o navegador só aceita a tela cheia de verdade depois de um toque; até lá ela ocupa a página)
  try {
    if (sessionStorage.getItem("board_tela") === "1") {
      sessionStorage.removeItem("board_tela");
      entrar();
      document.addEventListener("click", () => { if (ativa() && !document.fullscreenElement) box.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); }, { once: true });
    }
  } catch {}
  $("btn-sair-tela").addEventListener("click", sair);
  // digitar a página e apertar Enter (funciona na tela cheia e fora dela)
  const ir = $("pg-ir");
  ir.addEventListener("focus", () => ir.select());
  ir.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { ir.blur(); numero(); return; }
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (seguindo()) return;
    const l = paginas(), n = parseInt(ir.value, 10);
    const alvo = l.find((x) => Number(x.dataset.pos) === n) || (n > 0 ? l[l.length - 1] : null);
    if (alvo) irPara(alvo.dataset.n);
    else toastPagina();
    ir.blur();
    setTimeout(numero, 400);
  });
  ir.addEventListener("blur", () => setTimeout(numero, 50));
  const toastPagina = () => { ir.classList.add("is-erro"); setTimeout(() => ir.classList.remove("is-erro"), 900); };
  addEventListener("scroll", () => { if (!ativa()) { clearTimeout(t); t = setTimeout(numero, 80); } }, { passive: true });
  requestAnimationFrame(numero);
  $("pg-ant").addEventListener("click", () => passo(-1));
  $("pg-prox").addEventListener("click", () => passo(1));
  // Esc do navegador sai da tela cheia: sai do modo apresentação junto
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) sair(); });
  box.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(numero, 80); }, { passive: true });
  // a página avisa: "vá para a página N" (turma seguindo o professor) e "atualize o número"
  addEventListener("board:ir", (e) => irPara(e.detail, !seguindo() ? false : true));
  addEventListener("board:numero", () => numero());
  addEventListener("keydown", (e) => {
    if (!ativa() || e.target.closest?.("input, textarea, [contenteditable]")) return;
    if (seguindo() && ["ArrowRight", "PageDown", "ArrowDown", "ArrowLeft", "PageUp", "ArrowUp", " "].includes(e.key)) { e.preventDefault(); return; }
    if (["ArrowRight", "PageDown", "ArrowDown"].includes(e.key)) { e.preventDefault(); passo(1); }
    else if (["ArrowLeft", "PageUp", "ArrowUp"].includes(e.key)) { e.preventDefault(); passo(-1); }
    else if (e.key === "Escape") sair();
  });
}

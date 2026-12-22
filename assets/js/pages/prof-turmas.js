// prof-turmas.html: Turmas, em quatro abas (#turmas, #alunos, #solicitacoes, #precadastros).
import { areaProfessor, avisar, confirmarDuasVezes, atualizarContadorSolic, contarSolicitacoes } from "../lib/prof-shell.js";
import {
  salvarTurma, apagarTurma, encerrarTurma, reabrirTurma, listarBiblioteca, listarProgramacao, rotuloTurma, listarDisciplinas, salvarDisciplina, INSTITUICOES, instDaDisciplina, aprovarEm, recusarEm, removerDaTurma, bloquearAluno,
  listarPrecadastros, preCadastrar, apagarPrecadastro,
} from "../lib/prof-dados.js";
import { emailInstitucional, listaDominios } from "../lib/auth.js";
import { DIAS, textoAgenda } from "../lib/agenda.js";
import { esc, icone, dataLonga, avatarHTML } from "../lib/ui.js";

const ABAS = [
  { id: "turmas", rotulo: "Turmas" },
  { id: "alunos", rotulo: "Alunos" },
  { id: "solicitacoes", rotulo: "Solicitações" },
  { id: "precadastros", rotulo: "Pré-cadastros" },
];
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const igual = (a, b) => String(a || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim() === String(b || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

areaProfessor("turmas", async (ctx, main) => {
  let precads = await listarPrecadastros().catch((e) => { console.error(e); return []; });
  const disciplinas = await listarDisciplinas().catch((e) => { console.error(e); return []; });
  const estado = { editando: null, filtroTurma: "", busca: "", filtroPre: "" };

  const abaAtual = () => (ABAS.some((a) => `#${a.id}` === location.hash) ? location.hash.slice(1) : "turmas");
  const solicitacoes = () => ctx.alunos.filter((a) => !a.bloqueado).flatMap((a) => a.pendentes.map((t) => ({ aluno: a, turma: t })));

  const desenhar = () => {
    const aba = abaAtual();
    const nSol = solicitacoes().length;
    atualizarContadorSolic(contarSolicitacoes(ctx.alunos));
    main.innerHTML = `
      <div class="saudacao"><div><h1>Turmas</h1><p>Turmas, acessos e pré-cadastros.</p></div></div>
      <div class="abas-int" role="tablist" aria-label="Seções">
        ${ABAS.map((a) => `<a role="tab" href="#${a.id}" aria-selected="${a.id === aba}"${a.id === aba ? ' aria-current="page"' : ""}>${a.rotulo}${a.id === "solicitacoes" && nSol ? ` <span class="contador">${nSol}</span>` : ""}</a>`).join("")}
      </div>
      <div id="aba-conteudo"></div>`;
    const el = main.querySelector("#aba-conteudo");
    ({ turmas: abaTurmas, alunos: abaAlunos, solicitacoes: abaSolicitacoes, precadastros: abaPrecadastros })[aba](el);
  };
  window.addEventListener("hashchange", desenhar);

  // ======================= TURMAS =======================
  function abaTurmas(el) {
    const t = estado.editando ? ctx.turmas.find((x) => x.id === estado.editando) : null;
    const inst = t?.instituicao || "";
    const outra = inst && !INSTITUICOES.includes(inst);
    const grupos = new Map();
    for (const x of ctx.turmas) { const k = x.instituicao || "Sem instituição"; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(x); }
    const discDe = (id) => disciplinas.find((d) => d.id === id);
    const conta = (id, campo) => ctx.alunos.filter((a) => a[campo].includes(id)).length;
    const formAberto = !!t || estado.novaTurma;
    el.innerHTML = `
      ${formAberto ? "" : `<div class="barra-nova"><button class="btn btn-principal" type="button" id="abrir-nova-turma">${icone("novo")}Nova turma</button></div>`}
      <section class="cartao" aria-labelledby="t-form-turma"${formAberto ? "" : " hidden"}>
        <h2 id="t-form-turma">${t ? "Editar turma" : "Nova turma"}</h2>
        <form class="formulario" id="form-turma" novalidate>
          <div class="campos-2">
            <label class="campo"><span>Instituição</span>
              <select name="instituicao" required>${t ? "" : '<option value="" selected disabled>Escolha a instituição…</option>'}${INSTITUICOES.map((i) => `<option${i === inst ? " selected" : ""}>${i}</option>`).join("")}<option value="__outra"${outra ? " selected" : ""}>Outra</option></select></label>
            <label class="campo" id="campo-outra"${outra ? "" : " hidden"}><span>Nome da instituição</span><input name="outra" maxlength="80" value="${esc(outra ? inst : "")}"></label>
          </div>
          <label class="campo"><span>Disciplina</span>
            <select name="disciplinaId" required></select></label>
          <p class="ajuda" id="ajuda-disc">A turma usa as aulas desta disciplina, que ficam salvas em Minhas disciplinas. Só aparecem as disciplinas da instituição escolhida; para criar uma, vá em <a href="prof-aulas.html">Minhas disciplinas</a>.</p>
          <fieldset class="campo grupo-dias"><legend>Dias e horários das aulas</legend>
            <div class="dias-turma">${DIAS.map(([v, c, nome]) => { const h = t?.agenda?.horarios?.[v] || {}; const on = (t?.agenda?.dias || []).includes(v); return `
              <div class="dia-turma${on ? " ativo" : ""}" data-dia="${v}">
                <label class="check check-simples"><input type="checkbox" name="dia" value="${v}"${on ? " checked" : ""}><span>${c}</span></label>
                <label class="hora-dia"><span class="sr-only">Início na ${nome}</span><input type="time" name="ini-${v}" value="${esc(h.ini || "")}"${on ? "" : " disabled"}></label>
                <span class="ate" aria-hidden="true">às</span>
                <label class="hora-dia"><span class="sr-only">Fim na ${nome}</span><input type="time" name="fim-${v}" value="${esc(h.fim || "")}"${on ? "" : " disabled"}></label>
              </div>`; }).join("")}</div>
          </fieldset>
          <label class="campo"><span>Conteúdo programático desta turma</span>
            <textarea name="programa" rows="7" maxlength="20000" placeholder="Escolha a disciplina: o conteúdo dela vem para cá.">${esc(t?.programa || "")}</textarea>
            <small class="ajuda">Vem da disciplina e fica visível para os alunos da turma. Pode ajustar só para esta turma. <button type="button" class="link-botao" id="recopiar-prog">Copiar de novo da disciplina</button></small></label>
          <label class="campo"><span>Semestre</span><input name="semestre" maxlength="20" value="${esc(t?.semestre || "")}" placeholder="2027.1"></label>
          <label class="check check-simples"><input type="checkbox" name="varias"${t?.nome ? " checked" : ""}><span>Esta disciplina tem mais de uma turma neste semestre</span></label>
          <label class="campo" id="campo-nome"${t?.nome ? "" : " hidden"}><span>Nome desta turma</span><input name="nome" maxlength="80" value="${esc(t?.nome || "")}" placeholder="Turma A, Noite, Manhã…"></label>
          <p class="erro" id="erro" role="alert" hidden></p>
          <div class="acoes" style="margin:0">
            <button class="btn btn-principal" type="submit">${t ? "Salvar alterações" : "Criar turma"}</button>
            <button class="btn btn-gelo" type="button" id="cancelar">Cancelar</button>
          </div>
        </form>
        ${t ? `<div class="zona-perigo">
          <div><p class="ativ-titulo">Apagar esta turma</p>
            <p class="legenda">${conta(t.id, "aprovadas") + conta(t.id, "pendentes") ? `Ela tem ${conta(t.id, "aprovadas") + conta(t.id, "pendentes")} ${conta(t.id, "aprovadas") + conta(t.id, "pendentes") === 1 ? "aluno" : "alunos"}: tire os alunos antes. Para guardar o histórico (notas e presença), use Encerrar.` : "Não tem volta. A biblioteca de aulas da disciplina não é apagada."}</p></div>
          ${conta(t.id, "aprovadas") + conta(t.id, "pendentes") ? "" : `<button class="btn btn-perigo btn-pequeno" type="button" data-apagar="${esc(t.id)}">${icone("lixo")}<span>Apagar turma</span></button>`}
        </div>` : ""}
      </section>
      ${ctx.turmas.length ? [...grupos].map(([g, ts]) => `
        <section class="cartao" aria-label="${esc(g)}">
          <h2>${esc(g)}</h2>
          <ul class="tabela-linhas">${ts.map((x) => `
            <li>
              <div class="tl-principal">
                <p class="ativ-titulo"><a class="turma-link" href="prof-turma.html?id=${encodeURIComponent(x.id)}">${esc(x.disciplina)}</a></p>
                ${x.disciplinaId && discDe(x.disciplinaId) ? "" : '<p class="legenda aviso-disc">⚠ Sem disciplina da biblioteca: toque em Editar e escolha a disciplina.</p>'}
                <p class="legenda">${esc([x.nome, x.semestre].filter(Boolean).join(" · ") || "Turma única")} · ${conta(x.id, "aprovadas")} ${conta(x.id, "aprovadas") === 1 ? "aluno" : "alunos"}${conta(x.id, "pendentes") ? ` · ${conta(x.id, "pendentes")} aguardando` : ""}</p>
                ${x.agenda?.dias?.length ? `<p class="legenda">${icone("calendario")} ${esc(textoAgenda(x.agenda))}</p>` : '<p class="legenda aviso-disc">⚠ Sem dias e horários: toque em Editar para informar.</p>'}
              </div>
              <span class="selo ${x.ativa === false ? "selo-cinza" : "selo-ok"}">${x.ativa === false ? `Encerrada${x.encerrada_em ? ` em ${esc(new Date(x.encerrada_em).toLocaleDateString("pt-BR"))}` : ""}` : "Aberta"}</span>
              <div class="tl-acoes">
                <a class="btn btn-principal btn-pequeno" href="prof-turma.html?id=${encodeURIComponent(x.id)}">Abrir turma</a>
                ${x.ativa === false ? "" : `<button class="btn btn-gelo btn-pequeno" type="button" data-editar="${esc(x.id)}">${icone("lapis")}Editar</button>`}
                ${x.ativa === false ? `<button class="btn btn-gelo btn-pequeno" type="button" data-reabrir="${esc(x.id)}">Reabrir</button>` : `<button class="btn btn-gelo btn-pequeno" type="button" data-encerrar="${esc(x.id)}">Encerrar</button>`}
              </div>
            </li>`).join("")}</ul>
        </section>`).join("") : '<section class="cartao"><p class="vazio">Nenhuma turma ainda. Crie a primeira acima.</p></section>'}`;

    const f = el.querySelector("#form-turma"), erro = el.querySelector("#erro");
    f.instituicao.addEventListener("change", () => { el.querySelector("#campo-outra").hidden = f.instituicao.value !== "__outra"; });
    // disciplinas da instituição escolhida (e as que ainda não têm instituição marcada)
    const pintarDisciplinas = () => {
      const i = f.instituicao.value === "__outra" ? f.outra.value.trim() : f.instituicao.value;
      const daInst = disciplinas.filter((d) => instDaDisciplina(d, ctx.turmas).includes(i));
      const semInst = disciplinas.filter((d) => !instDaDisciplina(d, ctx.turmas).length);
      const atual = f.disciplinaId.value || (t?.disciplinaId && discDe(t.disciplinaId) ? t.disciplinaId : "");
      const opc = (d) => `<option value="${esc(d.id)}"${d.id === atual ? " selected" : ""}>${esc(d.nome)}</option>`;
      f.disciplinaId.innerHTML = !i ? '<option value="">Escolha antes a instituição</option>'
        : !daInst.length && !semInst.length ? `<option value="">Nenhuma disciplina de ${esc(i)}: crie em Minhas disciplinas</option>`
        : `<option value=""${atual ? "" : " selected"} disabled>Escolha a disciplina…</option>${daInst.map(opc).join("")}${semInst.length ? `<optgroup label="Sem instituição marcada">${semInst.map(opc).join("")}</optgroup>` : ""}`;
      if (atual && ![...daInst, ...semInst].some((d) => d.id === atual)) f.disciplinaId.value = "";
      f.disciplinaId.disabled = !i || (!daInst.length && !semInst.length);
    };
    f.instituicao.addEventListener("change", () => { f.disciplinaId.value = ""; pintarDisciplinas(); });
    // dias da semana: marcar o dia libera os horários; o primeiro horário preenchido vale de sugestão para os outros
    f.querySelectorAll("[name=dia]").forEach((c) => c.addEventListener("change", () => {
      const linha = c.closest(".dia-turma"), ini = f[`ini-${c.value}`], fim = f[`fim-${c.value}`];
      linha.classList.toggle("ativo", c.checked); ini.disabled = fim.disabled = !c.checked;
      if (c.checked && !ini.value) {
        const outro = [...f.querySelectorAll("[name=dia]:checked")].map((x) => x.value).find((v) => v !== c.value && f[`ini-${v}`].value);
        if (outro) { ini.value = f[`ini-${outro}`].value; fim.value = f[`fim-${outro}`].value; }
      }
      if (c.checked && !ini.value) ini.focus();
    }));
    f.outra.addEventListener("input", pintarDisciplinas);
    pintarDisciplinas();
    // conteúdo programático: vem da disciplina escolhida (sem apagar o que já foi ajustado)
    let progCopiado = t ? null : "";
    const copiarPrograma = (forcar) => {
      const dd = discDe(f.disciplinaId.value);
      if (!dd) return;
      if (forcar || !f.programa.value.trim() || f.programa.value === progCopiado) { f.programa.value = dd.programa || ""; progCopiado = f.programa.value; }
    };
    f.disciplinaId.addEventListener("change", () => copiarPrograma(false));
    el.querySelector("#recopiar-prog").addEventListener("click", () => {
      if (!discDe(f.disciplinaId.value)) { avisar("Escolha a disciplina primeiro.", "erro"); return; }
      copiarPrograma(true); avisar("Conteúdo copiado da disciplina.");
    });
    f.varias.addEventListener("change", () => { el.querySelector("#campo-nome").hidden = !f.varias.checked; if (f.varias.checked) f.nome.focus(); });
    el.querySelector("#cancelar")?.addEventListener("click", () => { estado.editando = null; estado.novaTurma = false; desenhar(); });
    el.querySelector("#abrir-nova-turma")?.addEventListener("click", () => { estado.novaTurma = true; desenhar(); main.querySelector("[name=instituicao]")?.focus(); });
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault(); erro.hidden = true;
      const instituicao = f.instituicao.value === "__outra" ? f.outra.value.trim() : f.instituicao.value;
      if (!instituicao) { erro.textContent = "Escolha a instituição."; erro.hidden = false; f.instituicao.focus(); return; }
      const discId = f.disciplinaId.value, dd = discDe(discId);
      if (!dd) { erro.textContent = "Escolha a disciplina da turma. Se ela não existe, crie antes em Minhas disciplinas."; erro.hidden = false; f.disciplinaId.focus(); return; }
      const dias = [...f.querySelectorAll("[name=dia]:checked")].map((c) => c.value);
      if (!dias.length) { erro.textContent = "Marque os dias da semana em que a turma tem aula."; erro.hidden = false; f.querySelector("[name=dia]").focus(); return; }
      const semHora = dias.find((v) => !f[`ini-${v}`].value || !f[`fim-${v}`].value);
      if (semHora) { erro.textContent = "Informe o horário de início e de fim de cada dia marcado."; erro.hidden = false; f[`ini-${semHora}`].focus(); return; }
      const ruim = dias.find((v) => f[`fim-${v}`].value <= f[`ini-${v}`].value);
      if (ruim) { erro.textContent = "O fim da aula precisa ser depois do início."; erro.hidden = false; f[`fim-${ruim}`].focus(); return; }
      if (f.programa.value.trim().length < 10) { erro.textContent = dd.programa ? "Escreva o conteúdo programático da turma." : "A disciplina ainda não tem conteúdo programático: escreva aqui ou cadastre em Minhas disciplinas → Editar disciplina."; erro.hidden = false; f.programa.focus(); return; }
      const agenda = { dias, horarios: Object.fromEntries(dias.map((v) => [v, { ini: f[`ini-${v}`].value, fim: f[`fim-${v}`].value }])) };
      if (f.varias.checked && !f.nome.value.trim()) { erro.textContent = "Dê um nome a esta turma (ex.: Turma A) ou desmarque a opção."; erro.hidden = false; f.nome.focus(); return; }
      const discNome = dd.nome;
      // a disciplina passa a constar também nesta instituição
      const insts = instDaDisciplina(dd, ctx.turmas);
      if (!(dd.instituicoes || []).includes(instituicao)) {
        dd.instituicoes = [...new Set([...insts, instituicao])];
        await salvarDisciplina(dd.id, dd, dd).catch((e) => console.error(e));
      }
      const dados = { instituicao, disciplinaId: discId, disciplina: discNome, nome: f.varias.checked ? f.nome.value : "", semestre: f.semestre.value, ativa: t ? t.ativa !== false : true, agenda, programa: f.programa.value, criado_em: t?.criado_em };
      // não cria a mesma turma duas vezes (mesma instituição, disciplina, semestre e nome)
      const repetida = ctx.turmas.find((x) => x.id !== t?.id && x.ativa !== false && igual(x.instituicao, instituicao) && x.disciplinaId === discId && igual(x.semestre, dados.semestre) && igual(x.nome, dados.nome));
      if (repetida) { erro.textContent = `Já existe esta turma (${[instituicao, discNome, dados.nome, dados.semestre].filter((v) => String(v || "").trim()).join(" · ")}). Para outra turma da mesma disciplina no semestre, marque "Esta disciplina tem mais de uma turma" e dê um nome.`; erro.hidden = false; return; }
      const btnSalvar = f.querySelector("[type=submit]");
      if (btnSalvar.disabled) return; // já está salvando
      btnSalvar.disabled = true; const rotuloBtn = btnSalvar.textContent; btnSalvar.textContent = "Salvando…";
      try {
        const id = await salvarTurma(t?.id, dados);
        const salva = { id, ...dados, instituicao: dados.instituicao.trim(), disciplina: dados.disciplina.trim(), nome: dados.nome.trim(), semestre: dados.semestre.trim() };
        if (t) Object.assign(t, salva); else ctx.turmas.push(salva);
        estado.editando = null; estado.novaTurma = false; avisar(t ? "Turma atualizada." : "Turma criada."); desenhar();
      } catch (e) { console.error(e); erro.textContent = "Não foi possível salvar. Tente de novo."; erro.hidden = false; btnSalvar.disabled = false; btnSalvar.textContent = rotuloBtn; }
    });
    el.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => { estado.editando = b.dataset.editar; desenhar(); main.querySelector("#t-form-turma").scrollIntoView({ behavior: "smooth" }); }));
    // encerrar: guarda o registro do semestre (disciplina, conteúdo e aulas como estão hoje)
    el.querySelectorAll("[data-encerrar]").forEach((b) => confirmarDuasVezes(b, async () => {
      const x = ctx.turmas.find((y) => y.id === b.dataset.encerrar);
      const [biblioteca, programacao] = await Promise.all([listarBiblioteca(), listarProgramacao()]);
      const dd = discDe(x.disciplinaId);
      const aulas = biblioteca.filter((a) => programacao.some((p) => p.turma === x.id && p.aula === a.id)).sort((a, c) => (a.numero ?? 0) - (c.numero ?? 0));
      await encerrarTurma(x, { disciplina: dd, aulas, programacao });
      avisar("Turma encerrada. A disciplina, o conteúdo e as aulas ficaram registrados como estavam."); desenhar();
    }, "Toque de novo para encerrar"));
    el.querySelectorAll("[data-reabrir]").forEach((b) => confirmarDuasVezes(b, async () => {
      const x = ctx.turmas.find((y) => y.id === b.dataset.reabrir);
      await reabrirTurma(x);
      avisar("Turma reaberta: volta a seguir a biblioteca da disciplina."); desenhar();
    }, "Toque de novo para reabrir"));
    el.querySelectorAll("[data-apagar]").forEach((b) => confirmarDuasVezes(b, async () => {
      await apagarTurma(b.dataset.apagar);
      ctx.turmas.splice(ctx.turmas.findIndex((y) => y.id === b.dataset.apagar), 1);
      avisar("Turma apagada."); desenhar();
    }));
  }

  // ======================= ALUNOS =======================
  function abaAlunos(el) {
    const termo = norm(estado.busca);
    const lista = ctx.alunos
      .filter((a) => a.aprovadas.length || a.bloqueado)
      .filter((a) => !estado.filtroTurma || a.aprovadas.includes(estado.filtroTurma))
      .filter((a) => !termo || norm([a.nome, a.email, a.matricula, a.curso].join(" ")).includes(termo));
    el.innerHTML = `
      <div class="barra-filtros">
        ${seletorTurma("filtro-turma", estado.filtroTurma, "Todas as turmas")}
        <label class="busca"><span class="sr-only">Buscar aluno</span>${icone("busca")}<input type="search" id="busca-aluno" placeholder="Nome, e-mail ou matrícula" value="${esc(estado.busca)}"></label>
      </div>
      <p class="legenda">${lista.length} ${lista.length === 1 ? "aluno" : "alunos"}</p>
      ${lista.length ? `<ul class="lista-alunos">${lista.map((a) => {
        const livres = ctx.turmas.filter((t) => !a.aprovadas.includes(t.id));
        return `<li class="cartao aluno-item">
          <div class="aluno-cab">
            ${avatarHTML(a, null, "avatar-lista")}
            <div class="tl-principal">
              <p class="ativ-titulo">${esc(a.nome)} ${a.bloqueado ? '<span class="selo selo-atraso">Acesso suspenso</span>' : ""}</p>
              <p class="legenda">${esc(a.email)}${a.matricula ? ` · Matrícula ${esc(a.matricula)}` : ""}</p>
            </div>
          </div>
          <div class="chips-turmas">${a.aprovadas.map((t) => `<span class="chip-rem">${esc(rotuloTurma(ctx.turmaDe(t)))}<button type="button" data-remover="${esc(a.id)}|${esc(t)}" aria-label="Tirar de ${esc(rotuloTurma(ctx.turmaDe(t)))}">${icone("x")}</button></span>`).join("")}
            ${a.pendentes.map((t) => `<span class="selo selo-aviso">${esc(rotuloTurma(ctx.turmaDe(t)))}: aguardando</span>`).join("")}</div>
          <details class="aluno-detalhes"><summary>Dados e acesso</summary>
            <dl class="dados">
              <div><dt>Nascimento</dt><dd>${a.nascimento ? esc(`${dataLonga(a.nascimento)} de ${a.nascimento.slice(0, 4)}`) : "—"}</dd></div>
              <div><dt>Curso</dt><dd>${esc(a.curso || "—")}</dd></div>
              <div><dt>Telefone</dt><dd>${a.telefone ? `<a href="https://wa.me/55${esc(String(a.telefone).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""))}" target="_blank" rel="noopener">${esc(a.telefone)}</a>` : "—"}</dd></div>
            </dl>
            <div class="pedir-linha">
              ${livres.length ? `<select data-incluir-sel="${esc(a.id)}" aria-label="Incluir em outra turma"><option value="">Incluir em outra turma</option>${livres.map((t) => `<option value="${esc(t.id)}">${esc(rotuloTurma(t))}</option>`).join("")}</select>
              <button class="btn btn-gelo btn-pequeno" type="button" data-incluir="${esc(a.id)}">Incluir</button>` : ""}
              <button class="btn ${a.bloqueado ? "btn-gelo" : "btn-perigo"} btn-pequeno" type="button" data-bloquear="${esc(a.id)}">${icone("bloquear")}${a.bloqueado ? "Liberar acesso" : "Suspender acesso"}</button>
            </div>
          </details>
        </li>`;
      }).join("")}</ul>` : '<section class="cartao"><p class="vazio">Nenhum aluno encontrado.</p></section>'}`;
    el.querySelector("#filtro-turma").addEventListener("change", (e) => { estado.filtroTurma = e.target.value; desenhar(); });
    const busca = el.querySelector("#busca-aluno");
    let t0; busca.addEventListener("input", () => { clearTimeout(t0); t0 = setTimeout(() => { estado.busca = busca.value; desenhar(); const b = main.querySelector("#busca-aluno"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250); });
    el.querySelectorAll("[data-remover]").forEach((b) => confirmarDuasVezes(b, async () => {
      const [uid, t] = b.dataset.remover.split("|");
      await removerDaTurma(ctx.alunos.find((a) => a.id === uid), t); avisar("Aluno retirado da turma."); desenhar();
    }, "Tirar?"));
    el.querySelectorAll("[data-incluir]").forEach((b) => b.addEventListener("click", async () => {
      const uid = b.dataset.incluir, t = el.querySelector(`[data-incluir-sel="${CSS.escape(uid)}"]`).value;
      if (!t) return;
      try { await aprovarEm(ctx.alunos.find((a) => a.id === uid), t); avisar("Aluno incluído na turma."); desenhar(); }
      catch (e) { console.error(e); avisar("Não foi possível salvar.", "erro"); }
    }));
    el.querySelectorAll("[data-bloquear]").forEach((b) => b.addEventListener("click", async () => {
      const a = ctx.alunos.find((x) => x.id === b.dataset.bloquear);
      try { await bloquearAluno(a, !a.bloqueado); avisar(a.bloqueado ? "Acesso suspenso." : "Acesso liberado."); desenhar(); }
      catch (e) { console.error(e); avisar("Não foi possível salvar.", "erro"); }
    }));
  }

  // ======================= SOLICITAÇÕES =======================
  function abaSolicitacoes(el) {
    const todas = solicitacoes().filter((s) => !estado.filtroTurma || s.turma === estado.filtroTurma);
    el.innerHTML = `
      <div class="barra-filtros">${seletorTurma("filtro-turma", estado.filtroTurma, "Todas as turmas")}</div>
      ${todas.length ? `
        <div class="barra-lote">
          <label class="check check-simples"><input type="checkbox" id="sel-todas"><span>Selecionar todas (${todas.length})</span></label>
          <button class="btn btn-principal btn-pequeno" type="button" id="lote-aprovar" disabled>Aprovar selecionadas</button>
          <button class="btn btn-gelo btn-pequeno" type="button" id="lote-recusar" disabled>Recusar selecionadas</button>
        </div>
        <ul class="lista-alunos">${todas.map(({ aluno: a, turma }) => `
          <li class="cartao aluno-item solic">
            <label class="sel-solic"><input type="checkbox" class="sel" value="${esc(a.id)}|${esc(turma)}"><span class="sr-only">Selecionar ${esc(a.nome)}</span></label>
            ${avatarHTML(a, null, "avatar-lista")}
            <div class="tl-principal">
              <p class="ativ-titulo">${esc(a.nome)}</p>
              <p class="legenda">${esc(rotuloTurma(ctx.turmaDe(turma)))}</p>
              <p class="legenda">${esc([a.email, a.matricula ? `Matrícula ${a.matricula}` : "", a.curso].filter(Boolean).join(" · "))}</p>
            </div>
            <div class="tl-acoes">
              <button class="btn btn-principal btn-pequeno" type="button" data-aprovar="${esc(a.id)}|${esc(turma)}">Aprovar</button>
              <button class="btn btn-gelo btn-pequeno" type="button" data-recusar="${esc(a.id)}|${esc(turma)}">Recusar</button>
            </div>
          </li>`).join("")}</ul>` : '<section class="cartao"><p class="vazio">Nenhuma solicitação pendente.</p></section>'}`;
    el.querySelector("#filtro-turma").addEventListener("change", (e) => { estado.filtroTurma = e.target.value; desenhar(); });
    const sels = [...el.querySelectorAll(".sel")], todasCb = el.querySelector("#sel-todas");
    const atualizarLote = () => { const n = sels.filter((s) => s.checked).length; el.querySelector("#lote-aprovar") && (el.querySelector("#lote-aprovar").disabled = !n); el.querySelector("#lote-recusar") && (el.querySelector("#lote-recusar").disabled = !n); };
    todasCb?.addEventListener("change", () => { sels.forEach((s) => { s.checked = todasCb.checked; }); atualizarLote(); });
    sels.forEach((s) => s.addEventListener("change", atualizarLote));
    const agir = async (pares, aprovar) => {
      const porAluno = new Map();
      pares.forEach((p) => { const [uid, t] = p.split("|"); if (!porAluno.has(uid)) porAluno.set(uid, []); porAluno.get(uid).push(t); });
      try {
        for (const [uid, ts] of porAluno) { const a = ctx.alunos.find((x) => x.id === uid); await (aprovar ? aprovarEm(a, ts) : recusarEm(a, ts)); }
        avisar(aprovar ? `${pares.length} ${pares.length === 1 ? "acesso aprovado" : "acessos aprovados"}.` : `${pares.length} ${pares.length === 1 ? "pedido recusado" : "pedidos recusados"}.`);
      } catch (e) { console.error(e); avisar("Algumas não foram salvas. Tente de novo.", "erro"); }
      desenhar();
    };
    el.querySelector("#lote-aprovar")?.addEventListener("click", () => agir(sels.filter((s) => s.checked).map((s) => s.value), true));
    el.querySelector("#lote-recusar")?.addEventListener("click", () => agir(sels.filter((s) => s.checked).map((s) => s.value), false));
    el.querySelectorAll("[data-aprovar]").forEach((b) => b.addEventListener("click", () => { b.disabled = true; agir([b.dataset.aprovar], true); }));
    el.querySelectorAll("[data-recusar]").forEach((b) => b.addEventListener("click", () => { b.disabled = true; agir([b.dataset.recusar], false); }));
  }

  // ======================= PRÉ-CADASTROS =======================
  function abaPrecadastros(el) {
    const vis = precads.filter((p) => !estado.filtroPre || (estado.filtroPre === "ativado") === (p.status === "ativado"));
    const nAg = precads.filter((p) => p.status !== "ativado").length;
    el.innerHTML = `
      <section class="cartao" aria-labelledby="t-pre">
        <h2 id="t-pre">Pré-cadastrar alunos</h2>
        <p class="legenda" style="margin-bottom:12px">Quem entrar com o Google usando exatamente um destes e-mails é liberado na hora nas turmas indicadas. Só e-mails ${esc(listaDominios())}.</p>
        <form class="formulario" id="form-pre" novalidate>
          <fieldset class="campo"><legend>Turmas</legend>
            ${ctx.turmas.length ? `<div class="checks checks-grade">${ctx.turmas.map((t) => `<label class="check"><input type="checkbox" name="turmas" value="${esc(t.id)}"><span><strong>${esc(t.disciplina)}</strong><small>${esc([t.instituicao, t.nome, t.semestre].filter(Boolean).join(" · "))}</small></span></label>`).join("")}</div>`
              : '<p class="legenda">Crie uma turma primeiro, na aba Turmas.</p>'}
          </fieldset>
          <label class="campo"><span>E-mails</span>
            <textarea name="emails" rows="6" placeholder="ana.souza@id.uff.br&#10;joao.lima@id.uff.br; João Lima&#10;maria@isecensa.edu.br, Maria Costa"></textarea></label>
          <p class="ajuda">Um por linha. Pode pôr o nome depois de vírgula ou ponto e vírgula.</p>
          <div class="pedir-linha">
            <label class="btn btn-gelo btn-pequeno">${icone("upload")}Importar planilha (CSV)<input type="file" id="arquivo-csv" accept=".csv,.tsv,.txt,text/csv" class="sr-only"></label>
            <span class="legenda">Colunas: e-mail, nome e, se quiser, turma. No Excel ou Google Planilhas: Arquivo → Baixar/Salvar como → CSV.</span>
          </div>
          <div id="previa"></div>
          <p class="erro" id="erro" role="alert" hidden></p>
          <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit" id="btn-pre">Conferir e-mails</button></div>
        </form>
      </section>
      <section class="cartao" aria-labelledby="t-lista-pre">
        <div class="cartao-topo"><h2 id="t-lista-pre">Pré-cadastros</h2>
          <select id="filtro-pre" aria-label="Filtrar pré-cadastros"><option value="">Todos (${precads.length})</option><option value="aguardando"${estado.filtroPre === "aguardando" ? " selected" : ""}>Aguardando primeiro acesso (${nAg})</option><option value="ativado"${estado.filtroPre === "ativado" ? " selected" : ""}>Ativados (${precads.length - nAg})</option></select></div>
        ${vis.length ? `<ul class="tabela-linhas">${vis.map((p) => `
          <li>
            <div class="tl-principal"><p class="ativ-titulo">${esc(p.email)}</p><p class="legenda">${esc([p.nome, (p.turmas || []).map((t) => rotuloTurma(ctx.turmaDe(t))).join(" | ")].filter(Boolean).join(" · "))}</p></div>
            <span class="selo ${p.status === "ativado" ? "selo-ok" : "selo-aviso"}">${p.status === "ativado" ? "Ativado" : "Aguardando primeiro acesso"}</span>
            <div class="tl-acoes"><button class="btn btn-perigo btn-pequeno" type="button" data-apagar-pre="${esc(p.id)}">${icone("lixo")}<span>Apagar</span></button></div>
          </li>`).join("")}</ul>` : '<p class="vazio">Nenhum pré-cadastro.</p>'}
      </section>`;

    const f = el.querySelector("#form-pre"), erro = el.querySelector("#erro"), previa = el.querySelector("#previa"), btn = el.querySelector("#btn-pre");
    let linhasCSV = null, pronto = null;
    el.querySelector("#filtro-pre").addEventListener("change", (e) => { estado.filtroPre = e.target.value; desenhar(); });
    el.querySelectorAll("[data-apagar-pre]").forEach((b) => confirmarDuasVezes(b, async () => {
      await apagarPrecadastro(b.dataset.apagarPre); precads = precads.filter((p) => p.id !== b.dataset.apagarPre); avisar("Pré-cadastro apagado."); desenhar();
    }));
    el.querySelector("#arquivo-csv").addEventListener("change", async (ev) => {
      const arq = ev.target.files?.[0]; if (!arq) return;
      try { linhasCSV = lerCSV(await arq.text()); f.emails.value = ""; conferir(); }
      catch (e) { console.error(e); erro.textContent = "Não foi possível ler o arquivo. Salve a planilha como CSV e tente de novo."; erro.hidden = false; }
    });
    f.emails.addEventListener("input", () => { linhasCSV = null; pronto = null; previa.innerHTML = ""; btn.textContent = "Conferir e-mails"; });
    f.querySelectorAll("input[name=turmas]").forEach((c) => c.addEventListener("change", () => { if (pronto) conferir(); }));

    function conferir() {
      erro.hidden = true;
      const marcadas = [...f.querySelectorAll("input[name=turmas]:checked")].map((c) => c.value);
      const linhas = linhasCSV || f.emails.value.split(/\n/).map((l) => l.split(/[;,\t]/).map((x) => x.trim()));
      const vistos = new Set();
      const itens = linhas.filter((l) => l[0]).map(([email, nome = "", turmaTxt = ""]) => {
        const e = email.toLowerCase().replace(/^<|>$/g, "");
        let turmas = marcadas, motivo = "";
        if (turmaTxt) {
          const achou = ctx.turmas.find((t) => t.id === turmaTxt || norm(rotuloTurma(t)) === norm(turmaTxt) || norm(`${t.disciplina} ${t.nome}`) === norm(turmaTxt) || (t.nome && norm(t.nome) === norm(turmaTxt)) || norm(t.disciplina) === norm(turmaTxt));
          if (achou) turmas = [achou.id]; else motivo = `turma "${turmaTxt}" não encontrada`;
        }
        if (/^e-?mail$/i.test(e)) return null; // cabeçalho da planilha
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) motivo = "e-mail inválido";
        else if (!emailInstitucional(e)) motivo = "domínio não aceito";
        else if (vistos.has(e)) motivo = "repetido";
        else if (!turmas.length && !motivo) motivo = "sem turma";
        vistos.add(e);
        const jaAluno = ctx.alunos.some((a) => String(a.email).toLowerCase() === e);
        return { email: e, nome, turmas, motivo, jaAluno };
      }).filter(Boolean);
      const ok = itens.filter((i) => !i.motivo);
      if (!itens.length) { erro.textContent = "Cole pelo menos um e-mail ou importe uma planilha."; erro.hidden = false; return; }
      previa.innerHTML = `<div class="previa"><p class="ativ-titulo">${ok.length} de ${itens.length} prontos para pré-cadastrar</p>
        <ul class="tabela-linhas compacta">${itens.map((i) => `<li><div class="tl-principal"><p>${esc(i.email)}${i.nome ? ` · ${esc(i.nome)}` : ""}</p>
          <p class="legenda">${i.motivo ? "" : esc(i.turmas.map((t) => rotuloTurma(ctx.turmaDe(t))).join(" | "))}</p></div>
          <span class="selo ${i.motivo ? "selo-atraso" : i.jaAluno ? "selo-gelo" : "selo-ok"}">${i.motivo ? esc(i.motivo) : i.jaAluno ? "já cadastrado: aprova na hora" : "ok"}</span></li>`).join("")}</ul></div>`;
      pronto = ok;
      btn.textContent = ok.length ? `Pré-cadastrar ${ok.length} ${ok.length === 1 ? "e-mail" : "e-mails"}` : "Conferir e-mails";
      if (!ok.length && !marcadas.length) { erro.textContent = "Marque a turma (ou inclua a coluna turma na planilha)."; erro.hidden = false; }
    }

    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!pronto?.length) { conferir(); return; }
      btn.disabled = true; btn.textContent = "Salvando…";
      let feitos = 0, falhas = 0;
      for (const i of pronto) {
        try { const p = await preCadastrar(i, ctx.alunos, precads); precads = [...precads.filter((x) => x.id !== p.id), p]; feitos++; }
        catch (e) { console.error(e); falhas++; }
      }
      precads.sort((a, b) => a.email.localeCompare(b.email));
      avisar(falhas ? `${feitos} salvos, ${falhas} com erro.` : `${feitos} ${feitos === 1 ? "e-mail pré-cadastrado" : "e-mails pré-cadastrados"}.`, falhas ? "erro" : "ok");
      desenhar();
    });
  }

  function seletorTurma(id, valor, todas) {
    return `<label class="campo-inline"><span class="sr-only">Turma</span><select id="${id}"><option value="">${todas}</option>${ctx.turmas.map((t) => `<option value="${esc(t.id)}"${t.id === valor ? " selected" : ""}>${esc(rotuloTurma(t))}</option>`).join("")}</select></label>`;
  }

  desenhar();
});

/** CSV simples: separador , ; ou tab; aspas opcionais. Devolve [[email, nome, turma], …]. */
function lerCSV(texto) {
  const linhas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!linhas.length) return [];
  const sep = [";", "\t", ","].map((s) => [s, linhas[0].split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const celulas = (l) => { const out = []; let cur = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur.trim()); cur = ""; } else cur += ch; } out.push(cur.trim()); return out; };
  const tab = linhas.map(celulas);
  const cab = tab[0].map(norm);
  const iEmail = cab.findIndex((c) => /e-?mail/.test(c)), iNome = cab.findIndex((c) => /nome/.test(c)), iTurma = cab.findIndex((c) => /turma|disciplina/.test(c));
  if (iEmail >= 0) return tab.slice(1).map((r) => [r[iEmail] || "", iNome >= 0 ? r[iNome] || "" : "", iTurma >= 0 ? r[iTurma] || "" : ""]);
  return tab.map((r) => [r[0] || "", r[1] || "", r[2] || ""]);
}

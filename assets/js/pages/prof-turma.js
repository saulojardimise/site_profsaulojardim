// prof-turma.html?id=…: a página de UMA turma, em quatro abas:
// #aulas (programação da turma + nova aula), #alunos (matriculados, presença, solicitações),
// #atividades (atividades, entregas e notas) e #avisos. Exporta a planilha da turma (CSV).
import { areaProfessor, avisar, confirmarDuasVezes, atualizarContadorSolic, contarSolicitacoes } from "../lib/prof-shell.js";
import {
  listarDisciplinas, salvarTurma, listarBiblioteca, listarProgramacao, salvarProgramacao, listarListas, listarProgresso, notasDaTurma,
  atividadesDaTurma, idNota, lerHistorico, aprovarEm, recusarEm, removerDaTurma, listarAvisos, publicarAviso, apagarAviso, frequenciaDaTurma,
} from "../lib/prof-dados.js";
import { mesclar, idProgramacao, linkFolha } from "../lib/programacao.js";
import { montarEditorAula } from "../lib/editor-aula.js";
import { montarProgramacao } from "../lib/prog-turma.js";
import { textoAgenda as diasTexto } from "../lib/agenda.js";
import { esc, icone, avatarHTML, formatarNota, dataCurta, dataRelativa, partesAviso } from "../lib/ui.js";

const ABAS = [
  { id: "aulas", rotulo: "Aulas" }, { id: "alunos", rotulo: "Alunos" },
  { id: "atividades", rotulo: "Atividades e notas" }, { id: "avisos", rotulo: "Avisos" },
];
const wa = (tel) => `https://wa.me/55${String(tel).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "")}`;

areaProfessor("turmas", async (ctx, main) => {
  const id = new URLSearchParams(location.search).get("id") || "";
  const t = ctx.turmaDe(id);
  if (!t) {
    main.innerHTML = `<div class="saudacao"><div><h1>Turma não encontrada</h1><p>Ela pode ter sido apagada.</p></div></div>
      <p><a class="btn btn-gelo" href="prof-turmas.html">${icone("voltar")}Turmas e alunos</a></p>`;
    return;
  }
  const [disciplinas, biblioteca, programacao, listas, progresso, avisos] = await Promise.all([
    listarDisciplinas(), listarBiblioteca(), listarProgramacao(), listarListas(), listarProgresso(), listarAvisos(),
  ]);
  let notas = [], frequencia = [];
  const recarregarNotas = async () => {
    [notas, frequencia] = await Promise.all([notasDaTurma(t.id).catch(() => []), frequenciaDaTurma(t.id).catch(() => [])]);
  };
  await recarregarNotas();
  // turma encerrada: tudo vem do registro do semestre e não muda mais
  const hist = t.ativa === false ? await lerHistorico(t.id).catch(() => null) : null;
  const disc = disciplinas.find((d) => d.id === t.disciplinaId) || null;
  const nomeDisc = hist?.disciplina.nome || t.disciplina || disc?.nome || "";
  let programa = hist ? hist.programa : t.programa || "";
  // turma em andamento sem conteúdo: traz o da disciplina
  if (!hist && t.ativa !== false && !programa.trim() && disc?.programa) {
    try { t.programa = disc.programa; await salvarTurma(t.id, t); programa = t.programa; setTimeout(() => avisar("Conteúdo programático copiado da disciplina."), 300); }
    catch (e) { console.error(e); t.programa = ""; }
  }
  const estado = { editando: null };

  // ---------- dados derivados ----------
  const aulasDisc = () => biblioteca.filter((a) => disc && a.disciplinaId === disc.id).sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0));
  const aulasTurma = () => (hist
    ? hist.aulas.map((a) => mesclar({ ...a, disciplinaId: hist.disciplina.id, disciplina: hist.disciplina.nome }, { turma: t.id, aula: a.id, status: a.liberada ? "liberada" : "oculta", folha: a.folha, folhaMaterial: a.folhaMaterial }))
    : programacao.filter((p) => p.turma === t.id)
      .map((p) => { const a = biblioteca.find((x) => x.id === p.aula); return a ? mesclar(a, p) : null; }).filter(Boolean));
  const alunos = () => ctx.alunos.filter((a) => a.aprovadas.includes(t.id)).sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
  const pendentes = () => ctx.alunos.filter((a) => !a.bloqueado && a.pendentes.includes(t.id));
  const atividades = () => atividadesDaTurma(t.id, aulasTurma(), listas);
  const nota = (uid, atId) => notas.find((n) => n.aluno === uid && n.atividadeId === atId)?.valor;
  const media = (uid) => {
    const v = atividades().map((at) => nota(uid, at.id)).filter((x) => typeof x === "number");
    return v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : null;
  };
  // frequência: aulas com Board em que alguém da turma abriu = aulas realizadas
  const folhaAula = (folha) => programacao.find((p) => p.turma === t.id && p.folha === folha);
  const aulasRealizadas = () => [...new Set(frequencia.map((f) => f.folha))].filter(folhaAula);
  const presencas = (uid) => new Set(frequencia.filter((f) => f.aluno === uid && folhaAula(f.folha)).map((f) => f.folha)).size;
  const vistas = (uid) => { const v = progresso[uid]?.aulasVistas || {}; return aulasTurma().filter((a) => a.status === "publicada" && v[a.id]).length; };
  const feitas = (uid) => { const f = progresso[uid]?.feitas || {}; return atividades().filter((at) => f[at.id]).length; };

  const rotulo = [t.instituicao, t.nome, t.semestre].filter(Boolean).join(" · ");
  const abaAtual = () => (ABAS.some((a) => `#${a.id}` === location.hash) ? location.hash.slice(1) : "aulas");

  const desenhar = () => {
    const aba = abaAtual();
    const nPend = pendentes().length;
    atualizarContadorSolic(contarSolicitacoes(ctx.alunos));
    const lib = aulasTurma().filter((a) => a.status === "publicada").length;
    main.innerHTML = `
      <p style="margin-bottom:12px"><a class="btn btn-gelo btn-pequeno" href="prof-turmas.html">${icone("voltar")}Turmas e alunos</a></p>
      <div class="saudacao cab-turma"><div>
          <h1>${esc(nomeDisc)}</h1>
          <p class="insts-disc"><span class="tag-inst">${esc(t.instituicao || "—")}</span>${t.nome ? `<span class="tag-inst">${esc(t.nome)}</span>` : ""}${t.semestre ? `<span class="tag-inst">${esc(t.semestre)}</span>` : ""}<span class="selo ${t.ativa === false ? "selo-cinza" : "selo-ok"}">${t.ativa === false ? `Encerrada${t.encerrada_em ? ` em ${esc(new Date(t.encerrada_em).toLocaleDateString("pt-BR"))}` : ""}` : "Aberta"}</span></p>
          <p>${alunos().length} ${alunos().length === 1 ? "aluno" : "alunos"} · ${lib} de ${hist ? hist.aulas.length : aulasDisc().length} aulas liberadas${t.agenda?.dias?.length ? ` · ${esc(diasTexto(t.agenda))}` : ""}</p>
        </div>
        <div class="acoes" style="margin:0">
          <button class="btn btn-gelo btn-pequeno" type="button" id="exportar">${icone("download")}Exportar planilha</button>
        </div></div>
      ${hist ? `<section class="cartao aviso-caixa"><p><strong>Turma encerrada.</strong> A disciplina, o conteúdo programático e as aulas estão registrados como estavam no fim do semestre: mudanças na biblioteca não afetam esta turma.</p></section>`
        : t.ativa === false ? `<section class="cartao aviso-caixa"><p><strong>Turma encerrada antes do registro do semestre.</strong> Para guardar o registro, reabra e encerre de novo em Turmas e alunos.</p></section>` : ""}
      <details class="cartao bloco-programa"${programa ? "" : " open"}><summary>Conteúdo programático</summary>
        ${programa ? `<div class="programa-texto">${esc(programa)}</div>` : `<p class="legenda" style="margin-top:12px">Ainda não informado.${hist ? "" : disc ? " Escreva o conteúdo da disciplina em Aulas e materiais → Editar disciplina." : ""}</p>`}
        ${!hist && t.ativa !== false && disc?.programa && disc.programa !== programa ? `<p style="margin-top:12px"><button class="btn btn-gelo btn-pequeno" type="button" id="copiar-prog">Copiar de novo da disciplina</button> <span class="legenda">O da disciplina está diferente do desta turma.</span></p>` : ""}</details>
      ${disc || hist ? "" : `<section class="cartao aviso-caixa"><p><strong>Esta turma não está ligada a uma disciplina da biblioteca.</strong> Em <a href="prof-turmas.html#turmas">Turmas e alunos</a>, toque em Editar nesta turma e escolha a disciplina.</p></section>`}
      <div class="abas-int" role="tablist" aria-label="Seções da turma">
        ${ABAS.map((a) => `<a role="tab" href="#${a.id}" aria-selected="${a.id === aba}"${a.id === aba ? ' aria-current="page"' : ""}>${a.rotulo}${a.id === "alunos" && nPend ? ` <span class="contador">${nPend}</span>` : ""}</a>`).join("")}
      </div>
      <div id="aba-conteudo" class="aba-pilha"></div>`;
    main.querySelector("#exportar").addEventListener("click", exportar);
    main.querySelector("#copiar-prog")?.addEventListener("click", async (ev) => {
      ev.currentTarget.disabled = true;
      try { t.programa = disc.programa; await salvarTurma(t.id, t); programa = t.programa; avisar("Conteúdo programático copiado da disciplina."); desenhar(); }
      catch (e) { console.error(e); avisar("Não foi possível salvar.", "erro"); ev.currentTarget.disabled = false; }
    });
    const el = main.querySelector("#aba-conteudo");
    ({ aulas: abaAulas, alunos: abaAlunos, atividades: abaAtividades, avisos: abaAvisos })[aba](el);
  };
  window.addEventListener("hashchange", () => { estado.editando = null; desenhar(); });

  // =================== AULAS ===================
  function abaAulas(el) {
    if (hist) { // encerrada: só leitura
      el.innerHTML = hist.aulas.length ? `<ul class="lista-alunos">${hist.aulas.map((a) => `<li class="cartao prog-item${a.liberada ? " liberada" : ""}">
          <span class="mini-capa mini-capa-vazia" aria-hidden="true"><small>Aula</small>${esc(String(a.numero ?? "").padStart(2, "0"))}</span>
          <div class="prog-corpo"><p class="ativ-titulo">Aula ${esc(a.numero ?? "")} · ${esc(a.titulo)}</p>
            <p class="legenda">${a.liberada ? "Foi liberada para a turma" : "Não foi liberada"}${a.materiais.length ? ` · ${a.materiais.length} ${a.materiais.length === 1 ? "material" : "materiais"}` : ""}</p>
            <div class="prog-botoes">
              ${a.folha ? `<a class="btn btn-gelo btn-pequeno" href="${esc(linkFolha(a.folha))}" target="_blank" rel="noopener">${icone("play")}Board da turma</a>` : ""}
              <a class="btn btn-gelo btn-pequeno" href="aula.html?id=${encodeURIComponent(a.id)}&t=${encodeURIComponent(t.id)}" target="_blank" rel="noopener">${icone("olho")}Ver como aluno</a>
            </div></div>
          <span class="selo ${a.liberada ? "selo-ok" : "selo-cinza"}">${a.liberada ? "Liberada" : "Oculta"}</span>
        </li>`).join("")}</ul>` : '<section class="cartao"><p class="vazio">Nenhuma aula registrada.</p></section>';
      return;
    }
    if (!disc) { el.innerHTML = '<section class="cartao"><p class="vazio">Ligue a turma a uma disciplina para montar as aulas.</p></section>'; return; }
    el.innerHTML = `
      <div class="barra-nova"><button class="btn btn-principal" type="button" id="nova-aula">${icone("novo")}Nova aula</button></div>
      <div id="editor-aula"></div>
      <div id="prog-lista"></div>`;
    const abrir = (aula) => {
      estado.editando = aula?.id || "nova";
      montarEditorAula(el.querySelector("#editor-aula"), {
        aula, disciplina: disc, programacao, turma: {},
        numero: Math.max(0, ...aulasDisc().map((x) => Number(x.numero) || 0)) + 1,
        emUso: (mat, aulaId) => biblioteca.some((x) => x.id !== aulaId && x.board?.material === mat),
        aoCancelar: () => { estado.editando = null; desenhar(); },
        aoSalvar: async (salva, extra) => {
          const ant = biblioteca.find((x) => x.id === salva.id);
          if (ant) Object.assign(ant, salva); else biblioteca.push(salva);
          if (extra) { // nova aula: já entra na programação desta turma
            const p = { turma: t.id, aula: salva.id, disciplinaId: disc.id, status: extra.liberar ? "liberada" : "oculta", prazos: {} };
            await salvarProgramacao(p);
            programacao.push({ ...p, id: idProgramacao(t.id, salva.id) });
          }
          estado.editando = null;
          avisar(ant ? "Aula salva." : extra?.liberar ? "Aula criada e liberada para a turma." : "Aula criada. Ela está oculta até você liberar.");
          desenhar();
        },
      });
      el.querySelector("#nova-aula").hidden = true;
    };
    el.querySelector("#nova-aula").addEventListener("click", () => abrir(null));
    montarProgramacao(el.querySelector("#prog-lista"), { t, lista: aulasDisc(), programacao, aoMudar: desenhar, aoEditar: abrir });
  }

  // =================== ALUNOS ===================
  function abaAlunos(el) {
    const lista = alunos(), pend = pendentes(), realizadas = aulasRealizadas().length;
    el.innerHTML = `
      ${pend.length ? `<section class="cartao" aria-labelledby="t-pend"><h2 id="t-pend">Pedidos de acesso (${pend.length})</h2>
        <ul class="tabela-linhas">${pend.map((a) => `<li>
          ${avatarHTML(a, null, "avatar-lista")}
          <div class="tl-principal"><p class="ativ-titulo">${esc(a.nome)}</p><p class="legenda">${esc(a.email)}${a.matricula ? ` · Matrícula ${esc(a.matricula)}` : ""}${a.curso ? ` · ${esc(a.curso)}` : ""}</p></div>
          <div class="tl-acoes"><button class="btn btn-principal btn-pequeno" type="button" data-aprovar="${esc(a.id)}">Aprovar</button><button class="btn btn-gelo btn-pequeno" type="button" data-recusar="${esc(a.id)}">Recusar</button></div>
        </li>`).join("")}</ul></section>` : ""}
      <section class="cartao" aria-labelledby="t-mat">
        <div class="cartao-topo"><div><h2 id="t-mat">Alunos matriculados (${lista.length})</h2>
          <p class="legenda">Presença conta as aulas com Board em que o aluno abriu o Board da turma durante a aula${realizadas ? ` (${realizadas} ${realizadas === 1 ? "aula realizada" : "aulas realizadas"})` : ""}.</p></div>
          <a class="btn btn-gelo btn-pequeno" href="prof-turmas.html#precadastros">${icone("novo")}Pré-cadastrar alunos</a></div>
        ${lista.length ? `<div class="tabela-rolagem"><table class="tabela-turma">
          <thead><tr><th>Aluno</th><th>Contato</th><th>Presença</th><th>Aulas vistas</th><th>Atividades</th><th>Média</th><th><span class="sr-only">Ações</span></th></tr></thead>
          <tbody>${lista.map((a) => {
            const m = media(a.id), pr = presencas(a.id);
            return `<tr>
              <td><div class="aluno-celula">${avatarHTML(a, null, "avatar-lista")}<div><strong>${esc(a.nome)}</strong><small>${[a.matricula && `Mat. ${a.matricula}`, a.curso].filter(Boolean).map(esc).join(" · ") || "—"}</small></div></div></td>
              <td><small><a href="mailto:${esc(a.email)}">${esc(a.email)}</a>${a.telefone ? `<br><a href="${esc(wa(a.telefone))}" target="_blank" rel="noopener">WhatsApp ${esc(a.telefone)}</a>` : ""}</small></td>
              <td>${realizadas ? `${pr}/${realizadas}<small>${Math.round((pr / realizadas) * 100)}%</small>` : "—"}</td>
              <td>${vistas(a.id)}/${aulasTurma().filter((x) => x.status === "publicada").length}</td>
              <td>${feitas(a.id)}/${atividades().length}</td>
              <td><strong>${m === null ? "—" : esc(formatarNota(m))}</strong></td>
              <td><button class="btn btn-gelo btn-pequeno" type="button" data-remover="${esc(a.id)}">Tirar da turma</button></td>
            </tr>`;
          }).join("")}</tbody></table></div>` : '<p class="vazio">Nenhum aluno aprovado nesta turma ainda.</p>'}
      </section>`;
    el.querySelectorAll("[data-aprovar],[data-recusar]").forEach((b) => b.addEventListener("click", async () => {
      const a = ctx.alunos.find((x) => x.id === (b.dataset.aprovar || b.dataset.recusar)); b.disabled = true;
      try {
        if (b.dataset.aprovar) { await aprovarEm(a, t.id); a.aprovadas = [...new Set([...a.aprovadas, t.id])]; avisar(`${a.nome.split(" ")[0]} aprovado(a).`); }
        else { await recusarEm(a, t.id); a.recusadas = [...new Set([...(a.recusadas || []), t.id])]; avisar("Pedido recusado."); }
        a.pendentes = a.pendentes.filter((x) => x !== t.id);
        desenhar();
      } catch (e) { console.error(e); avisar("Não foi possível salvar.", "erro"); b.disabled = false; }
    }));
    el.querySelectorAll("[data-remover]").forEach((b) => confirmarDuasVezes(b, async () => {
      const a = ctx.alunos.find((x) => x.id === b.dataset.remover);
      await removerDaTurma(a, t.id); a.aprovadas = a.aprovadas.filter((x) => x !== t.id);
      avisar("Aluno retirado da turma."); desenhar();
    }, "Toque de novo para tirar"));
  }

  // =================== ATIVIDADES E NOTAS ===================
  function abaAtividades(el) {
    const ats = atividades(), lista = alunos();
    const entregues = (at) => lista.filter((a) => progresso[a.id]?.feitas?.[at.id]).length;
    const corrigidas = (at) => lista.filter((a) => typeof nota(a.id, at.id) === "number").length;
    el.innerHTML = `
      <section class="cartao" aria-labelledby="t-ativ">
        <div class="cartao-topo"><div><h2 id="t-ativ">Atividades (${ats.length})</h2><p class="legenda">Listas de exercícios desta turma.</p></div>
          <a class="btn btn-gelo btn-pequeno" href="prof-listas.html">${icone("novo")}Nova lista</a></div>
        ${ats.length ? `<ul class="tabela-linhas">${ats.map((at) => {
          const e = entregues(at), c = corrigidas(at), falta = Math.max(0, e - c);
          return `<li><div class="tl-principal"><p class="ativ-titulo">${esc(at.titulo)}</p>
              <p class="legenda">${esc(at.origem)} · prazo ${esc(dataCurta(at.prazo))} · ${e} de ${lista.length} ${e === 1 ? "entregou" : "entregaram"} · ${c} com nota</p></div>
            ${falta ? `<span class="selo selo-aviso">${falta} para corrigir</span>` : ""}
            <div class="tl-acoes"><a class="btn btn-gelo btn-pequeno" href="prof-entregas.html#${encodeURIComponent(`${t.id}|${at.id}`)}">${icone("lapis")}Corrigir</a></div></li>`;
        }).join("")}</ul>` : '<p class="vazio">Nenhuma lista para esta turma ainda.</p>'}
      </section>
      ${ats.length && lista.length ? `<section class="cartao" aria-labelledby="t-notas"><h2 id="t-notas">Notas</h2>
        <div class="tabela-rolagem"><table class="tabela-turma tabela-turma-notas">
          <thead><tr><th>Aluno</th>${ats.map((at) => `<th title="${esc(at.titulo)}">${esc(at.titulo.length > 18 ? `${at.titulo.slice(0, 17)}…` : at.titulo)}</th>`).join("")}<th>Média</th></tr></thead>
          <tbody>${lista.map((a) => `<tr><td><strong>${esc(a.nome)}</strong></td>${ats.map((at) => { const v = nota(a.id, at.id); return `<td>${typeof v === "number" ? esc(formatarNota(v)) : progresso[a.id]?.feitas?.[at.id] ? '<span class="legenda">entregue</span>' : "—"}</td>`; }).join("")}<td><strong>${media(a.id) === null ? "—" : esc(formatarNota(media(a.id)))}</strong></td></tr>`).join("")}</tbody>
        </table></div>
        <p class="legenda" style="margin-top:12px">A média é a média simples das notas lançadas. Para lançar ou mudar notas, use Corrigir.</p></section>` : ""}`;
  }

  // =================== AVISOS ===================
  function abaAvisos(el) {
    const daTurma = avisos.filter((a) => a.turma === t.id || a.turma === "todas");
    el.innerHTML = `
      <section class="cartao" aria-labelledby="t-av"><h2 id="t-av">Novo aviso para esta turma</h2>
        <form class="formulario" id="f-aviso" novalidate>
          <label class="campo"><span>Título</span><input name="titulo" maxlength="120" required placeholder="Ex.: Prova remarcada"></label>
          <label class="campo"><span>Mensagem</span><textarea name="texto" rows="4" maxlength="2000" required></textarea></label>
          <p class="erro" id="erro-av" role="alert" hidden></p>
          <div class="acoes" style="margin:0"><button class="btn btn-principal" type="submit">${icone("avisos")}Publicar para a turma</button></div>
        </form></section>
      <section class="cartao" aria-labelledby="t-avs"><h2 id="t-avs">Avisos que a turma vê (${daTurma.length})</h2>
        ${daTurma.length ? `<ul class="tabela-linhas">${daTurma.map((a) => { const p = partesAviso(a); return `<li><div class="tl-principal">
            <p class="ativ-titulo">${esc(p.titulo)} ${a.turma === "todas" ? '<span class="selo">Para todas as turmas</span>' : ""}</p>
            <p class="legenda">${esc(dataRelativa(a.data))}${p.corpo ? ` · ${esc(p.corpo.slice(0, 160))}${p.corpo.length > 160 ? "…" : ""}` : ""}</p></div>
            ${a.turma === t.id ? `<div class="tl-acoes"><button class="btn btn-perigo btn-pequeno" type="button" data-apagar-aviso="${esc(a.id)}">${icone("lixo")}<span>Apagar</span></button></div>` : ""}</li>`; }).join("")}</ul>`
        : '<p class="vazio">Nenhum aviso ainda.</p>'}
      </section>`;
    const f = el.querySelector("#f-aviso");
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const er = el.querySelector("#erro-av"); er.hidden = true;
      if (!f.titulo.value.trim() || !f.texto.value.trim()) { er.textContent = "Escreva o título e a mensagem."; er.hidden = false; return; }
      const b = f.querySelector("[type=submit]"); b.disabled = true;
      try {
        await publicarAviso({ titulo: f.titulo.value, texto: f.texto.value, turmas: [t.id] });
        avisos.splice(0, avisos.length, ...(await listarAvisos()));
        avisar("Aviso publicado para a turma."); desenhar();
      } catch (e) { console.error(e); er.textContent = "Não foi possível publicar."; er.hidden = false; b.disabled = false; }
    });
    el.querySelectorAll("[data-apagar-aviso]").forEach((b) => confirmarDuasVezes(b, async () => {
      await apagarAviso(b.dataset.apagarAviso);
      avisos.splice(avisos.findIndex((x) => x.id === b.dataset.apagarAviso), 1);
      avisar("Aviso apagado."); desenhar();
    }));
  }

  // =================== PLANILHA ===================
  function exportar() {
    const ats = atividades(), realizadas = aulasRealizadas().length, libs = aulasTurma().filter((x) => x.status === "publicada").length;
    const cel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const num = (v) => (typeof v === "number" ? String(v).replace(".", ",") : "");
    const cab = ["Nome", "Matrícula", "Curso", "E-mail", "Telefone", `Presença (de ${realizadas})`, "Presença %", `Aulas vistas (de ${libs})`, `Atividades feitas (de ${ats.length})`, ...ats.map((a) => a.titulo), "Média"];
    const linhas = [cab.map(cel).join(";"), ...alunos().map((a) => {
      const pr = presencas(a.id);
      return [cel(a.nome), cel(a.matricula), cel(a.curso), cel(a.email), cel(a.telefone), pr, realizadas ? Math.round((pr / realizadas) * 100) : "",
        vistas(a.id), feitas(a.id), ...ats.map((at) => num(nota(a.id, at.id))), num(media(a.id))].join(";");
    })];
    const blob = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    const slug = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
    link.href = URL.createObjectURL(blob);
    link.download = `turma-${slug(t.instituicao)}-${slug(nomeDisc)}${t.nome ? `-${slug(t.nome)}` : ""}-${slug(t.semestre)}.csv`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    avisar("Planilha baixada. Abre no Excel e no Google Planilhas.");
  }

  desenhar();
});



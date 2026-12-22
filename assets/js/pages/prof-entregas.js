// prof-entregas.html: Entregas e correções — por turma e atividade: quem entregou, nota e feedback.
import { areaProfessor, avisar } from "../lib/prof-shell.js";
import { listarAulas, listarListas, listarProgresso, notasDaTurma, salvarNota, apagarNota, atividadesDaTurma, idNota, rotuloTurma } from "../lib/prof-dados.js";
import { esc, icone, dataCurta, avatarHTML, formatarNota } from "../lib/ui.js";

areaProfessor("entregas", async (ctx, main) => {
  const [aulas, listas, progresso] = await Promise.all([listarAulas(), listarListas(), listarProgresso()]);
  const [h1, h2] = decodeURIComponent(location.hash.slice(1)).split("|");
  // sem turma no endereço: abre a primeira turma que tem atividade com prazo
  const comAtiv = ctx.turmas.find((t) => atividadesDaTurma(t.id, aulas, listas).length);
  const estado = { turma: ctx.turmas.some((t) => t.id === h1) ? h1 : comAtiv?.id || ctx.turmas[0]?.id || "", atividade: h2 || "", mostrar: "todos" };
  let notas = [];

  const desenhar = async () => {
    const ativs = atividadesDaTurma(estado.turma, aulas, listas);
    if (!ativs.some((a) => a.id === estado.atividade)) estado.atividade = ativs[0]?.id || "";
    notas = estado.turma ? await notasDaTurma(estado.turma).catch(() => []) : [];
    const at = ativs.find((a) => a.id === estado.atividade);
    const alunos = ctx.alunos.filter((a) => a.aprovadas.includes(estado.turma));
    const nota = (uid) => notas.find((n) => n.aluno === uid && n.atividadeId === estado.atividade);
    const entregou = (uid) => !!progresso[uid]?.feitas?.[estado.atividade];
    const linhas = alunos.filter((a) => estado.mostrar === "todos" || (estado.mostrar === "corrigir" ? entregou(a.id) && !nota(a.id) : entregou(a.id)));
    const nEnt = alunos.filter((a) => entregou(a.id)).length, nCor = alunos.filter((a) => nota(a.id)).length;
    history.replaceState(null, "", `#${encodeURIComponent(estado.turma)}|${encodeURIComponent(estado.atividade)}`);

    main.innerHTML = `
      <div class="saudacao"><div><h1>Entregas e correções</h1><p>Veja quem entregou, lance a nota e escreva o feedback.</p></div></div>
      <div class="barra-filtros">
        <select id="sel-turma" aria-label="Turma">${ctx.turmas.map((t) => `<option value="${esc(t.id)}"${t.id === estado.turma ? " selected" : ""}>${esc(rotuloTurma(t))}</option>`).join("")}</select>
        <select id="sel-ativ" aria-label="Atividade">${ativs.length ? ativs.map((a) => `<option value="${esc(a.id)}"${a.id === estado.atividade ? " selected" : ""}>${esc(a.titulo)} · ${esc(dataCurta(a.prazo))}${a.publicada ? "" : " (rascunho)"}</option>`).join("") : '<option value="">Nenhuma atividade com prazo</option>'}</select>
        <select id="sel-mostrar" aria-label="Mostrar"><option value="todos">Todos os alunos</option><option value="entregues"${estado.mostrar === "entregues" ? " selected" : ""}>Só quem entregou</option><option value="corrigir"${estado.mostrar === "corrigir" ? " selected" : ""}>Entregues sem nota</option></select>
      </div>
      ${at ? `
        <div class="metricas">
          <div class="metrica"><span class="metrica-num">${nEnt}/${alunos.length}</span><span>entregaram</span></div>
          <div class="metrica"><span class="metrica-num">${nCor}</span><span>com nota</span></div>
          <div class="metrica"><span class="metrica-num">${Math.max(0, nEnt - alunos.filter((a) => entregou(a.id) && nota(a.id)).length)}</span><span>para corrigir</span></div>
        </div>
        <p class="legenda">${esc(at.origem)} · prazo ${esc(dataCurta(at.prazo))}. "Entregue" é o aluno quem marca. O envio de respostas pelo site vem na próxima etapa.</p>
        ${linhas.length ? `<ul class="lista-alunos">${linhas.map((a) => {
          const n = nota(a.id);
          return `<li class="cartao aluno-item correcao" data-uid="${esc(a.id)}">
            <div class="aluno-cab">
              ${avatarHTML(a, null, "avatar-lista")}
              <div class="tl-principal"><p class="ativ-titulo">${esc(a.nome)}</p><p class="legenda">${esc([a.matricula ? `Matrícula ${a.matricula}` : "", a.email].filter(Boolean).join(" · "))}</p></div>
              <span class="selo ${entregou(a.id) ? "selo-ok" : "selo-cinza"}">${entregou(a.id) ? "Entregue" : "Não entregue"}</span>
            </div>
            <div class="correcao-campos">
              <label class="campo campo-nota"><span>Nota</span><input type="text" name="valor" inputmode="decimal" maxlength="6" autocomplete="off" placeholder="0 a 10" value="${n ? esc(String(n.valor).replace(".", ",")) : ""}"></label>
              <label class="campo"><span>Feedback</span><textarea name="feedback" rows="2" maxlength="4000" placeholder="Comentário para o aluno">${esc(n?.feedback || "")}</textarea></label>
            </div>
            <div class="tl-acoes">
              <button class="btn btn-principal btn-pequeno" type="button" data-salvar>${n ? "Atualizar nota" : "Salvar nota"}</button>
              ${n ? `<button class="btn btn-gelo btn-pequeno" type="button" data-limpar>Apagar nota</button><span class="legenda">Nota atual: ${esc(formatarNota(n.valor))}</span>` : ""}
            </div>
          </li>`;
        }).join("")}</ul>` : `<section class="cartao"><p class="vazio">${alunos.length ? "Ninguém nesse filtro." : "Nenhum aluno aprovado nesta turma."}</p></section>`}`
      : `<section class="cartao"><p class="vazio">Esta turma ainda não tem atividade com prazo. Crie em <a href="prof-listas.html">Listas e atividades</a> ou dê prazo a um material em <a href="prof-aulas.html">Minhas disciplinas</a>.</p></section>`}`;

    main.querySelector("#sel-turma").addEventListener("change", (e) => { estado.turma = e.target.value; estado.atividade = ""; desenhar(); });
    main.querySelector("#sel-ativ").addEventListener("change", (e) => { estado.atividade = e.target.value; desenhar(); });
    main.querySelector("#sel-mostrar").addEventListener("change", (e) => { estado.mostrar = e.target.value; desenhar(); });
    main.querySelectorAll(".correcao").forEach((li) => {
      const uid = li.dataset.uid;
      li.querySelector("[data-salvar]").addEventListener("click", async (ev) => {
        const v = li.querySelector("[name=valor]").value.trim().replace(",", ".");
        if (!/^\d{1,3}(\.\d{1,2})?$/.test(v)) { avisar("Digite a nota com números (ex.: 7,5).", "erro"); li.querySelector("[name=valor]").focus(); return; }
        ev.currentTarget.disabled = true;
        try {
          await salvarNota({ aluno: uid, turma: estado.turma, atividade: at.titulo, atividadeId: at.id, valor: Number(v), feedback: li.querySelector("[name=feedback]").value });
          avisar("Nota salva."); desenhar();
        } catch (e) { console.error(e); avisar("Não foi possível salvar.", "erro"); ev.currentTarget.disabled = false; }
      });
      li.querySelector("[data-limpar]")?.addEventListener("click", async () => {
        try { await apagarNota(at.id, uid); avisar("Nota apagada."); desenhar(); } catch (e) { console.error(e); avisar("Não foi possível apagar.", "erro"); }
      });
    });
  };
  await desenhar();
});

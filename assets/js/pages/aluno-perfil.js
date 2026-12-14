// aluno-perfil.html: dados do aluno. Ele muda foto, nome, curso e telefone;
// matrícula, data de nascimento e disciplinas, só o professor.
import { areaAluno } from "../lib/aluno-shell.js";
import { atualizarPerfil, turmasAtivas, solicitarTurma } from "../lib/aluno-dados.js";
import { sair } from "../lib/auth.js";
import { esc, avatarHTML, fotoReduzida, dataLonga } from "../lib/ui.js";

areaAluno("perfil", async (ctx, main) => {
  const { aluno, user } = ctx;
  let foto = aluno.foto || user.photoURL || "";
  const nasc = aluno.nascimento ? `${dataLonga(aluno.nascimento)} de ${aluno.nascimento.slice(0, 4)}` : "Não informada";
  main.innerHTML = `
    <div class="saudacao"><div><h1>Meu perfil</h1><p>Seus dados na área do aluno.</p></div></div>
    <section class="cartao">
      <form class="formulario perfil-form" id="form-perfil" novalidate>
        <div class="foto-campo">
          <span id="foto-previa">${avatarHTML({ ...aluno, foto }, user, "foto-previa")}</span>
          <div class="foto-botoes">
            <label class="btn btn-gelo btn-pequeno">Trocar foto<input type="file" accept="image/*" id="foto-arquivo" class="sr-only"></label>
            ${user.photoURL ? `<button class="link" type="button" id="foto-google"${foto === user.photoURL ? " hidden" : ""}>Usar a do Google</button>` : ""}
          </div>
        </div>
        <label class="campo"><span>Nome completo</span><input name="nome" maxlength="80" autocomplete="name" value="${esc(aluno.nome)}" required></label>
        <label class="campo"><span>E-mail institucional</span><input value="${esc(user.email)}" readonly></label>
        <div class="campos-2">
          <label class="campo"><span>Data de nascimento</span><input value="${esc(nasc)}" readonly></label>
          <label class="campo"><span>Matrícula</span><input value="${esc(aluno.matricula || "Não informada")}" readonly></label>
        </div>
        <label class="campo"><span>Curso</span><input name="curso" maxlength="80" value="${esc(aluno.curso || "")}"></label>
        <label class="campo"><span>Telefone / WhatsApp</span><input name="telefone" type="tel" required maxlength="20" autocomplete="tel" value="${esc(aluno.telefone || "")}" placeholder="(22) 99999-9999"></label>
        <div class="campo"><span>Disciplinas</span><div id="disciplinas"><p class="legenda">Carregando…</p></div></div>
        <p class="ajuda">Para corrigir matrícula ou data de nascimento, fale com o professor.</p>
        <p class="erro" id="erro" role="alert" hidden></p>
        <p class="ok-msg" id="ok" role="status" hidden>Dados salvos.</p>
        <div class="acoes" style="margin-top:4px">
          <button class="btn btn-principal" type="submit">Salvar</button>
          <button class="btn btn-gelo" type="button" id="btn-sair">Sair da conta</button>
        </div>
      </form>
    </section>`;

  main.querySelector("#btn-sair").addEventListener("click", () => sair());

  // disciplinas: aprovadas, aguardando, não aprovadas; e pedir acesso a outra
  const todas = await turmasAtivas().catch(() => []);
  const nomeT = (id) => { const t = todas.find((x) => x.id === id) || ctx.turmas.find((x) => x.id === id); return t ? `${t.disciplina || t.nome}${t.disciplina ? ` · ${t.nome}` : ""}${t.semestre ? ` · ${t.semestre}` : ""}` : "Disciplina"; };
  const desenharDisc = () => {
    const ap = aluno.aprovadas || [], pe = aluno.pendentes || [], re = aluno.recusadas || [];
    const livres = todas.filter((t) => ![...ap, ...pe, ...re].includes(t.id));
    const el = main.querySelector("#disciplinas");
    el.innerHTML = `<ul class="lista-status">
        ${ap.map((id) => `<li><span>${esc(nomeT(id))}</span><span class="selo selo-ok">Aprovada</span></li>`).join("")}
        ${pe.map((id) => `<li><span>${esc(nomeT(id))}</span><span class="selo selo-aviso">Aguardando</span></li>`).join("")}
        ${re.map((id) => `<li><span>${esc(nomeT(id))}</span><span class="selo selo-atraso">Não aprovada</span></li>`).join("")}
      </ul>
      ${livres.length ? `<div class="pedir-linha">
        <select id="sel-pedir" aria-label="Outra disciplina"><option value="">Pedir acesso a outra disciplina</option>${livres.map((t) => `<option value="${esc(t.id)}">${esc(nomeT(t.id))}</option>`).join("")}</select>
        <button class="btn btn-gelo btn-pequeno" type="button" id="btn-pedir">Pedir acesso</button></div>` : ""}`;
    el.querySelector("#btn-pedir")?.addEventListener("click", async () => {
      const t = el.querySelector("#sel-pedir").value; if (!t) return;
      try { await solicitarTurma(user.uid, aluno, t); desenharDisc(); }
      catch (e) { console.error(e); erro.textContent = "Não foi possível pedir acesso agora."; erro.hidden = false; }
    });
  };
  const f = main.querySelector("#form-perfil"), erro = main.querySelector("#erro"), ok = main.querySelector("#ok");
  desenharDisc();
  const previa = main.querySelector("#foto-previa"), btnG = main.querySelector("#foto-google");
  const desenharFoto = () => { previa.innerHTML = avatarHTML({ ...aluno, foto }, null, "foto-previa"); if (btnG) btnG.hidden = foto === user.photoURL; };
  main.querySelector("#foto-arquivo").addEventListener("change", async (ev) => {
    const arq = ev.target.files?.[0]; if (!arq) return;
    try { foto = await fotoReduzida(arq); desenharFoto(); erro.hidden = true; }
    catch { erro.textContent = "Não foi possível usar essa imagem. Escolha uma foto JPG ou PNG."; erro.hidden = false; }
  });
  btnG?.addEventListener("click", () => { foto = user.photoURL; desenharFoto(); });

  f.addEventListener("submit", async (ev) => {
    ev.preventDefault(); erro.hidden = true; ok.hidden = true;
    const nome = f.nome.value.trim(), curso = f.curso.value.trim(), telefone = f.telefone.value.trim();
    if (nome.length < 3) { erro.textContent = "Escreva seu nome completo."; erro.hidden = false; f.nome.focus(); return; }
    if (telefone.replace(/\D/g, "").length < 10) { erro.textContent = "Confira o telefone, com DDD."; erro.hidden = false; f.telefone.focus(); return; }
    const b = f.querySelector("button[type=submit]"); b.disabled = true;
    try {
      await atualizarPerfil(user.uid, { nome, curso, telefone, foto });
      Object.assign(aluno, { nome, curso, telefone, foto });
      document.querySelectorAll(".btn-iniciais").forEach((el) => { el.innerHTML = avatarHTML(aluno, user, "avatar-topo"); });
      ok.hidden = false;
    } catch (e) { console.error(e); erro.textContent = "Não foi possível salvar. Tente de novo."; erro.hidden = false; }
    finally { b.disabled = false; }
  });
});

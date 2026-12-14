// prof-perfil.html: Meu perfil (professor) — foto, nome de exibição, subtítulo, contato e apresentação.
// O que for salvo aqui aparece no site inteiro (topo, área do aluno, telas de entrada).
import { areaProfessor, avisar } from "../lib/prof-shell.js";
import { lerPerfilProfessor, salvarPerfilProfessor, PADRAO } from "../lib/perfil-prof.js";
import { sair } from "../lib/auth.js";
import { esc, fotoReduzida } from "../lib/ui.js";

const FOTO_ARQUIVO = "assets/img/saulo-perfil.jpg";

areaProfessor("perfil", async (ctx, main) => {
  const u = ctx.user;
  const p = await lerPerfilProfessor().catch(() => ({ ...PADRAO }));
  let foto = p.foto || "";

  main.innerHTML = `
    <div class="saudacao"><div><h1>Meu perfil</h1><p>Sua foto e seus dados aparecem no site inteiro e na área do aluno.</p></div></div>
    <section class="cartao">
      <form class="formulario perfil-form" id="f-perfil" novalidate>
        <div class="foto-campo">
          <img class="foto-previa" id="foto-previa" src="${esc(foto || FOTO_ARQUIVO)}" alt="">
          <div class="foto-botoes">
            <label class="btn btn-gelo btn-pequeno">Trocar foto<input type="file" accept="image/*" id="foto-arquivo" class="sr-only"></label>
            <button class="link" type="button" id="foto-padrao"${foto ? "" : " hidden"}>Voltar à foto original</button>
          </div>
        </div>
        <label class="campo"><span>Nome de exibição</span><input name="nome" maxlength="80" value="${esc(p.nome)}" required></label>
        <label class="campo"><span>Subtítulo</span><input name="subtitulo" maxlength="120" value="${esc(p.subtitulo)}" placeholder="Ensino, pesquisa e extensão"></label>
        <div class="campos-2">
          <label class="campo"><span>E-mail de contato <em class="opcional">(aparece em Sobre)</em></span><input name="email" type="email" maxlength="120" value="${esc(p.email)}" placeholder="${esc(u.email)}"></label>
          <label class="campo"><span>Currículo Lattes <em class="opcional">(link)</em></span><input name="lattes" type="url" maxlength="300" value="${esc(p.lattes)}" placeholder="http://lattes.cnpq.br/…"></label>
        </div>
        <label class="campo"><span>Apresentação <em class="opcional">(texto da página Sobre)</em></span><textarea name="apresentacao" rows="5" maxlength="4000">${esc(p.apresentacao)}</textarea></label>
        <dl class="dados">
          <div><dt>Conta desta sessão</dt><dd>${esc(u.email)}</dd></div>
          <div><dt>Nome na conta Google</dt><dd>${esc(u.displayName || "—")}</dd></div>
        </dl>
        <p class="erro" id="erro" role="alert" hidden></p>
        <div class="acoes" style="margin:0">
          <button class="btn btn-principal" type="submit">Salvar perfil</button>
          <a class="btn btn-gelo" href="index.html">Ver o site</a>
          <button class="btn btn-secundario" type="button" id="sair">Sair</button>
        </div>
      </form>
    </section>`;

  const f = main.querySelector("#f-perfil"), erro = main.querySelector("#erro");
  const previa = main.querySelector("#foto-previa"), padrao = main.querySelector("#foto-padrao");
  const desenharFoto = () => { previa.src = foto || FOTO_ARQUIVO; padrao.hidden = !foto; };
  main.querySelector("#sair").addEventListener("click", () => sair());
  main.querySelector("#foto-arquivo").addEventListener("change", async (ev) => {
    const arq = ev.target.files?.[0]; if (!arq) return;
    try { foto = await fotoReduzida(arq, 320); desenharFoto(); erro.hidden = true; }
    catch { erro.textContent = "Não foi possível usar essa imagem. Escolha uma foto JPG ou PNG."; erro.hidden = false; }
  });
  padrao.addEventListener("click", () => { foto = ""; desenharFoto(); });

  f.addEventListener("submit", async (ev) => {
    ev.preventDefault(); erro.hidden = true;
    if (f.nome.value.trim().length < 3) { erro.textContent = "Informe o nome de exibição."; erro.hidden = false; f.nome.focus(); return; }
    if (f.lattes.value && !/^https?:\/\//i.test(f.lattes.value.trim())) { erro.textContent = "O link do Lattes deve começar com http:// ou https://."; erro.hidden = false; f.lattes.focus(); return; }
    const b = f.querySelector("button[type=submit]"); b.disabled = true;
    try {
      await salvarPerfilProfessor({ nome: f.nome.value, subtitulo: f.subtitulo.value, foto, email: f.email.value, lattes: f.lattes.value, apresentacao: f.apresentacao.value });
      avisar("Perfil salvo. Já vale para o site inteiro.");
    } catch (e) { console.error(e); erro.textContent = "Não foi possível salvar. Confira se as regras do Firestore estão publicadas."; erro.hidden = false; }
    finally { b.disabled = false; }
  });
});

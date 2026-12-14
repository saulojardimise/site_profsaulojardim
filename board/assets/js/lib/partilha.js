// ============================================================
// PARTILHA — o diálogo "Compartilhar e incorporar" de uma folha:
// link para mandar ao aluno e código pronto para colar em outro site.
// ============================================================
import { esc, copiar, enderecoDe, icon } from "./core.js";

let dlg = null;

function montar() {
  dlg = document.createElement("dialog");
  dlg.className = "sheet";
  dlg.setAttribute("aria-labelledby", "pt-title");
  dlg.innerHTML = `
    <div class="sheet-form">
      <div class="sheet-head">
        <div><span class="eyebrow">Board do aluno</span><h2 id="pt-title">Compartilhar</h2></div>
        <button class="icon-x" type="button" data-pt-close aria-label="Fechar">${icon("x")}</button>
      </div>
      <div class="pv-body form partilha">
        <p class="hint" id="pt-quem"></p>
        <div class="field">
          <label for="pt-link">Link para o aluno</label>
          <div class="partilha-linha">
            <input class="input" id="pt-link" readonly>
            <button class="btn btn-primary" type="button" data-copiar="pt-link">${icon("copy")}Copiar link</button>
          </div>
          <small class="hint">Mande por WhatsApp, e-mail ou no chat da videochamada. O aluno não precisa de conta nem de senha.</small>
        </div>
        <div class="field">
          <label for="pt-iframe">Colocar dentro de um site</label>
          <textarea class="codigo" id="pt-iframe" readonly></textarea>
          <div class="partilha-linha"><button class="btn btn-soft" type="button" data-copiar="pt-iframe">${icon("copy")}Copiar código</button></div>
        </div>
        <details class="tut"><summary>Como colar no Google Sites</summary><ol>
          <li>No editor do site, clique em <b>Incorporar</b> (menu Inserir, à direita).</li>
          <li>Escolha a aba <b>Incorporar código</b>, cole o código e clique em <b>Avançar</b> e <b>Inserir</b>.</li>
          <li>Puxe as bordas do quadro para deixá-lo bem alto e publique o site.</li></ol></details>
        <details class="tut"><summary>Como colar no WordPress</summary><ol>
          <li>Na página, adicione um bloco <b>HTML personalizado</b> (digite “/html”).</li>
          <li>Cole o código e atualize a página.</li></ol></details>
        <details class="tut"><summary>Como colar no Moodle ou Google Classroom</summary><ol>
          <li><b>Moodle:</b> num rótulo ou página, clique no botão <b>&lt;/&gt;</b> do editor, cole o código e salve.</li>
          <li><b>Classroom:</b> o Classroom não aceita código; use o <b>link</b> acima como material da atividade.</li></ol></details>
        <p class="hint">Lembre: o aluno só consegue escrever depois que você tocar em <b>Iniciar aula</b>, e para de escrever quando você concluir.</p>
      </div>
      <div class="sheet-foot"><span></span><button class="btn btn-soft" type="button" data-pt-close>Fechar</button></div>
    </div>`;
  document.body.appendChild(dlg);
  dlg.querySelectorAll("[data-pt-close]").forEach((b) => b.addEventListener("click", () => dlg.close()));
  dlg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copiar]");
    if (!b) return;
    const el = dlg.querySelector("#" + b.dataset.copiar);
    copiar(el.value, b.dataset.copiar === "pt-link" ? "Link copiado." : "Código copiado. Agora cole no seu site.");
  });
  dlg.querySelectorAll("input, textarea").forEach((x) => x.addEventListener("focus", () => x.select()));
}

/** Link do aluno para uma folha. */
export const linkDaFolha = (id) => enderecoDe("f.html", { id });

/** Código de iframe para colar em outro site. */
export function codigoIframe(id, altura = 760) {
  const src = enderecoDe("f.html", { id, embed: "1" });
  return `<iframe src="${src}" width="100%" height="${altura}" style="border:0;border-radius:12px;max-width:100%" allow="fullscreen; clipboard-write" title="Board"></iframe>`;
}

/** Abre o diálogo para a folha { id, titulo, aluno_nome }. */
export function abrirPartilha(folha) {
  if (!dlg) montar();
  dlg.querySelector("#pt-quem").innerHTML = `<b>${esc(folha.titulo || "Board")}</b>${folha.aluno_nome ? ` · ${esc(folha.aluno_nome)}` : ""}`;
  dlg.querySelector("#pt-link").value = linkDaFolha(folha.id);
  dlg.querySelector("#pt-iframe").value = codigoIframe(folha.id);
  dlg.showModal();
}

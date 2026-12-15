// notebook.html?id=…: o notebook (.ipynb) que o professor enviou. A turma baixa e abre no Google Colab.
import { fb, modoDemo } from "../lib/firebase.js";
import { esc, registrarSW, icone } from "../lib/ui.js";

registrarSW();
const caixa = document.getElementById("nb");
const id = new URLSearchParams(location.search).get("id") || "";
const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function falhou(msg) {
  caixa.innerHTML = `<p class="rotulo">Notebook do Colab</p><h1 class="aula-titulo">Não foi possível abrir o notebook</h1><p class="legenda" style="margin-top:12px">${esc(msg)}</p>
    <p style="margin-top:20px"><a class="btn btn-gelo" href="aulas.html">Ver as aulas</a></p>`;
}

try {
  if (modoDemo || !id) throw Object.assign(new Error("sem id"), { code: "nf" });
  const { db, fs } = await fb();
  const s = await fs.getDoc(fs.doc(db, "arquivos", id));
  if (!s.exists()) throw Object.assign(new Error("nf"), { code: "nf" });
  const a = s.data();
  const partes = await Promise.all(Array.from({ length: Number(a.partes) || 0 }, (_, i) => fs.getDoc(fs.doc(db, "arquivos", id, "partes", String(i)))));
  const texto = partes.map((p) => (p.exists() ? p.data().t || "" : "")).join("");
  const blob = new Blob([texto], { type: "application/x-ipynb+json" });
  const url = URL.createObjectURL(blob);
  const nome = a.nome || "notebook.ipynb";
  document.title = `${nome} · Prof. Saulo Jardim`;
  caixa.innerHTML = `
    <p class="rotulo">Notebook do Colab</p>
    <h1 class="aula-titulo">${esc(nome.replace(/\.ipynb$/i, ""))}</h1>
    <p class="legenda" style="margin-top:8px">${esc(nome)} · ${tamanho(blob.size)}</p>
    <div class="nb-passos">
      <div class="nb-passo"><span class="num">1</span><div><h2>Baixe o notebook</h2><p>O arquivo vai para a pasta de downloads do seu aparelho.</p>
        <a class="btn btn-principal" href="${url}" download="${esc(nome)}">${icone("download")}Baixar ${esc(nome)}</a></div></div>
      <div class="nb-passo"><span class="num">2</span><div><h2>Abra no Google Colab</h2><p>No Colab, escolha <b>Fazer upload</b> (ou <b>Arquivo → Fazer upload de notebook</b>) e selecione o arquivo baixado. Entre com a sua conta Google.</p>
        <a class="btn btn-gelo" href="https://colab.research.google.com/" target="_blank" rel="noopener">${icone("colab")}Abrir o Google Colab</a></div></div>
      <div class="nb-passo"><span class="num">3</span><div><h2>Salve uma cópia sua</h2><p>Para não perder o que fizer, use <b>Arquivo → Salvar uma cópia no Drive</b>.</p></div></div>
    </div>`;
} catch (e) {
  console.error(e);
  falhou(e.code === "nf" ? "Confira se o link está completo. Se o problema continuar, avise o professor." : "Verifique a sua conexão e tente de novo.");
}

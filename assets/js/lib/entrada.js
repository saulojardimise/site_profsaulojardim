// Tela de entrada dividida (painel cobalto à esquerda, conteúdo à direita),
// usada no login e no cadastro do aluno e no login do professor.
const FOTO_PROF = "assets/img/saulo-perfil.jpg";

export const G_LOGO = `<svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>`;
const CAPELO = `<svg class="capelo" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 9L12 5 2 9l10 4 10-4v6"/><path d="M6 10.6V16a6 3 0 0 0 12 0v-5.4"/></svg>`;
const ONDAS = `<svg class="ondas" viewBox="0 0 800 360" preserveAspectRatio="none" aria-hidden="true">
  <path d="M800 60 C 690 120 610 190 560 260 L 800 260 Z" fill="#5BC2F5" opacity=".55"/>
  <path d="M0 120 C 170 110 300 180 430 260 C 560 340 680 350 800 340 L 800 360 L 0 360 Z" fill="#5BC2F5"/>
  <path d="M800 150 C 640 170 520 220 420 270 C 520 330 680 350 800 345 Z" fill="#0A4FD9"/>
  <path d="M0 300 C 160 250 330 250 560 300 C 650 320 730 330 800 330 L 800 360 L 0 360 Z" fill="#0A5CFF"/>
</svg>`;

/** Tela dividida: painel cobalto à esquerda (marca e frase) e o conteúdo à direita. */
export function cartaoSimples(titulo, corpo, { icone: comIcone = true } = {}) {
  return `<div class="entrada">
    <section class="entrada-azul" aria-label="Prof. Saulo Jardim">
      <a class="marca entrada-marca" href="index.html"><img class="foto-perfil" src="${FOTO_PROF}" width="56" height="56" alt=""><span><span class="marca-nome">Prof. Saulo Jardim</span><span class="marca-sub">Ensino, pesquisa e extensão</span></span></a>
      <div class="entrada-frase">
        <p class="entrada-titulo">Aprender abre novos caminhos.</p>
        <p class="entrada-sub">Conhecimento que conecta ideias e transforma o futuro.</p>
      </div>
      ${ONDAS}
    </section>
    <main class="entrada-form" id="conteudo">
      <div class="entrada-caixa">
        ${comIcone ? CAPELO : ""}
        <h1>${titulo}</h1>
        ${corpo}
      </div>
      <p class="entrada-rodape">Prof. Saulo Jardim · Ambiente de aprendizagem</p>
    </main>
  </div>`;
}


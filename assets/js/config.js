// ============================================================
// CONFIGURAÇÃO — o único arquivo com os dados do projeto Firebase.
// Onde achar: Firebase console → ⚙️ Configurações do projeto → Geral →
// "Seus apps" → app da Web → "Configuração do SDK". Cole os valores abaixo.
// Esses dados são públicos por natureza: quem protege o banco são as
// regras (firestore.rules).
//
// Enquanto FIREBASE_CONFIG estiver vazio (null), o site roda em
// MODO DEMONSTRAÇÃO, com aulas de exemplo, só para ver o visual.
// ============================================================

export const NOME_SITE = "Prof. Saulo Jardim";

// E-mail Google do professor. Quem entrar com este e-mail vai para o painel do professor.
export const PROFESSOR_EMAIL = "profsaulojardim@gmail.com";

// Cole aqui o firebaseConfig (aguardando a decisão: mesmo projeto do Board ou projeto novo).
export const FIREBASE_CONFIG = null;

// Endereço do Board (usado para montar links e o iframe das aulas)
export const BOARD_URL = "https://saulojardimise.github.io/board/";

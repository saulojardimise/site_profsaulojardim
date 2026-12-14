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

// E-mails Google do professor. Quem entrar com qualquer um deles vai para o painel do professor.
// Para mudar, troque aqui E nas regras (firestore.rules, função professor()).
export const PROFESSOR_EMAILS = [
  "profsaulojardim@gmail.com",
  "saulojardim@id.uff.br",
  "sauloaraujo@isecensa.edu.br",
];

// Domínios de e-mail institucional aceitos no cadastro de alunos (contas Google institucionais).
// Para aceitar outro, acrescente aqui E nas regras (firestore.rules, função institucional()).
export const DOMINIOS_ALUNO = ["id.uff.br", "isecensa.edu.br", "pq.uenf.br"];

// Cada domínio de e-mail vê só as disciplinas da sua instituição (campo "Instituição" da turma).
export const INSTITUICAO_POR_DOMINIO = {
  "id.uff.br": "UFF",
  "isecensa.edu.br": "ISECENSA",
  "pq.uenf.br": "UENF",
};

// Projeto Firebase próprio do site: siteprofsaulojardim
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBvNnlLAiwaISaIm_LhN-USEL9vw3AqmPk",
  authDomain: "siteprofsaulojardim.firebaseapp.com",
  projectId: "siteprofsaulojardim",
  storageBucket: "siteprofsaulojardim.firebasestorage.app",
  messagingSenderId: "862892916185",
  appId: "1:862892916185:web:133c625a064f08bcb6adc8",
};

// Endereço do Board (usado para montar links e o iframe das aulas)
export const BOARD_URL = "https://saulojardimise.github.io/board/";

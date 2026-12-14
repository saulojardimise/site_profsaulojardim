# Site do Prof. Saulo Jardim (Economia)

Página inicial, aulas (slides no Board, Colab, links), área do aluno e painel do professor.
HTML, CSS e JavaScript puros, hospedado no GitHub Pages, com Firebase (plano gratuito Spark: só Authentication e Firestore).

Endereço depois de publicado: **https://saulojardimise.github.io/site_profsaulojardim/**

> Em construção. Pronto: página inicial, aulas, página da aula e área do aluno. Próximo: painel do professor.

## Como colocar no ar

### 1. Ligar o GitHub Pages
No GitHub, abra o repositório → **Settings** → **Pages** → em *Branch*, escolha **main** e a pasta **/ (root)** → **Save**. Em um ou dois minutos o site abre no endereço acima.

### 2. Criar o projeto no Firebase
1. <https://console.firebase.google.com> → **Adicionar projeto** (o Google Analytics pode ficar desligado).
2. **Firestore Database** → **Criar banco de dados** → modo **produção** → região `southamerica-east1 (São Paulo)`.
3. **Authentication** → **Vamos começar** → **Método de login** → ative **Google**.
4. **Authentication** → **Configurações** → **Domínios autorizados** → adicione `saulojardimise.github.io`.

### 3. Ligar o site ao Firebase
1. ⚙️ **Configurações do projeto** → **Geral** → ícone **</>** (Web) → dê um nome → **Registrar app**.
2. Copie os valores de `firebaseConfig`.
3. No GitHub, abra `assets/js/config.js` → lápis → cole os valores em `FIREBASE_CONFIG` e os seus e-mails em `PROFESSOR_EMAILS` → **Commit changes**.

### 4. Publicar as regras de segurança
Firebase → **Firestore Database** → aba **Regras** → apague o que estiver lá → cole todo o conteúdo de [`regras-firestore.txt`](regras-firestore.txt) → **Publicar**.
(É o mesmo conteúdo de `firestore.rules`.) Os e-mails do professor (`profsaulojardim@gmail.com`, `saulojardim@id.uff.br` e `sauloaraujo@isecensa.edu.br`) estão nas regras (função `professor()`) e em `assets/js/config.js` (`PROFESSOR_EMAILS`): se um dia mudar, troque nos dois.

## Cadastro do aluno (primeiro acesso)

O aluno entra com o Google institucional e preenche: nome completo, foto (a do Google ou outra que ele enviar, guardada pequena no banco), data de nascimento, matrícula, curso, telefone/WhatsApp (opcional) e **as disciplinas que cursa** (pode marcar várias). Depois o professor aprova.
O aluno pode mudar depois nome, foto, curso e telefone. Matrícula, data de nascimento e disciplinas, só o professor.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `index.html` · `assets/js/pages/inicio.js` | página inicial |
| `assets/css/tokens.css` | cores, fonte e formas ("Cobalto dinâmico") |
| `assets/css/site.css` | componentes (botões, cartões, grade, rodapé) |
| `assets/js/config.js` | dados do Firebase e e-mail do professor |
| `assets/js/lib/firebase.js` | carrega o Firebase pelo CDN |
| `assets/js/lib/dados.js` | lê aulas e avisos públicos |
| `assets/js/lib/bcb.js` | "Economia hoje" (API do Banco Central) |
| `assets/js/lib/ui.js` | datas, ícones e cartões |
| `aulas.html` · `aula.html` | todas as aulas; uma aula com materiais e o Board incorporado |
| `aluno.html` · `aluno-aulas.html` · `aluno-atividades.html` · `aluno-anotacoes.html` · `aluno-notas.html` · `aluno-avisos.html` · `aluno-perfil.html` | área do aluno: início, minhas aulas, atividades, minhas anotações, notas e feedbacks, avisos, meu perfil |
| `prof.html` | painel do professor (em construção) |
| `assets/css/area.css` | área do aluno: barra lateral no computador; no celular, abas embaixo (Início, Aulas, Atividades, Notas, Mais) |
| `assets/js/lib/auth.js` | login com Google |
| `assets/js/lib/aluno-shell.js` | confere login e cadastro e desenha a moldura da área do aluno |
| `assets/js/lib/aluno-dados.js` | turmas, aulas da turma, avisos, notas e progresso do aluno |
| `manifest.webmanifest` · `sw.js` | instalar no celular (PWA) |
| `firestore.rules` · `regras-firestore.txt` | quem pode ler e escrever o quê no banco |

## E-mails aceitos para alunos

Só contas Google **institucionais** se cadastram: `@id.uff.br`, `@isecensa.edu.br` e `@pq.uenf.br`.
Para acrescentar outro domínio, mude em **dois lugares** e publique as regras de novo:
1. `assets/js/config.js` → `DOMINIOS_ALUNO`;
2. `firestore.rules` (e `regras-firestore.txt`) → função `institucional()`, acrescentando `|novo[.]dominio[.]br` dentro dos parênteses.

## Enquanto o painel do professor não fica pronto

Dá para testar a área do aluno direto no console do Firebase (**Firestore Database → Dados**):

1. **Criar uma disciplina (turma):** **Iniciar coleção** → `turmas` → ID automático → campos `disciplina` (texto, ex.: `Introdução à Economia`), `nome` (texto, ex.: `Turma A`), `semestre` (texto, ex.: `2027.1`) e `ativa` (booleano, `true`). Todas as que estiverem ativas aparecem no cadastro do aluno.
2. **Aprovar um aluno:** depois que ele se cadastrar no site, abra `alunos` → o documento dele → mude `status` de `pendente` para `aprovado`.

**Atividades (versão 1):** um material de aula que tenha o campo `prazo` (data `AAAA-MM-DD`) vira atividade para o aluno, com "Faltam N dias" e o botão "Marcar como entregue".

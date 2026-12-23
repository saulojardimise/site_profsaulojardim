# Site do Prof. Saulo Jardim (Economia)

Página inicial, aulas (slides no Board, Colab, links), área do aluno e painel do professor.
HTML, CSS e JavaScript puros, hospedado no GitHub Pages, com Firebase (plano gratuito Spark: só Authentication e Firestore).

Endereço depois de publicado: **https://saulojardimise.github.io/site_profsaulojardim/**

> Pronto: site público, área do aluno e área do professor.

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

O aluno entra com o Google institucional e preenche: nome completo, foto (a do Google ou outra que ele enviar, guardada pequena no banco), data de nascimento, matrícula, curso, telefone/WhatsApp e **as disciplinas que cursa** (pode marcar várias). Depois o professor aprova.
O aluno pode mudar depois nome, foto, curso e telefone. Matrícula, data de nascimento e disciplinas, só o professor.

## Área do professor (prof.html)

Entra com uma das contas de professor. Menu: **Início**, **Turmas**, **Minhas disciplinas**, **Banco de questões**, **Listas e atividades**, **Entregas e correções**, **Notas**, **Avisos**; no rodapé, **Configurações**, **Meu perfil** e **Sair**.

**Acesso dos alunos (aprovação por turma):**
- **E-mail pré-cadastrado** (Turmas → Pré-cadastros): ao entrar com Google usando exatamente aquele e-mail, o aluno é liberado na hora nas turmas indicadas. O pré-cadastro passa de "Aguardando primeiro acesso" para "Ativado". Se o aluno já tinha pedido acesso, o pré-cadastro resolve o pedido.
- **E-mail institucional sem pré-cadastro**: o aluno pede acesso à turma e aguarda (Turmas → Solicitações; dá para aprovar ou recusar em lote).
- **E-mail fora dos domínios**: bloqueado.
- Aprovado numa turma não ganha acesso às outras.

**Pré-cadastro por planilha:** salve a planilha como CSV com as colunas `email`, `nome` e (opcional) `turma`. Sem a coluna turma, vale a turma marcada na tela.

**Minhas disciplinas (biblioteca + programação):**
- **Biblioteca** — por disciplina, não por semestre: cada aula guarda número, título, a apresentação (PDF enviado e convertido em Board) e materiais (PDF, link, Colab, vídeo). Serve para todo semestre.
- No envio do PDF, a caixa **"Transformar lacunas "_____" em campos de resposta"** vem desmarcada (aula em datashow). Marque só nas apresentações em que quiser campos.
- A liberação das aulas para cada turma fica na **página da turma** (Turmas → Abrir turma). Minhas disciplinas é só a biblioteca.
- **Preparar Board da turma** cria a cópia do Board para aquela turma (anotações e presença ficam separadas por turma). **Apresentar** abre o Board no datashow; o aluno vê o mesmo Board dentro da página da aula.
- **Notebook do Colab (.ipynb):** em Materiais e links, escolha "Notebook do Colab (.ipynb)" e envie o arquivo (até 8 MB; se passar, limpe as saídas no Colab). Ele fica guardado no próprio Firestore, em partes (sem Storage pago). A turma abre a página do notebook, baixa o arquivo e faz o upload no Colab, com o passo a passo na tela.
- **Turma segue o professor:** durante a aula (depois de "Iniciar aula" e antes de "Concluir"), com o professor com o Board aberto, a turma vê só a página em que ele está e acompanha sozinha; continua escrevendo, mas não troca de página. O botão "🔒 Turma segue você / 🔓 Turma navega livre" alterna. Se o professor fechar o Board ou ficar mais de 1 minuto fora, a turma é liberada. Isso só esconde as páginas na tela: para proteger o gabarito depois da aula, use "A turma vê até a página N" ao concluir.
- **Vídeo do YouTube no Board:** link grande (30% da largura e 20% da altura da página) toca na própria página; link pequeno abre por cima. Durante a aula, play, pausa, ponto e legenda do professor vão para os aparelhos dos alunos, sem som (o som é o do datashow). Fora da aula, o aluno usa à vontade.
- **Trocar de Board na aula:** o botão das duas setas, ao lado da tela cheia, lista os outros Boards da mesma turma. Ao escolher, a turma vai junto; um Board ainda não iniciado é iniciado.
- **Páginas em branco e de vídeo:** em "Abrir no Board", entram antes ou depois de qualquer página e aparecem em todas as cópias das turmas. O número mostrado é a posição; as respostas ficam presas ao `n` da página, que não muda (`ordem` define o lugar). **Criar Board em branco**, na aula, faz um Board sem PDF.
- O Board é o do repositório `saulojardimise/board`, copiado em `board/` e ligado ao Firebase do site (sem login anônimo: o aluno entra com o e-mail institucional).

**Página da turma** (Turmas → Abrir turma), em quatro abas:
- **Aulas:** as aulas da disciplina para esta turma. Liberar uma aula libera a aula e todos os materiais (sem datas nem prazos por aula; prazos só nas listas). A turma não cria aula do nada: **Adicionar aula** escolhe uma das aulas padrão da disciplina (Minhas disciplinas) e **Tirar da turma** a remove (a aula padrão continua). **Ajustar nesta turma** tira o Board ou um material, ou acrescenta arquivos e links (notebook .ipynb, PDF, link, vídeo) só para aquela turma (`programacao.ocultos`, `extras`, `semBoard`); a aula padrão não muda. Ao encerrar, o registro guarda a aula como ficou na turma.
- **Dias e horários:** pedidos ao criar ou editar a turma (cada dia com início e fim).
- **Alunos:** matriculados (matrícula, curso, e-mail, WhatsApp), presença, aulas vistas, atividades feitas e média; pedidos de acesso desta turma para aprovar ou recusar.
- **Presença:** conta quando o aluno abre o Board da turma durante a aula (entre "Iniciar aula" e "Concluir"). Fica em `frequencia/<board>__<aluno>`.
- **Atividades e notas:** atividades com prazo, quantos entregaram, o que falta corrigir e o quadro de notas.
- **Avisos:** publica e mostra os avisos desta turma.
- **Exportar planilha:** CSV com alunos, presença, aulas vistas, atividades e notas.

**Conteúdo programático:** cada disciplina tem o seu (obrigatório em Minhas disciplinas → Nova/Editar disciplina). Ao criar a turma ele é copiado para ela (dá para ajustar só naquela turma ou "Copiar de novo da disciplina") e aparece para os alunos em Minhas aulas.

**Encerrar turma (fim do semestre):** grava `historico/<turma>` com o nome da disciplina, o conteúdo programático e as aulas (título, materiais, Board da turma, liberada ou não) como estão naquele momento. Depois disso, mudar a disciplina ou a biblioteca não afeta a turma encerrada: professor e alunos veem o registro. Turma encerrada não se edita; "Reabrir" apaga o registro e volta a seguir a biblioteca.

**Quadro de horários** (menu): a semana com as turmas em andamento, a partir dos dias e horários de cada turma; avisa quando dois horários se chocam. No celular vira uma lista por dia.

**Banco de questões → Importar JSON:** cole o JSON ou escolha um arquivo. Aceita uma lista ou `{ "questoes": [ … ] }`. Campos: `enunciado`, `alternativas` (lista ou `{ "A": …, "B": … }`, até 5), `correta` (letra A–E, número a partir de 0 ou o texto da alternativa), `resolucao`, `disciplina`, `tema`, `dificuldade` (facil, media, dificil), `tipo` (multipla ou discursiva; sem alternativas vira discursiva). Há um botão **Baixar modelo**. Antes de gravar aparece a prévia com o que entra e o que tem problema.

**Listas:** as questões vêm do banco; o aluno vê a lista sem as respostas, e o gabarito (com a resolução) abre sozinho na data de liberação. O envio de respostas pelo site fica para a próxima etapa: por enquanto o aluno marca "entregue" e o professor lança nota e feedback em Entregas e correções.

## Perfis

- **Aluno** (Meu perfil): troca a foto e atualiza nome, curso e telefone; vê a situação de cada disciplina e pede acesso a outras (várias de uma vez). Também em **Minhas aulas → Minhas disciplinas**. Cada aluno só vê disciplinas da instituição do seu e-mail (@id.uff.br → UFF, @isecensa.edu.br → ISECENSA, @pq.uenf.br → UENF; configurável em `INSTITUICAO_POR_DOMINIO`, em `assets/js/config.js`).
- **Professor** (Meu perfil): troca a foto e o nome de exibição, o subtítulo, o e-mail de contato, o Lattes e a apresentação. Vale para o site inteiro (fica em `config/site` no Firestore).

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
| `prof.html` · `prof-*.html` | área do professor (início, turmas e alunos, aulas, questões, listas, correções, notas, avisos, configurações, perfil) |
| `aluno-lista.html` | lista de exercícios para o aluno (gabarito após a liberação) |
| `assets/css/area.css` | área do aluno: barra lateral no computador; no celular, abas embaixo (Início, Aulas, Atividades, Notas, Mais) |
| `assets/js/lib/auth.js` | login com Google |
| `assets/js/lib/aluno-shell.js` | confere login e cadastro e desenha a moldura da área do aluno |
| `assets/js/lib/prof-shell.js` · `prof-dados.js` | moldura e dados da área do professor |
| `assets/js/lib/entrada.js` | tela de entrada dividida (login e cadastro) |
| `assets/js/lib/aluno-dados.js` | turmas, aulas da turma, avisos, notas e progresso do aluno |
| `manifest.webmanifest` · `sw.js` | instalar no celular (PWA) |
| `firestore.rules` · `regras-firestore.txt` | quem pode ler e escrever o quê no banco |

## E-mails aceitos para alunos

Só contas Google **institucionais** se cadastram: `@id.uff.br`, `@isecensa.edu.br` e `@pq.uenf.br`.
Para acrescentar outro domínio, mude em **dois lugares** e publique as regras de novo:
1. `assets/js/config.js` → `DOMINIOS_ALUNO`;
2. `firestore.rules` (e `regras-firestore.txt`) → função `institucional()`, acrescentando `|novo[.]dominio[.]br` dentro dos parênteses.


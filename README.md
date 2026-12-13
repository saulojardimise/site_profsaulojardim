# Site do Prof. Saulo Jardim (Economia)

Página inicial, aulas (slides no Board, Colab, links), área do aluno e painel do professor.
HTML, CSS e JavaScript puros, hospedado no GitHub Pages, com Firebase (plano gratuito Spark: só Authentication e Firestore).

Endereço depois de publicado: **https://saulojardimise.github.io/site_profsaulojardim/**

> Em construção. Etapa atual: identidade visual e página inicial.
> Enquanto `assets/js/config.js` não tiver os dados do Firebase, o site roda em **modo demonstração** (aulas de exemplo).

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
3. No GitHub, abra `assets/js/config.js` → lápis → cole os valores em `FIREBASE_CONFIG` e o seu e-mail em `PROFESSOR_EMAIL` → **Commit changes**.

### 4. Regras de segurança
Virão no arquivo `firestore.rules` (e em .txt para copiar e colar) na próxima etapa.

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
| `manifest.webmanifest` · `sw.js` | instalar no celular (PWA) |

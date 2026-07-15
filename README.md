# EnglishOS Pro
E-mail: demo@englishos.local
Senha:  Demo123!

EnglishOS Pro é um sistema full-stack de imersão em inglês, do **A1 ao C2**, pensado para transformar o idioma em parte do trabalho, das decisões, dos hábitos e da vida diária — não apenas em uma matéria de estudo.

Esta versão substitui o protótipo estático original por uma arquitetura completa, persistente e extensível, com frontend React, backend Node.js/Express, SQLite, autenticação por sessão, revisão espaçada, analytics e módulos práticos de listening, speaking, pronúncia, escrita e inglês profissional.

## O que existe no sistema

- **Command Center diário:** XP, streak, meta do dia, tarefas reais em inglês, próxima missão e diagnóstico das sete habilidades.
- **Trilha CEFR A1–C2:** 18 unidades e 54 missões integradas a vocabulário, gramática, listening, speaking, pronúncia, writing e work English.
- **Vocabulary SRS:** fila real de revisão espaçada, estados `new`, `learning`, `review` e `mastered`, intervalos adaptativos e histórico persistente.
- **Grammar Lab:** explicação, exemplos com áudio, active recall, feedback e registro de desempenho.
- **Listening Lab:** áudio via Web Speech API, controle de velocidade, ditado, compreensão, transcript e score combinado.
- **Speaking Studio:** role-plays por nível, reconhecimento de voz, fallback por texto, cobertura de linguagem-alvo e respostas-modelo.
- **Pronunciation Lab:** desafios frequentes para brasileiros, minimal pairs, instruções físicas, gravação e sinal prático de inteligibilidade.
- **Work Studio:** builders para e-mails, stand-ups, reuniões e apresentações, phrase bank e rascunhos persistentes.
- **Think in English:** journal com histórico, prompts, autoavaliação e coach determinístico de escrita.
- **Analytics:** radar de habilidades, atividade semanal, trajetória CEFR, ledger de atividades e itens concluídos.
- **Configurações e privacidade:** perfil, tema claro/escuro/sistema, English-only mode, alteração de senha e exportação completa dos dados.

## Stack

| Camada       | Tecnologia                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| Frontend     | React 19, TypeScript, Vite 8, React Router, TanStack Query                                           |
| UI           | CSS responsivo próprio, Tailwind CSS 4 como pipeline, Lucide, Recharts                               |
| Backend      | Node.js 22+, Express 5, Zod                                                                          |
| Persistência | SQLite via `node:sqlite`, WAL em arquivo local                                                       |
| Segurança    | scrypt, sessão aleatória armazenada por hash, cookie HttpOnly/SameSite, Helmet, CORS e rate limiting |
| Qualidade    | TypeScript strict, Vitest, Supertest, oxfmt, build com code splitting                                |

## Execução local

### Pré-requisitos

- Node.js **22.12 ou superior**
- npm 10 ou superior
- Chrome, Edge ou outro navegador moderno para recursos de fala

### Instalação

```bash
npm install
cp .env.example .env
npm run dev
```

O frontend abre em `http://localhost:5173` e a API em `http://localhost:3333`.

### Conta demonstrativa

Quando `SEED_DEMO_USER=true`, o backend cria automaticamente:

```text
E-mail: demo@englishos.local
Senha:  Demo123!
```

A conta demo já contém progresso, atividades, tarefas, vocabulário, journal e analytics para facilitar a avaliação do produto.

## Scripts

```bash
npm run dev           # frontend e API em modo watch
npm run dev:web       # apenas Vite
npm run dev:api       # apenas API Node.js
npm run typecheck     # TypeScript strict no cliente e no servidor
npm test              # testes unitários e de integração
npm run build         # build de produção completo
npm start             # inicia o servidor compilado e serve o frontend
npm run format        # formata o código
npm run format:check  # valida formatação
npm run check         # format check + testes + build
npm run db:reset      # remove o banco local de desenvolvimento
npm run clean         # remove artefatos de build e cobertura
```

## Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste conforme necessário:

```dotenv
PORT=3333
DATABASE_PATH=server/data/englishos.db
CLIENT_ORIGIN=http://localhost:5173
SESSION_DAYS=30
NODE_ENV=development
SEED_DEMO_USER=true
```

| Variável         | Função                                             |
| ---------------- | -------------------------------------------------- |
| `PORT`           | Porta da API/servidor de produção                  |
| `DATABASE_PATH`  | Arquivo SQLite; use volume persistente em produção |
| `CLIENT_ORIGIN`  | Origem permitida no desenvolvimento                |
| `SESSION_DAYS`   | Duração da sessão autenticada                      |
| `NODE_ENV`       | `development`, `test` ou `production`              |
| `SEED_DEMO_USER` | Cria ou não a conta demo                           |

## Build e produção

```bash
npm ci
npm run check
NODE_ENV=production DATABASE_PATH=/var/lib/englishos/englishos.db npm start
```

Em produção, o Express serve os arquivos de `dist/`, mantém a API sob `/api` e usa fallback de SPA para as rotas do React Router.

O build usa lazy loading por rota. Telas como analytics e gráficos são carregadas sob demanda, em vez de entrar integralmente no bundle inicial.

## Docker

```bash
docker compose up --build
```

A aplicação fica disponível em `http://localhost:3333`. O banco é persistido no volume `englishos_data`.

Para uma instalação real, altere `SEED_DEMO_USER` para `false`, use TLS no proxy reverso e mantenha o volume de dados protegido por backup.

## Organização do repositório

```text
englishos-pro/
├── server/                 # API, autenticação, banco, domínio e rotas
│   ├── routes/
│   ├── services/
│   └── utils/
├── shared/                 # contratos TypeScript compartilhados
├── src/
│   ├── api/                # client HTTP tipado
│   ├── auth/               # estado e guards de autenticação
│   ├── components/         # shell e componentes reutilizáveis
│   ├── data/               # currículo e conteúdo pedagógico
│   ├── hooks/              # speech e tema
│   ├── pages/              # módulos funcionais
│   └── utils/              # scoring, datas e coach de escrita
├── tests/                  # testes unitários e integração da API
├── docs/                   # arquitetura, aprendizagem e auditoria
└── scripts/                # manutenção local
```

## Persistência e modelo de progresso

Toda evidência relevante vira uma `activity`. O serviço de progresso usa esse registro para atualizar:

- XP total e XP diário;
- streak atual e maior streak;
- domínio por habilidade;
- atividade semanal;
- missões concluídas;
- ledger recente.

O vocabulário possui estado próprio porque sua agenda de revisão precisa continuar existindo independentemente do histórico de atividades.

## Limitações conscientes

- Speech recognition depende do suporte do navegador e normalmente exige contexto seguro em produção (`HTTPS`). Sempre existe fallback por texto.
- O score de pronúncia mede reconhecimento prático, não substitui análise fonética humana.
- O coach de escrita é determinístico e privado; ele aponta sinais estruturais, mas não pretende substituir revisão linguística avançada com um modelo de IA.
- SQLite é adequado para uso individual e pequenos times. Para grande concorrência, a camada de repositório pode evoluir para PostgreSQL sem alterar os contratos do frontend.

Mais detalhes estão em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/LEARNING_SYSTEM.md](docs/LEARNING_SYSTEM.md) e [docs/AUDIT.md](docs/AUDIT.md).

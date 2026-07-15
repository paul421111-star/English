# Arquitetura do EnglishOS Pro

## Objetivos arquiteturais

O sistema foi desenhado para quatro propriedades principais:

1. **Uso diário real:** os módulos precisam gerar saídas úteis para trabalho e vida, não apenas respostas de quiz.
2. **Evidência persistente:** todo ciclo de prática relevante deve sobreviver ao navegador e alimentar o diagnóstico.
3. **Progressão extensível:** conteúdo, skills e níveis precisam crescer sem transformar cada tela em um estado isolado.
4. **Operação simples:** uma instalação local deve funcionar com um único processo Node.js e um arquivo SQLite.

## Visão de alto nível

```text
Browser
  ├─ React Router (rotas por módulo, lazy loading)
  ├─ TanStack Query (cache, invalidação e estado remoto)
  ├─ Web Speech APIs (TTS e reconhecimento, quando disponíveis)
  └─ fetch /api com cookie de sessão
             │
             ▼
Express 5
  ├─ Helmet / CORS / compression / rate limiting
  ├─ autenticação e validação Zod
  ├─ rotas de domínio
  ├─ services de usuário e progresso
  └─ SQLite parametrizado
             │
             ▼
englishos.db
  ├─ users / profiles / sessions
  ├─ progress / activities / skill_mastery
  ├─ vocabulary_reviews
  ├─ journal_entries
  ├─ daily_tasks
  └─ work_drafts
```

## Frontend

### Estado remoto

O frontend não duplica progresso em `localStorage`. TanStack Query trata o backend como fonte de verdade e invalida somente as consultas afetadas após uma mutação.

Exemplos:

- uma revisão de vocabulário invalida `vocabulary-state`, `dashboard` e `progress`;
- um journal salvo invalida `journal`, `dashboard` e `progress`;
- uma tarefa alterada invalida `tasks` e `dashboard`.

### Roteamento e carregamento

Cada módulo de aprendizagem é um chunk assíncrono. O shell, autenticação e guards permanecem no bundle inicial; gráficos e conteúdo pesado só são baixados quando a rota correspondente é aberta.

### Falhas e degradação

- `ErrorBoundary` cobre erros de renderização;
- estados de loading e empty state são explícitos;
- speech recognition tem fallback por texto;
- síntese de voz informa disponibilidade pelo estado do hook;
- mutações exibem estados de loading e bloqueiam envios duplicados.

## Backend

### Separação de responsabilidades

- `routes/`: protocolo HTTP, schemas e status codes;
- `services/`: regras agregadas de usuário e progresso;
- `utils/`: segurança, datas, SRS e respostas auxiliares;
- `db.ts`: conexão, schema e seed demonstrativo;
- `shared/`: contratos que precisam existir nos dois lados.

### Autenticação

1. A senha é derivada com `scrypt` e salt aleatório.
2. O login cria um token criptograficamente aleatório.
3. Apenas o SHA-256 do token é salvo no banco.
4. O token bruto fica em cookie `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
5. A troca de senha revoga as outras sessões.
6. Endpoints de login/registro possuem rate limiting.

Essa estratégia evita armazenar tokens utilizáveis no banco e reduz a superfície de XSS/CSRF para uma SPA same-origin.

### Activity ledger

`activities` é o log canônico de aprendizagem. Uma atividade contém:

- skill;
- tipo e título;
- XP e score;
- duração;
- data local do usuário;
- `item_id` para rastrear missão concluída;
- metadata serializada para evolução futura.

`recordActivity` executa a atualização de XP, streak e skill mastery na mesma transação da atividade.

### Skill mastery

O score de cada habilidade é uma média móvel com peso de histórico limitado. O limite impede que centenas de sessões antigas tornem o sistema incapaz de reagir à performance recente.

### Spaced repetition

O scheduler mantém:

- repetições consecutivas;
- intervalo em dias;
- ease factor;
- próximo vencimento;
- acertos e erros;
- estado pedagógico.

`again` reinicia a sequência e agenda revisão curta. `hard`, `good` e `easy` expandem o intervalo com intensidades diferentes. Cards maduros passam a `mastered`, mas continuam podendo voltar à fila conforme a agenda.

## Modelo de dados

### Identidade

- `users`: credenciais e nome;
- `profiles`: nível, objetivo, metas, tema e onboarding;
- `sessions`: sessões revogáveis com expiração.

### Aprendizagem

- `progress`: agregado rápido de XP e streak;
- `activities`: ledger imutável de evidências;
- `skill_mastery`: diagnóstico por habilidade;
- `vocabulary_reviews`: memória e agenda SRS.

### Vida real

- `daily_tasks`: ações do dia que colocam inglês fora da aplicação;
- `journal_entries`: produção escrita e pensamento em inglês;
- `work_drafts`: entregáveis profissionais reutilizáveis.

## Segurança e integridade

- queries parametrizadas em todos os acessos ao banco;
- validação Zod nas fronteiras HTTP;
- limites de tamanho para strings e JSON;
- cookies não acessíveis ao JavaScript;
- CORS restrito no desenvolvimento e desativado em produção same-origin;
- CSP, headers defensivos e remoção de `x-powered-by`;
- limite de 1 MB por body JSON;
- foreign keys e cascade delete;
- WAL e `busy_timeout` para melhor comportamento do SQLite em arquivo.

## Evolução recomendada

Quando o produto precisar de múltiplas organizações, alta concorrência ou conteúdo administrável, a sequência natural é:

1. introduzir uma interface de repositório e migrar SQLite para PostgreSQL;
2. separar catálogo pedagógico do bundle e criar CMS/editor interno;
3. adicionar fila de jobs para análise assíncrona de áudio e escrita;
4. armazenar mídia em object storage;
5. criar autorização por tenant e papéis;
6. instrumentar tracing, métricas e logs estruturados;
7. adicionar testes E2E em CI com navegador suportado.

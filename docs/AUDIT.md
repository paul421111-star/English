# Auditoria do projeto original e reconstrução

## Escopo revisado

A versão recebida foi descompactada e todos os arquivos de configuração, código-fonte, conteúdo e metadados do projeto foram examinados antes da reconstrução.

## Estado original

O projeto inicial era um protótipo React/Vite visualmente organizado, com páginas para dashboard, vocabulário, gramática, conversação, listening, pronúncia e progresso. Havia conteúdo inicial útil e uma boa direção de produto.

Os principais limites encontrados foram:

- ausência completa de backend e banco de dados;
- progresso dependente de `localStorage`;
- ausência de usuário, autenticação e sessão;
- navegação e estados predominantemente simulados;
- sem revisão espaçada real;
- sem modelo unificado de atividade, XP, streak e domínio;
- sem uso consistente das rotas como unidades do produto;
- sem testes automatizados;
- sem build/deploy documentado;
- sem ferramentas de inglês integradas ao trabalho real;
- sem escrita persistente, tarefas diárias ou exportação de dados;
- sem tratamento sistemático de loading, falha, empty state e responsividade avançada.

## Decisões de reconstrução

Em vez de aplicar patches isolados, a estrutura foi refeita como aplicação full-stack. O conteúdo aproveitável foi preservado em `src/data/legacyContent.ts` e integrado a módulos novos.

As mudanças centrais foram:

- domínio compartilhado em TypeScript;
- API Node.js/Express;
- SQLite com foreign keys, índices e WAL;
- autenticação por sessão segura;
- ledger de atividades e agregados de progresso;
- currículo completo A1–C2;
- SRS de vocabulário;
- listening e speaking com Web Speech APIs;
- Work Studio e journal;
- analytics reais;
- tema, English-only mode e backup;
- code splitting por rota;
- testes unitários e de integração;
- Docker, CI e documentação operacional.

## Critérios usados na validação

- TypeScript strict no frontend e no backend;
- build de produção do cliente e servidor;
- testes do scheduler SRS;
- testes de scoring de listening e speaking;
- fluxo de API com registro, cookie, perfil, atividade, progresso, vocabulário, tarefa, journal, work draft, backup e logout;
- smoke test do servidor compilado servindo frontend e API;
- auditoria de dependências sem vulnerabilidades conhecidas no momento do build.

## Resultado

A aplicação deixou de ser uma coleção de telas locais e passou a ser um sistema operacional de aprendizagem com identidade, persistência, progressão, evidência, uso profissional e base técnica para evolução contínua.

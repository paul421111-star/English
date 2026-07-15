# Security policy

## Supported version

A versão mantida neste repositório é a `2.x`.

## Relato responsável

Não publique credenciais, dumps de banco, tokens de sessão ou detalhes exploráveis em uma issue pública. Envie o relato ao responsável pelo deployment com:

- endpoint ou componente afetado;
- passos mínimos de reprodução;
- impacto esperado;
- ambiente e versão;
- sugestão de mitigação, quando houver.

## Controles presentes

- password hashing com scrypt e salt aleatório;
- tokens de sessão aleatórios armazenados somente por hash;
- cookie HttpOnly, SameSite e Secure em produção;
- revogação de sessão e expiração;
- rate limiting em autenticação;
- validação Zod;
- queries parametrizadas;
- Helmet/CSP;
- limite de body JSON;
- CORS restrito ao frontend em desenvolvimento;
- sem secrets versionados.

## Checklist de produção

- usar HTTPS obrigatório;
- desativar a conta demo (`SEED_DEMO_USER=false`);
- proteger e fazer backup do volume SQLite;
- executar com usuário não-root;
- limitar acesso ao arquivo do banco;
- usar proxy reverso com logs e rate limiting adicional;
- manter Node.js e dependências atualizados;
- executar `npm audit`, testes e build em cada release.

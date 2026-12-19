# Arquitetura Bun-first

## Decisão

A FACODI usa Bun 1.5.0 para dependências, scripts locais, lint, type checking e
testes de scripts. Não é Bun-only: Vite mantém os transforms de StyleX/PWA,
Vitest executa os testes de UI que dependem desses plugins, Playwright executa
browser tests, Cloudflare Workers serve a aplicação e as Edge Functions seguem
o runtime suportado pelo Supabase.

Criar workspaces, um servidor Bun ou acesso PostgreSQL direto via `Bun.SQL` não
resolve nenhum problema atual. O projeto continua uma aplicação e não há
fronteira de serviço que justifique essas camadas. APIs Bun também não entram
em `src/`, `src/worker/` ou `supabase/functions/`.

## Funcionalidades adotadas

- `bun install --frozen-lockfile` em CI e Docker;
- `bun run` como interface única dos comandos;
- `bun lint` com a configuração ESLint compatível existente;
- `bun check` nos tsconfigs da aplicação e do tooling;
- `bun test` nos testes de scripts compatíveis com Node;
- `bun build` para validar sintaticamente a pipeline YouTube sem executá-la;
- `Bun.write` no registo efémero da revisão Cloudflare;
- runtime Bun em todas as automações GitHub e no builder Docker.

Não foram adotados `Bun.serve`, `Bun.SQL`, `bun:sqlite`, FFI ou executáveis AOT:
não há servidor local de produção, cliente SQL autorizado local, persistência
SQLite de aplicação, integração nativa ou ferramenta distribuível que os
justifique.

## Compatibilidade de testes

| Superfície | Comando | Motivo |
|---|---|---|
| Scripts e contratos Node | `bun run test:node` | `bun test` passa a suite compatível |
| React/StyleX | `bunx vitest run` | Requer plugins de `vitest.config.ts` |
| Edge Function de email | `bun run test:email` | Vitest com configuração específica |
| Browser/PWA | `bun run test:e2e` | Playwright e Chromium |
| Cloudflare pós-deploy | `bun run test:workers:smoke` | Execução local Bun; runtime servido pela Cloudflare |

## Runtimes preservados

- **Browser/PWA:** Vite e apenas APIs Web; nenhuma importação Bun.
- **Cloudflare Worker:** continua em `src/worker`, Web Standards e `nodejs_compat`.
- **Supabase:** PostgreSQL, Auth, RLS, RPCs, Storage e Edge Functions continuam
  autoritativos. `Bun.SQL` é restrito a ferramentas futuras com ligação
  explicitamente autorizada e não substitui o cliente Supabase.
- **Scripts administrativos:** podem usar Bun quando respeitarem os mesmos
  limites de secrets, RLS e consentimento das ferramentas atuais.

## Segurança e dependências

O CLI `eslint` foi removido das dependências diretas; `bun lint` executa as
mesmas regras da configuração existente e mantém os plugins JavaScript de
StyleX/React Refresh. As
dependências usadas pelos imports dinâmicos, builds especializados e testes
não foram removidas com base apenas em pesquisa textual.

`bun audit --production` passou sem advisories. O audit geral corrigiu duas
ocorrências transitivas de `semver`. Quatro advisories moderadas permanecem em
`glob`/`minimatch`, trazidas pelo `workbox-build` do `vite-plugin-pwa`; não foram
forçadas por `overrides` incompatíveis nem foi feita uma migração maior da PWA
num PR de ferramentas.

## Fonte de referência

- [Bun 1.5 release notes](https://bun.com/blog/bun-v1.5.md), publicadas em
  18 de dezembro de 2026;
- `bun check`, `bun lint`, `bun test` e `bun audit` foram executados localmente
  nesta versão.

  ## Medições locais

  Baseline e resultado foram medidos no mesmo Linux aarch64, cache já existente e
  com `bun install --frozen-lockfile`. Foram feitas uma medição de cada comando,
  não um benchmark estatístico; tempos de build/teste podem variar com carga.

  | Indicador | Antes (Bun 1.4.5) | Depois (Bun 1.5.0) | Variação |
  |---|---:|---:|---:|
  | Dependências diretas | 60 | 59 | -1 |
  | Entradas do lockfile | 923 | 924 | +1 |
  | Tamanho de `node_modules` | 746 MiB | 747 MiB | +1 MiB |
  | Instalação congelada | 3,731 s | 3,627 s | -2,8% |
  | Lint completo | 6,760 s | 0,431 s | -93,6% |
  | Typecheck completo | 18,184 s | 0,637 s | -96,5% |
  | Build completo | 5,580 s | 6,108 s | +9,5% |
  | Suite unitária completa | 87,173 s | 93,389 s | +7,1% |
  | Scripts Node-compatíveis | 0,429 s | 0,192 s | -55,2% |
  | `dist` | 9.099.280 bytes | 9.099.280 bytes | 0% |
  | 10 maiores chunks JS | 1.834.469 bytes | 1.834.469 bytes | 0% |

  As entradas adicionais do lockfile resultam da resolução segura das correções
  transitivas, sem aumento material da instalação. O acréscimo observado no build
  e no Vitest é de uma corrida única e não foi tratado como benefício ou regressão
  causal. O pico de memória não foi medido porque o ambiente não fornecia
  `/usr/bin/time`; não foi inventada uma estimativa.

  ## Validação funcional

  - 1.225 testes Vitest;
  - 102 testes de scripts sob `bun test`;
  - 61 testes de email;
  - 3 testes dos orçamentos de build;
  - 180 testes Playwright sobre o build de produção, incluindo reflow móvel,
    acessibilidade, PWA/navegação, quatro idiomas, autenticação simulada e
    percursos de aprendizagem.

  A primeira execução Playwright completa revelou um fixture de sessão que usava
  um ref de projeto Supabase fixo, incompatível com o URL público fictício do
  build CI. O fixture passa agora a derivar a chave `sb-*-auth-token` do mesmo
  `VITE_SUPABASE_URL` do build; os 13 casos afetados e os 180 totais passaram.

## Operação

```sh
bun install --frozen-lockfile
bun run lint
bun run typecheck
bun run test
bun run build
bun run test:e2e
```

As pipelines de dados continuam explícitas e idempotentes; nunca usam `Bun.SQL`
com credenciais privilegiadas no frontend. Atualizações de dependências e
ferramentas são avaliadas separadamente das alterações de dados ou de Supabase.

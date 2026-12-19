# Frontend FACODI

React + Vite SPA, Bun, TypeScript e Supabase. Ver [operação e limites](../README.md).

## Camadas

- [src/App.tsx](../src/App.tsx): rotas lazy e guardas de acesso.
- [src/app/providers](../src/app/providers): QueryClient, i18n, Auth, tema, metadata e notificações.
- [src/integrations/supabase](../src/integrations/supabase): cliente único e tipos
  gerados do schema remoto `facodi`, reexportados pelo módulo shared.
- [src/entities/facodi](../src/entities/facodi): autorização por `app_metadata.role`
  e a regra partilhada de visibilidade de learning objects; RLS continua a ser
  a autoridade de publicação no Supabase.
- [src/entities/auth](../src/entities/auth): chamadas ao Supabase Auth nativo
  (conta, mudança de email com reenvio, sessões noutros dispositivos) e
  `authErrorKey()`, que converte códigos de erro Auth em keys i18n; mensagens
  em inglês da API nunca chegam à interface.
- [src/entities/contribution](../src/entities/contribution): submissão de playlists
  (Edge Function `facodi-submit-playlist`), filas de revisão e RPCs
  `review_playlist`/`review_study_blueprint`, e normalização dos percursos gerados.
- [src/entities/notes](../src/entities/notes): caderno de estudo pessoal.
  Contas guardam as notas em `facodi.study_notes` (RLS só do dono, sem acesso
  `anon`, ids gerados no cliente para upsert idempotente); visitantes usam
  `localStorage` (`facodi-notes:v1:guest`). Notas antigas por conta no navegador
  migram uma vez; as de visitante só migram por escolha explícita. Inclui
  ordenação, timestamps, pesquisa sem acentos entre recursos, agrupamento por
  recurso (com `object_type`) e exportação Markdown por recurso ou completa.
  A leitura privada percorre páginas ordenadas por `updated_at`/`id`, sem
  truncar o caderno no limite de linhas do servidor.
- [src/entities/suggestion](../src/entities/suggestion): sugestões de recursos
  (`facodi.resource_suggestions`, RLS do dono e editorial). `recognition.ts`
  replica a normalização de URL e a classificação de licença do trigger SQL só
  para pré-visualização; o servidor grava o `screening` autoritativo.
  `metadata.ts` consulta oEmbed/GitHub/Zenodo com `credentials: 'omit'` e
  devolve `null` em falha (preenchimento manual). A revisão usa a RPC
  `review_resource_suggestion` (4.º parâmetro opcional: UC escolhida pelo
  editor). `parseAnalysis` lê, de forma defensiva, o job
  `analysis_jobs` (`analyze_resource_suggestion`) e a sua decisão.
- Análise e publicação automática de sugestões: um trigger enfileira um job por sugestão;
  o pg_cron (`facodi-suggestion-analysis`, a cada minuto) chama, via pg_net e
  Vault, a Edge Function homónima. Esta lê metadados públicos, o histórico do
  catálogo e (Gemini) os primeiros minutos do vídeo, pede uma escolha
  estruturada entre as UCs do curso indicado e grava `result_payload`, com
  lease, 3 tentativas e limite diário (`FACODI_SUGGESTION_AI_DAILY_LIMIT`).
  Se o vídeo tiver curso indicado (`course_id`; a UC é opcional) e um match
  forte confirmado pelo segundo fornecedor (OpenAI), a RPC
  `auto_publish_resource_suggestion` publica, associa (`reviewed_by` nulo) e
  preenche descrição/tags/idioma a partir da análise, com nota de IA;
  senão fica na fila com o motivo em `result_payload.decision`. Email via
  Resend. Flags em `facodi.suggestion_pipeline_settings` (só `service_role`).
  Parar: `select cron.unschedule('facodi-suggestion-analysis')`;
  desativar só a IA: limite `0`. Detalhes em
  [suggest-ai-analysis-plan.md](suggest-ai-analysis-plan.md).
- [src/entities/course](../src/entities/course): tipos, APIs e keys do catálogo
  público, incluindo unidades e objetos educativos associados.
  `getCourseCoverage` e `listUnitOutcomes` mantêm
  o acesso ao Supabase nesta camada; os hooks apenas configuram execução,
  cache e cancelamento. As respetivas keys estão em `course.keys.ts`, sem
  alterar os formatos anteriores. A RLS pública atual exige também
  `curricular_units.published IS TRUE`; mocks HTTP não demonstram permissões
  reais. Na página de um curso, o cabeçalho e o plano carregam
  independentemente. A cobertura enriquecida, o mosaico e a secção de
  materiais partilham a leitura de relações iniciada após o plano (ou
  limitada aos materiais diretos se o plano falhar). `/courses`
  carrega os cursos públicos pela RPC `list_public_course_catalog_v1`;
  apenas instalações antigas usam o embed `curricular_units(count)`,
  paginado e com filtros explícitos de publicação. Filtra no
  cliente com `course.catalog.ts`: pesquisa sem acentos em título, código,
  resumo, instituição e escola; idioma-base; e facetas de instituição e tipo de
  curso contadas com os restantes filtros. `degree_type` é texto livre e é
  mostrado tal como está. A Biblioteca mantém a pesquisa, as facetas e as
  leituras públicas de recursos em [`entities/library`](../src/entities/library),
  com hooks em [`features/library`](../src/features/library). A leitura por
  slug é partilhada pelo detalhe, pelos percursos e pela área pessoal. No
  detalhe, `get_public_resource_context_v2` (SECURITY INVOKER) lê numa única
  chamada as UCs públicas associadas e, da trilha de vídeos aprovados da
  primeira UC, só a janela de cinco lições à volta do recurso, com o total e a
  posição (nula quando o recurso não está na trilha). A v1, com a trilha
  completa, mantém-se para clientes anteriores. Os espelhos de cursos e UCs mantêm os destinos canónicos. A
  UC e a seleção de canais da página inicial usam a consulta de vídeos
  aprovados da Biblioteca. As relações agregadas da página de curso continuam
  no domínio Curso. A RPC
  `search_public_resources_v4` (SECURITY INVOKER) oferece pesquisa sem
  acentos em título, descrição e temas, com relevância; idioma-base (`pt`
  inclui `pt-BR`); todos os tipos públicos (`published` e estado `active` ou
  `published`); e contagens exatas por tipo para a pesquisa, idioma e tema
  atuais, incluindo a área temática (ignora o filtro de tipo, para manter
  todos os tipos alcançáveis). A página começa pela pesquisa, com atalhos para
  os formatos mais usados; todos os tipos continuam disponíveis em «Mais
  filtros». Idioma, área e temas pesquisáveis ficam nesse painel recolhido;
  os filtros ativos mantêm chips removíveis mesmo quando o painel está
  fechado. Na Biblioteca, a consulta de temas só é montada ao abrir o painel.
  Sem pesquisa, idioma, tipo ou área, reutiliza a resposta de temas já
  carregada pela página inicial enquanto estiver válida em cache. A página
  inicial seleciona os seis temas mais frequentes; o painel mantém a lista
  completa na ordem devolvida pela RPC.
  Na primeira página sem filtros, `ResourceDiscovery` reutiliza os hooks
  públicos de módulos e sequências para mostrar uma entrada de cada tipo,
  com erros e estados vazios independentes da biblioteca. Esta descoberta
  deixa de ocupar espaço ao pesquisar, filtrar ou paginar.
  Ver [proposta e limites do explorador](resources-learning-explorer.md).
  Em `/cultura`, [`entities/culture`](../src/entities/culture) mantém os
  contratos do catálogo e da revisão editorial. A página pública e o
  seletor de vídeos dos percursos usam a mesma consulta em
  [`features/culture`](../src/features/culture); as filas de revisão têm
  chaves privadas por utilizador. `metadata.culture.version = 1` identifica
  os metadados culturais. Um tema fora do vocabulário dos filtros não recebe rótulo
  traduzido nem impede a leitura de coleção e realização. No detalhe,
  os créditos continuam reservados a referências públicas com o contrato,
  o âmbito e a fonte válidos.
  O detalhe de curso inicia a informação principal e as UCs em paralelo,
  com cache, loading, erro e retry independentes. Materiais associados usam
  joins filtrados de `learning_object_relations` para filhos publicados,
  preservando posição, prioridade editorial e deduplicação sem pedidos
  subsequentes de objetos. O grafo de módulos lê ambas as direções num único
  pedido; o contexto curricular não bloqueia os materiais do módulo.
  No leitor, a aula aparece antes dos materiais complementares; só a
  conclusão espera pela leitura dos materiais. O contexto curricular, não
  utilizado nesse leitor, é consultado apenas na página nativa do módulo.
  Ambos apresentam autoria, instituição, ano e tipo quando declarados na
  fonte ligada. A consulta existente projeta apenas os campos públicos de
  proveniência. No leitor, a referência curada prevalece sobre o mesmo URL
  nos metadados da aula, sem duplicar o link original nem inferir licença.
  [readAllPages](../src/shared/api/supabase/pagination.ts) centraliza a
  paginação completa de coleções sem devolver sucesso parcial em erro.
  As RPCs JSON de estudo passam por
  [publicLearning.api.ts](../src/entities/course/publicLearning.api.ts),
  com nomes/argumentos gerados, validação Zod e cancelamento.
  No detalhe da sequência, `get_public_editorial_playlist_v3` reaproveita a
  leitura canónica v2 e inclui, sob RLS, o documento publicado ligado por
  `original_facodi_study_guide`. O guia não depende de prefixo de slug nem de
  lote de curadoria e não volta a descarregar as lições. Ligações aprovadas
  e importações históricas já públicas são elegíveis; o estado de revisão
  não é inferido nem reescrito. Sem guia, não há painel; um guia malformado
  não impede a reprodução da sequência.
  A mesma leitura assinala `show_study_reflection` apenas nas lições
  cuja relação aprovada e visível pede esse painel. Reutilizar o vídeo
  noutra sequência não copia o painel. O conteúdo da reflexão continua
  a ser consultado só quando a lição é selecionada fora do modo de foco.
  A Biblioteca lê a reflexão publicada pela relação entre vídeo e atividade,
  com vínculo aprovado a uma UC e a um curso públicos, sem depender de IDs
  de cursos ou lotes de curadoria. Só as relações de lição que pedem o painel
  entram na lista de sequências; um vídeo pode ter reflexão sem essa lista.
  No detalhe de recurso da Biblioteca, `get_public_resource_context_v2`
  procura relações pelo ID do recurso antes de filtrar a aprovação. Só a
  primeira UC publicada e visível fornece o percurso de vídeos, na mesma
  leitura e sob as políticas de acesso do utilizador.
  A RPC devolve só a pergunta, a atividade e os links apresentados. Reutiliza
  uma leitura das relações do vídeo, mantendo as políticas de publicação.
  As sequências da UC reutilizam `unitQueryOptions` (incluindo o prefetch),
  sem repetir a identificação da unidade, e chamam diretamente
  `list_public_editorial_sequences_v2`. O wrapper SQL por caminho executa
  essa mesma função, mas produziu timeouts na amostra remota; não é usado
  como fallback. Erros de autorização ou disponibilidade continuam visíveis.
  As RPCs privadas `*_curricular_module_progress_v2` não estão instaladas;
  continuam condicionadas ao opt-in editorial, ausente nos cursos e UCs
  públicos verificados em 4 de dezembro de 2026. Não ativar nem substituir
  silenciosamente esse contrato.
- [src/entities/sequence](../src/entities/sequence): sequências de estudo
  (playlists editoriais). Leitura pública pelas RPCs
  `list_public_editorial_sequences_v1`, `get_public_editorial_playlist_v2` e
  `list_public_sequences_for_video_v1`; a página de vídeo usa a última para
  ligar à sequência na aula correspondente. `/sequences` pesquisa título,
  descrição e código da UC, filtra idioma (incluindo variantes regionais) e
  pagina com estado na URL. Progresso privado em
  `facodi.editorial_playlist_progress`. O papel
  `authenticated` só pode atualizar `last_position_seconds`/`completed_at`, por
  isso a gravação faz update e, sem linha, insert (sem upsert que reescreva a
  chave). As capas usam `hqdefault` do YouTube.
- [src/features/sequences](../src/features/sequences): consultas públicas e
  `useSequenceProgress` (alternância otimista, posição best-effort, reset).
- [src/features/auth](../src/features/auth): Auth nativo, hidratação, PKCE e
  invalidação de cache na mudança de identidade/papel.
- [src/features/courses/queries](../src/features/courses/queries): TanStack Query
  para catálogo público, conteúdo editorial e contagens administrativas.
- [src/features/contributions/queries](../src/features/contributions/queries):
  TanStack Query para contribuições e revisão editorial, com keys privadas por utilizador.
- [src/features/suggestions/queries](../src/features/suggestions/queries):
  TanStack Query para as sugestões do utilizador, a fila editorial e os
  publicados automaticamente nos últimos 14 dias (só editores).
- [src/features/notes](../src/features/notes): `useNotebook`/`useResourceNotes`;
  TanStack Query com escrita otimista e rollback para contas,
  `useSyncExternalStore` entre separadores para visitantes; `useNoteActions`
  partilha o feedback de gravação e a eliminação com desfazer.
- [src/components](../src/components): apresentação, formulários e primitivas FACODI.
  [src/components/profile](../src/components/profile) compõe `/profile`: dados da
  conta, segurança e sessões, preferências do navegador e contribuições.
  [src/components/notes](../src/components/notes) compõe o caderno lateral
  não modal (`?notes=open`), a linha de marcos sob o vídeo, o resumo no
  dashboard e a página `/notes` (pesquisa `?q=`, `?tag=` e `?view=` no URL,
  sem indexação). [StudyVideo.tsx](../src/components/resource/StudyVideo.tsx)
  integra o mesmo caderno nos players das unidades e sequências: as notas
  pertencem ao recurso de vídeo, não à página que o incorpora. `?v=` mantém
  a aula selecionada; `?t=` inicia o vídeo nesse instante e é removido ao
  trocar de aula. A troca reinicia o relógio e o formulário; as notas gravadas
  são partilhadas com a página do recurso. O retorno do login mantém a página,
  a aula e o estado do caderno. [youtubeBridge.ts](../src/components/resource/youtubeBridge.ts)
  lê o tempo do embed `youtube-nocookie` via `postMessage` (origem validada) e
  envia `seekTo`; `?t=<segundos>` define o início do vídeo.
  [VideoSequences.tsx](../src/components/sequence/VideoSequences.tsx) mostra
  sequências editoriais que incluem a aula, a posição e o progresso concluído
  privado da conta autenticada.
  [src/components/catalog](../src/components/catalog) partilha a barra de
  pesquisa (`SearchInput` com debounce), os grupos de facetas (linha deslizável
  em mobile com `scroll`) e `ActiveFilters`: total de resultados anunciado e um
  chip removível por filtro do URL, usado em `/resources` e `/sequences`.
  [src/components/suggestion](../src/components/suggestion) mostra o
  reconhecimento por etapas (`useStagedReveal`, sem animação com
  `prefers-reduced-motion`), os sinais de triagem, a escolha da unidade e o
  resultado da análise (`SuggestionAnalysis`), incluindo a publicação
  automática ou o motivo de revisão lidos de `result_payload.decision`.
- [src/pages](../src/pages): composição das páginas, sem acesso direto a dados.
- [src/shared/lib/validation.ts](../src/shared/lib/validation.ts): validação
  centralizada com Zod; formulários usam React Hook Form.
- [src/shared/lib/preferenceStorage.ts](../src/shared/lib/preferenceStorage.ts):
  idioma (`i18nextLng`) e tema (`facodi-theme`) ficam em `sessionStorage`; só
  passam a `localStorage` depois de o visitante ligar «Lembrar idioma e tema»
  (em `/cookies` e no perfil). Usa sempre este módulo e o `useTheme` de
  [src/shared/theme](../src/shared/theme) em vez de escrever no `localStorage`;
  um novo armazenamento no navegador exige atualizar a política de cookies.
- [src/shared/lib/pwa.ts](../src/shared/lib/pwa.ts): runtime da app instalada,
  iniciado em `main.tsx` antes do render. Guarda o `beforeinstallprompt` (o
  convite a instalar só aparece no menu e num cartão dispensável em `/my`; em iOS
  mostra os passos de Partilhar), expõe ligação e modo standalone, e protege as
  atualizações: uma nova versão do service worker só recarrega na mudança de
  página seguinte, nunca a meio de uma tarefa; apps retomadas verificam
  atualizações ao voltar ao primeiro plano (no máximo a cada 15 min). Se um
  deploy remover um chunk ainda referenciado (`vite:preloadError`), recarrega
  uma única vez por minuto (`facodi-stale-bundle-reload`) em vez de deixar a
  página em branco.
- [src/components/layout/MobileTabBar.tsx](../src/components/layout/MobileTabBar.tsx):
  barra inferior abaixo de 800 px (Início ou A minha FACODI, Explorar, Caminhos,
  Cultura, Caderno). Os destinos vêm de `mobileTabs()` em
  [navigation.ts](../src/shared/lib/navigation.ts), que o menu do cabeçalho usa
  para não repetir estas áreas. A barra respeita as safe areas, compacta-se em
  paisagem baixa e esconde-se enquanto o teclado virtual edita texto; na app
  instalada o cabeçalho mostra «Voltar» fora das raízes das áreas.
- [src/i18n/locales](../src/i18n/locales): quatro idiomas, um único conjunto de keys.
  Inglês é o fallback eager; português, espanhol e francês são importados
  quando selecionados. O arranque aguarda `i18nReady`. PT/EN mantêm precache
  para utilização offline; ES/FR ficam em cache após utilização. O build
  verifica a separação dos chunks e a política de precache/preload.
  A separação reduz o JS inicial do HTML, mas visitantes PT continuam a
  carregar o português e o fallback inglês; não implica melhoria de LCP.
- [src/i18n/languages.ts](../src/i18n/languages.ts): fonte única dos quatro
  idiomas (interface e conteúdo), com endónimos, `isLanguage()` e
  `resolveLanguage()`. O leitor de cursos traduz a sua interface no idioma do
  curso com `useTranslation(undefined, { lng })`, não com dicionários locais.

Consultas públicas têm filtros explícitos mesmo em sessões editoriais.
Consultas editoriais têm keys com identidade, cancelamento e limpeza de cache.
Writes exigem uma linha devolvida; uma atualização sem linha não é tratada como
sucesso. Apenas publicação/arquivamento mudam estados; edição não apaga campos
avançados que não estejam no formulário.

HTML é sanitizado com DOMPurify e allowlist de elementos de texto, sem scripts,
frames, estilos ou eventos. Links para recursos externos só aceitam HTTP(S).

## Componentes e design system

O [design system](../DESIGN.md) descreve a identidade visual; os tokens HSL
vivem em [index.css](../src/index.css) e são expostos pelo
[Tailwind](../tailwind.config.ts). Não substituir a paleta nem pressupor que
uma primitiva presente em `components/ui` está necessariamente em uso.

- **Primitivas** em [components/ui](../src/components/ui) fornecem elementos
  visuais e comportamentos Radix. `Button` aceita as variantes `default`,
  `destructive`, `outline`, `secondary`, `ghost`, `link`, `hero` e `accent`,
  os tamanhos `default`, `sm`, `lg`, `xl` e `icon`. Usa `layout="contextual"`
  para ações com texto que pode quebrar e `asChild` para preservar a
  semântica dos links. `BackLink` é o padrão de retorno com seta.
- O POC StyleX migrou `CountProgressTrack` e `SequenceProgress`. Novas
  primitivas partilhadas e migrações locais devem seguir o
  [contrato de arquitetura frontend](facodi-frontend-component-architecture.md).
  Tailwind continua nos componentes ainda não migrados; não acrescentes
  classes utilitárias aos componentes StyleX.
- **Partilhados** em `components/layout`, `components/catalog` e
  `components/auth` compõem navegação, estados e campos. `PageState` cobre
  loading, vazio e erro com retry; `SearchInput` mantém um draft local e
  debounce para pesquisas sincronizadas com o URL.
- **Domínio** fica nos restantes diretórios de `components`; páginas em
  `pages` compõem os fluxos e hooks em `features` coordenam o estado remoto.
  Não mover chamadas Supabase para primitivas visuais.

Exemplo de navegação com estilo de botão, sem perder a semântica de link:

```tsx
<Button asChild layout="contextual" variant="outline">
  <Link to="/courses">{t('nav.courses')}</Link>
</Button>
```

Usa os [tokens StyleX](../src/shared/design) em componentes novos ou migrados.
Reserva `cn()` para o legado. Em fundos de marca claros, usa o primeiro plano
`brandInk`; acompanha as cores de tipo e estado com texto ou ícone. Mantém a
geometria quadrada e verifica os temas claro e escuro.

Para formulários, reutiliza validações partilhadas, React Hook Form quando
adequado e o `FormField` de autenticação quando aplicável. Associa labels,
ajudas e erros aos campos, desativa submissões pendentes e anuncia erros ou
sucesso no contexto adequado. Texto visível e nomes acessíveis usam os quatro
locales. Usa `AlertDialog` para confirmações que exigem decisão explícita e
`Sheet` para painéis laterais, preservando o comportamento de foco e Escape
do Radix. Botões só com ícone precisam de nome acessível; ícones decorativos
devem ser ocultos aos leitores de ecrã. Testa teclado, ecrãs pequenos,
conteúdo comprido e reduced motion nas interações alteradas.

## Páginas legais

`/privacy`, `/terms`, `/cookies`, `/copyright`, `/accessibility` e `/legal`
são rotas públicas renderizadas por
[LegalDocument](../src/components/legal/LegalDocument.tsx). O conteúdo vive
nos locales em `legal.<documento>` (`title`, `description`, `lead`, `summary`,
`sections` com `body`, `items`, `table` ou `facts`); não há CMS nem tabelas
para textos legais. Links no texto usam a sintaxe `[rótulo](/rota#secção)`,
interpretada por [LegalRichText](../src/components/legal/LegalRichText.tsx).
`legalDocuments.test.ts` garante a mesma estrutura nos quatro idiomas e que
as âncoras internas existem. Ao alterar uma política, atualize
`LEGAL_LAST_UPDATED` em
[legalDocuments.ts](../src/components/legal/legalDocuments.ts) e confirme que
o texto continua a corresponder ao funcionamento real (armazenamento no
browser, fornecedores, fluxos de conta). Dados institucionais por confirmar
usam `facts` com `pending: true` e nunca valores provisórios.

## SEO e partilha

[src/shared/seo/seo.ts](../src/shared/seo/seo.ts) é a fonte única de metadados:
descritores por página (`homeMeta`, `courseMeta`, `unitMeta`, `resourceMeta`,
`sequenceMeta`, `staticPageMeta`), builders JSON-LD (`Organization`, `WebSite`,
`BreadcrumbList`, `Course`, `LearningResource`, `VideoObject`, `ItemList`) e
`headTags()`. O módulo é puro (sem `@/` nem APIs do browser) para poder ser
reutilizado por scripts de build. As páginas usam
[PageSeo](../src/components/layout/PageSeo.tsx); estados inexistentes usam
`NoIndex`. O canonical é sempre `https://facodi.com`; o bloco `seo:start/end`
do `index.html` tem de corresponder a `homeMeta` (teste em `seo.test.ts`).
No React 19, o `react-helmet-async` só delega o hoisting ao React e não
deduplica tags: `PageSeo`/`NoIndex` reclamam o head através de `SeoScope`, e o
`FacodiLayout` só emite título, descrição e `robots` por defeito quando nenhuma
página o fez. As tags estáticas da shell (`data-seo-shell`) são removidas no
arranque, em `main.tsx`.

Depois do Vite, `scripts/generate-seo-snapshots.mjs` consulta apenas cursos,
unidades, learning objects e sequências públicos no schema `facodi`, usando
`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (sem service key nem
alterações de base de dados). Escreve um ficheiro `route.html` por rota em
`dist/`; Workers Assets serve `/route` sem redirecionar e a aplicação React
substitui o conteúdo inicial quando carrega. O mesmo conjunto de rotas cria
`dist/sitemap.xml`, ordenado e sem duplicados, queries, rotas privadas ou datas
de alteração inventadas. Não existe sitemap manual em `public/`.
`dist/llms.txt` oferece um mapa resumido; `dist/llms-full.txt` contém títulos,
descrições e ligações de todas as páginas públicas. Estes ficheiros e
`robots.txt` são servidos diretamente por Workers Assets, sem consultas à base
de dados no pedido, e revalidados após cada deploy.
O service worker não precacheia snapshots de detalhes ou ficheiros de descoberta. Em
builds de CI com URL `.invalid`, só são gerados snapshots das páginas estáticas.
O leitor faz paginação por UUID e verifica contagens; as sequências vêm dos
objetos públicos que satisfazem os mesmos critérios de candidatos do diretório
editorial. O build não consulta RPCs de contagens/aulas, `learning_object_relations`
ou `youtube_videos`. Não publica nomes de aulas, contagens ou associações
curriculares que não tenha lido; os detalhes continuam disponíveis na aplicação.
O export independente `bun run seo:export` mantém a validação do grafo completo,
mas não é uma dependência nem uma cache do deploy.
Erros no catálogo essencial, variáveis inválidas e violações dos limites XML
fazem falhar o build. Não se publica um novo deploy sem os ficheiros de
descoberta; a versão anterior permanece disponível. A geração não é uma
transação única com a base de dados.
Os dados ficam congelados até ao próximo build. Para rotas sem snapshot, o
Worker serve a shell SPA com HTTP 200 nas rotas reconhecidas e 404 nas
restantes. Se a shell estiver indisponível, devolve 503 sem cache, em vez de
apresentar uma página de erro como sucesso ou como rota inexistente.

### Descoberta e operação

- `robots.txt` permite rastreio público, incluindo bots de pesquisa e IA que
  respeitem o protocolo; áreas autenticadas mantêm `noindex` e RLS.
- Canonicals usam apenas `https://facodi.com`. Não há `hreflang` inventado:
  os idiomas da interface não têm URLs públicas distintas. Snapshots usam o
  idioma conhecido do conteúdo no atributo `lang`.
- JSON-LD, Open Graph, cartões sociais e previews de imagens grandes reutilizam
  os mesmos descritores da aplicação; não são acrescentadas avaliações, autoria,
  licenças ou acreditações não verificadas.
- `llms.txt` é uma convenção experimental de descoberta, não garantia de inclusão
  em respostas de IA. `robots.txt` também não controla bots que o ignorem.
- Registar a propriedade do domínio no Google Search Console e Bing Webmaster
  Tools, verificar com uma conta autorizada e submeter `/sitemap.xml`. Não colocar
  tokens de verificação fictícios nem chaves de IndexNow no frontend.
- Após alterações editoriais que precisem de descoberta imediata, executar um
  novo build/deploy; não há cron, ping externo ou atualização em runtime.
- Validar `FACODI_WORKERS_ORIGIN=https://facodi.com bun run test:workers:smoke`
  depois do deploy e acompanhar indexação, exclusões, erros de rastreio e
  Core Web Vitals nas ferramentas dos motores.
  Rollback: restaurar o deploy anterior completo; nunca copiar um sitemap antigo
  para um novo build nem publicar exportações cuja visibilidade não foi verificada.

## Verificação

Testes co-localizados cobrem rotas/papéis, hidratação e limpeza de cache,
contratos Data API, validação, navegação e HTML. MSW simula respostas HTTP,
sem necessidade de utilizadores remotos. Playwright cobre navegação e
responsividade. Estes testes não substituem a matriz RLS com sessões reais.

O workflow `CI` concentra `bun lint`, `bun check`, cobertura Vitest, testes
Node-compatíveis em `bun test`, emails e
orçamentos do bundle. Corre em todos os PRs e nos pushes para `facodi`, evitando
repetir a mesma suite no push da branch de um PR. `test` e `test:coverage`
partilham `test:node`; a cobertura substitui, em vez de duplicar, a execução
unitária no CI. Para um teste isolado usa `bunx vitest run <caminho>`.
O workflow Cloudflare mantém o build e toda a matriz Playwright, sem repetir
lint, tipos e testes unitários. O antigo workflow `FACODI validation` foi
retirado porque todos os seus checks já estão cobertos por estes dois.

Bun 1.5 é a versão definida em `package.json`, no Docker e em todos os
workflows. `bun test` executa os testes de scripts que usam APIs compatíveis
com Node. A suite React/StyleX permanece em Vitest: a sonda de migração
demonstrou que `bun test` sem o plugin StyleX falha em `stylex.defineVars`.
Vite, StyleX, Vitest e Playwright continuam no frontend especializado; Cloudflare
Workers e Supabase Edge Functions mantêm os respetivos runtimes. A matriz,
as decisões e as métricas estão em
[facodi-bun-first.md](facodi-bun-first.md).

Após cada push em `facodi`, o workflow de smoke espera pelo check bem-sucedido
da Cloudflare para o mesmo commit e confirma que `/build-revision.txt` serve
esse SHA no domínio canónico `https://facodi.com` antes de testar as rotas.
Assim também deteta `noindex` indevido nas páginas públicas. O ficheiro é
gerado apenas em Workers Builds com `WORKERS_CI_COMMIT_SHA`, injetado pela
própria Cloudflare, e não é guardado em cache. Um check ausente, falhado ou
uma revisão diferente não são sucesso.
Sem override, o comando local `bun run test:workers:smoke` testa o preview
disponível, onde `noindex` é esperado. Nenhum destes testes substitui a
validação de dados no navegador.

## Histórico

O frontend social Tube O2 e o adaptador Odoo foram retirados da árvore ativa.
Documentos em `docs/features/facodi-curriculum*`, assets antigos e o servidor
de metadata descrevem a integração anterior, não a arquitetura FACODI atual.
Não executar/publicar configurações históricas em produção.

A interface de operações e curadoria Knowledge Factory foi retirada; o antigo
endereço editorial redireciona para a equipa editorial. Os registos históricos
permanecem no Supabase e os jobs KF/Odoo continuam inativos. A cobertura
curricular privada mantém as suas RPCs de leitura, cujo prefixo histórico `kf_`
não ativa sincronização com Odoo.


## Orçamento de performance do build

O CI existente executa `scripts/check-build-performance.mjs` depois do build.
Mede bytes gzip decimais dos scripts de entrada, preloads e CSS local referenciados
no HTML, e o total dos ficheiros JS emitidos. O relatório identifica os assets
iniciais e os dez maiores chunks, sem incluir conteúdos ou credenciais.
A referência de 2026-12-03 (commit `17846cec`, CI) foi 147 626 bytes de entrada,
381 230 bytes de JS inicial, 861 452 bytes de JS total (178 chunks); Vite indicou
18,43 kB gzip no CSS principal. Os limites são respetivamente 180, 420, 1000 e
25 kB (CSS inicial). Não confundir o total de JS emitido com bytes transferidos
na primeira visita: páginas e idiomas diferidos só são pedidos quando necessários,
e a instalação PWA tem um custo próprio. A medição estática não inclui chunks
lazy da rota, TTFB, LCP, INP, CLS nem latência do Supabase. Para estes indicadores,
consultar o workflow público de baseline e validar a revisão medida.

Não remover dependências ou primitivas com base apenas na presença de um ficheiro
ou no tamanho de `node_modules`. Confirmar imports, entradas dinâmicas, testes e
build, e atualizar `bun.lock` com Bun quando uma remoção estiver demonstrada.

### Isolamento de funcionalidades suspensas

Os gates de recolha do perfil do estudante e de impacto vivem em
`src/entities/learner/learnerProfileRelease.ts`, sem imports de validação,
consultas ou UI. `learnerProfile.ts` reexporta a mesma decisão; não duplicar
flags. O layout importa apenas o gate leve e a eventual caixa de convite é
lazy, com Suspense local. Ambas as recolhas continuam desativadas; esta
separação não é uma autorização para reativá-las. O guard do frontend não
substitui RLS ou as regras do servidor. Confirmar o efeito no bundle com os
orçamentos e os testes de perfil suspenso existentes.

# Generalização dos percursos e progresso de guias

Auditoria de 30/11/2026: as definições efetivas no Supabase confirmam quatro dependências históricas.

| RPC | Restrição atual |
| --- | --- |
| `get_my_course_study_modules_v1` | Identidade do curso IFES, lote específico, módulo publicado associado à UC; progresso do próprio utilizador. |
| `set_my_study_module_completion_v1` | Módulos publicados de dois lotes IFES; escrita com `auth.uid()`. |
| `get_public_course_year_journey_v1` | Coleções anuais do lote IFES; horas anuais e campos PPC específicos. |
| `list_public_course_creator_playlists_v1` | Curso e lote de curadoria IFES. |

O frontend deve passar o código real do curso e apresentar controlos de conclusão apenas quando a API privada confirma a associação módulo–UC. Uma resposta vazia significa ausência de guias elegíveis, não zero progresso num curso completo. Esta correção não altera dados, funções SQL ou políticas RLS.

## Próxima etapa

1. Definir explicitamente a elegibilidade de guias a partir de relações curriculares publicadas e metadados editoriais, sem tornar todos os módulos concluíveis por omissão.
2. Generalizar conjuntamente leitura e escrita, mantendo a identidade derivada de `auth.uid()`, RLS, privilégios mínimos e as restrições de publicação. Preservar a compatibilidade das funções v1 e dos registos existentes.
3. Testar duas identidades isoladas, curso inexistente, módulo não elegível, estado não publicado, conclusão e reabertura; validar regressão dos 39 guias IFES. Não publicar conteúdo privado nem utilizar contas reais para testes de escrita.
4. Substituir campos específicos de PPC e seletores fixos por dados do catálogo, generalizar o dashboard de guias e validar os quatro idiomas.
5. Validar o frontend e o backend em conjunto antes de ativar o acompanhamento em novos cursos.

A auditoria não constitui autorização de acesso adicional e não confirma a execução de testes autenticados de produção.

## Candidato v2 — 01/12/2026

O SQL em `scripts/sql-candidates/curricular_module_progress_v2.sql` não é uma migração e não deve ser aplicado em produção. A elegibilidade proposta exige uma relação curricular visível, curso/UC/módulo publicados e ativos e o booleano JSON `study_progress: true` nos metadados da relação, ou a associação IFES legada comprovada. A chave de escrita é o ID do módulo, validado no curso identificado pelo slug. O progresso continua associado ao par estudante–módulo (um módulo reutilizado mantém a mesma conclusão; resumos devem deduplicar IDs). As políticas existentes permanecem intactas, incluindo as dos caminhos comunitários.

O workflow de PostgreSQL descartável valida o contrato sobre uma fixture reduzida, não sobre o esquema integral. Antes de promover o candidato: verificar a execução contra uma cópia de staging com todas as políticas reais, testar regressão dos 39 guias IFES e caminhos comunitários, revisar privilégios e desempenho, criar a migração pelo CLI, selecionar uma UC piloto e confirmar a interface autenticada. Não ativar os módulos publicados em massa por omissão.

## Interface piloto — 01/12/2026

O componente UnitCurricularProgress é reutilizável e só é montado quando a UC possui o booleano JSON `presentation.curricular_progress: true` nos metadados. O contrato v2 continua a ser a autoridade da elegibilidade: a interface cruza os IDs e slugs devolvidos pelo RPC com os módulos públicos da UC, não apresenta controlos para resultados ausentes/contraditórios e não consulta progresso em sessões anónimas. A cache está isolada por identidade e curso; após escrita são invalidadas as caches do mecanismo curricular, IFES e comunitário do mesmo utilizador.

Preflight de leitura com papel authenticated confirmou na UC Gestão de Recursos Humanos (gestao/14181094) dois módulos visíveis: facodi-modulo-odoo19-rh-selecao e facodi-modulo-odoo19-rh-tempo. Ambos estão sem opt-in de relação e a UC está sem opt-in de apresentação. O projeto não tem branches Supabase de desenvolvimento listadas. Não foi criado um ambiente com custos adicionais nem aplicada qualquer migração ou alteração de dados. A ordem de ativação futura é: validar candidato sobre esquema integral isolado, publicar migração verificada, ativar apenas relações selecionadas, confirmar leitura/escrita com identidades de teste e finalmente ativar apresentação da UC. A desativação da apresentação não elimina progresso já guardado.

## Ação de conclusão na página de módulo

A página de módulo usa a consulta curricular privada e o mesmo botão de conclusão da UC. Os metadados de apresentação das UCs relacionadas são obtidos na consulta de contexto existente. O par curso–UC da URL é apenas uma indicação de navegação: tem de corresponder a uma UC efetivamente associada e configurada. Quando há vários contextos disponíveis, o estudante escolhe explicitamente; um contexto único pode ser selecionado automaticamente. O RPC continua a confirmar a elegibilidade do módulo. A URL canónica e as rotas do leitor existentes permanecem intactas. O código permanece inativo sem opt-in; nenhuma relação ou UC piloto foi ativada nesta alteração.

## Preflight Idiomas — 02/12/2026

A leitura anónima da ronda 48 confirmou 33 UCs publicadas nos nove cursos de idiomas, nenhuma com `presentation.curricular_progress: true`, e a ausência das funções de leitura e escrita v2 no catálogo de funções do esquema facodi. Na ronda 49 foi localizado o candidato já integrado no PR #459 e a listagem de branches de desenvolvimento retornou vazia. As duas consultas adicionais de preflight de esquema/privilégios e elegibilidade falharam por timeout; não se presume compatibilidade de produção. Nenhuma migração, política, opt-in ou registo pessoal foi alterado.

A recomendação de autoavaliação do PR #595 foi integrada com CI e qualidade Cloudflare aprovados. Usa exclusivamente o progresso audiovisual confirmado e não equivale a conclusão de módulo ou proficiência. As ligações aos guias nos percursos simples e compostos devem preservar o contexto curso–UC quando disponível, mantendo a rota canónica quando incompleto.

Próximo passo de backend: reutilizar o candidato numa cópia isolada do esquema integral, executar o contrato com identidades sintéticas, rever regressões IFES/comunidade, privilégios e desempenho, e só então promover a migração e selecionar uma UC piloto. Não ativar os 33 módulos em massa nem contornar a ausência de staging.

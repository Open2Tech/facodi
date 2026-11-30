# Emblemas de cursos

Os cursos públicos podem escolher um emblema reutilizável através do campo JSON já existente `courses.metadata.presentation.emblem`. Exemplo de configuração a incorporar no objeto de metadados (preservar as restantes propriedades):

```json
{
  "presentation": {
    "emblem": "biochemistry"
  }
}
```

A lista de valores aceites encontra-se em [courseEmblem.ts](../src/entities/course/courseEmblem.ts). Configurações ausentes ou inválidas usam o livro genérico. O frontend não carrega SVG, HTML, componentes ou URLs fornecidos pelos metadados.

Os cursos com descobertas já existentes mantêm os seus símbolos e recompensas, resolvidos pelo catálogo de descobertas. Um emblema configurado num curso novo é decorativo; não cria recompensas nem altera o progresso do aluno. A mesma configuração funciona no catálogo e na página do curso.

Não é necessária uma migração, nova tabela, nova política de acesso ou nova consulta. As alterações editoriais devem preservar os demais metadados do curso. Esta implementação não modifica os registos de produção.

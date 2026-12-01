# ADR 001 - Arquitetura inicial e base de conhecimento

Data: 30/11/2026 · Status: aceito

## Contexto

O Assistente Cypher é um copiloto para vendedores de concessionária. Começa com uma marca
(Leapmotor) e concorrentes, mas precisa crescer para várias montadoras e virar produto
para concessionárias diferentes. Toda informação precisa ter fonte, data e status.

O time já domina Node.js, Express, HTML/CSS/JS puros, SQL (PostgreSQL) e Prisma, com a
organização por módulos do projeto EasyFood.

## Decisões

1. **Mesma organização do EasyFood**: `src/modules/<dominio>/<dominio>.routes|service.js`,
   `src/modules/shared` para o que é comum, `public/` com páginas HTML e `public/js/`.
   (O documento do projeto cita Next.js/React/Tailwind. Ficou para uma fase futura;
   a API REST já está separada do front, então a troca não mexe no backend.)
2. **Ficha técnica flexível** (`Spec` com `key` + `value`), com dicionário em
   `src/modules/shared/spec-keys.js`. Serve para carro, moto ou caminhão sem nova
   migração: basta adicionar chaves.
3. **Status e fonte em tudo**: `DataStatus` (OFICIAL, ESTIMADO, NAO_CONFIRMADO) +
   `Source` + `updatedAt` em versões, specs, argumentos, mercado e documentos.
   O front mostra selo e fonte em todo dado.
4. **Catálogo carregado inteiro** (`src/database/repository.js`): o volume é pequeno, então a
   leitura carrega tudo (cache de 15 s) e busca, comparador e IA trabalham em memória.
   Sem `DATABASE_URL` o sistema roda em modo demonstração com a base inicial.
5. **IA com recuperação (RAG)**: a pergunta passa pela busca na base, e só os trechos
   encontrados vão para o modelo, com instrução de citar `[n]` e não inventar números.
   Sem chave de API, o assistente devolve os trechos (não fica fora do ar).
6. **Histórico de alterações**: todo CRIAR/ALTERAR/EXCLUIR do painel grava `AuditLog`
   com antes e depois.

## Próximos passos

- Upload de PDFs e imagens (multer + sharp, como no EasyFood) com extração de texto para `Document.content`.
- Busca semântica com embeddings (pgvector) mantendo o formato de chunk atual.
- `tenantId` (concessionária) nas tabelas para virar plataforma multi-loja.
- Importação de tabela de preços (CSV) e alerta quando um preço ESTIMADO passar de 30 dias.

## Atualização (30/11/2026)

O banco passou de PostgreSQL para **SQLite** (arquivo local, mantendo o Prisma), o mesmo do CypherProject.
Palavras-chave dos argumentos viraram coluna JSON.

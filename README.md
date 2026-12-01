# Assistente Cypher

Copiloto de vendas automotivas: fichas técnicas, comparador com concorrentes, assistente de IA
com fontes, biblioteca de argumentos e objeções, apresentação para o cliente, inteligência de
mercado, calculadora comercial e painel administrativo.

Stack: **Node.js + Express**, **HTML/CSS/JS**, **SQLite + Prisma** (organização em módulos, como o EasyFood).

> **Fichas e preços:** a base (`prisma/seed-data.js`) foi conferida em 01/12/2026 com as fichas
> técnicas oficiais (Stellantis Media Brasil para a Leapmotor, BYD Brasil e rede Geely) e, para
> preços e campanhas, com a imprensa especializada. Cada número tem a fonte com link e o selo
> *Oficial*, *Estimado* ou *Não confirmado*. Preços mudam: confira antes de fechar negócio.
> Depois de editar o arquivo, rode `npm run atualizar-fichas` (faz cópia de segurança do banco e
> não mexe nas contas de usuário).

## Rodar rápido (modo demonstração, sem banco)

```powershell
npm install
npm run dev
```

Abra http://localhost:3000. Sem `DATABASE_URL` tudo roda em memória (as alterações somem ao reiniciar).

Acessos de teste (definidos em `prisma/seed-data.js`, troque antes de produção):

| Perfil | E-mail | Senha |
|---|---|---|
| ADMIN | admin@cypher.local | cypher123 |
| VENDEDOR | vendedor@cypher.local | cypher123 |

## Com banco (SQLite)

O banco é um arquivo (`prisma/cypher.db`), igual ao CypherProject: nada para instalar.
Dois cliques em **`configurar-banco.bat`** (ou `npm run setup`): cria as tabelas, carrega a base e sobe o servidor.
No VS Code: **Terminal → Run Task → Configurar banco e iniciar**.

## Assistente de IA

Sem a chave, o assistente responde só com os trechos encontrados na base (sem gerar texto).
Para ativar:

1. Crie uma conta em https://console.anthropic.com, vá em **API Keys** e gere uma chave.
   Em **Limits**, defina um limite mensal de gastos (o uso é cobrado por pergunta).
2. No `.env`, preencha `ANTHROPIC_API_KEY=sk-ant-...` (sem aspas).
3. Rode `npm run testar-ia`: ele confirma se a chave funciona ou explica o erro.
4. Reinicie o servidor. A tela do assistente passa a mostrar **IA ativa**.

A IA só usa o que está na base, cita as fontes `[1]`, `[2]` e avisa quando um dado é estimado.
A chave fica só no servidor. Cada usuário pode fazer até 20 perguntas por minuto.

## Estrutura

```
server.js
prisma/
  schema.prisma        modelo de dados (marcas, modelos, versões, ficha, argumentos, mercado, documentos, usuários, histórico)
  seed-data.js         base inicial (editável)
  seed.js              carrega a base no SQLite
scripts/configurar-banco.js   prepara o banco (npm run setup / configurar-banco.bat)
src/
  app.js               rotas e tratamento de erros
  database/
    repository.js      leitura/gravação (Prisma ou memória) + histórico
    seed-builder.js    converte o seed em tabelas
  modules/
    auth/              login JWT
    vehicles/          catálogo e ficha
    comparator/        comparador (melhor/pior por item, prós e contras)
    knowledge/         base de conhecimento e busca universal
    assistant/         assistente de IA (RAG)
    sales/             argumentos, objeções, mercado e preços
    users/             contas: criar, editar, desativar, redefinir senha, excluir
    admin/             painel: cadastros e histórico
    shared/            erros, permissões, limite de requisições, dicionário da ficha
public/                páginas (index, veiculos, veiculo, comparador, assistente, argumentos, calculadora, mercado, admin, minha-conta, login)
adrs/                  decisões de arquitetura
tests/api.test.js      npm test
```

## Principais rotas

| Método | Rota | Uso |
|---|---|---|
| POST | /api/auth/login | entrar |
| GET | /api/models · /api/models/:slug | catálogo e ficha |
| GET | /api/compare?versions=1,2,3 | comparador |
| GET | /api/search?q= | busca universal |
| POST | /api/assistant | assistente IA |
| GET | /api/arguments · /api/market · /api/market/prices | biblioteca e mercado |
| GET/PUT | /api/auth/me | dados da própria conta (nome) |
| POST | /api/auth/password | trocar a própria senha |
| GET/POST | /api/admin/users | listar e criar contas (ADMIN) |
| PUT · DELETE | /api/admin/users/:id | editar · excluir conta nunca usada (ADMIN) |
| PATCH | /api/admin/users/:id/status · /role | ativar/desativar · perfil (ADMIN) |
| POST | /api/admin/users/:id/password | redefinir senha (ADMIN) |
| GET/POST/PUT/DELETE | /api/admin/:tabela | painel (ADMIN/GERENTE) |
| GET | /api/admin/audit | histórico de alterações |

Perfis: **ADMIN** (tudo), **GERENTE** (catálogo, preços, argumentos), **VENDEDOR** (consulta).

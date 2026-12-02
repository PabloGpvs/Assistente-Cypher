# Assistente Cypher

Sistema de apoio a vendas para concessionária: catálogo com ficha técnica, comparador com
concorrentes, assistente de perguntas, argumentos e objeções, calculadora, propostas para o
cliente, CRM (clientes, funil e agenda), guia de vendas com prova e painel administrativo.

**Stack:** Node.js, Express, Prisma, SQLite e front-end em HTML/CSS/JS puro.

## Como rodar

```bash
npm install
npm run dev
```

Acesse http://localhost:3000.

Na primeira execução o servidor cria o `.env` a partir do `.env.example`, cria o banco
(`prisma/cypher.db`) e carrega os dados iniciais. Nas próximas, aplica as migrations pendentes
(com backup em `prisma/backups/`) e regenera o Prisma Client quando o schema muda.

Sem `DATABASE_URL` no `.env`, o sistema roda em modo demonstração, com os dados em memória.

### Usuários de teste

| Perfil   | E-mail                | Senha     |
|----------|-----------------------|-----------|
| ADMIN    | admin@cypher.local    | cypher123 |
| VENDEDOR | vendedor@cypher.local | cypher123 |

Troque as senhas antes de usar em produção (`prisma/seed-data.js`).

## Scripts

| Comando                    | Descrição                                                         |
|----------------------------|-------------------------------------------------------------------|
| `npm run dev`              | Servidor com reload automático                                    |
| `npm start`                | Servidor                                                          |
| `npm test`                 | Testes da API (modo demonstração)                                 |
| `npm run atualizar-fichas` | Recarrega o catálogo a partir de `prisma/seed-data.js` (servidor parado) |
| `npm run testar-ia`        | Testa a chave da API de IA configurada no `.env`                  |
| `npm run seed`             | Recria o catálogo do zero                                         |

## Assistente

Por padrão o assistente responde com regras próprias a partir dos dados cadastrados, sem custo.
Opcionalmente dá para ligar respostas geradas por IA: preencha `ANTHROPIC_API_KEY` no `.env`
(ou pela tela do assistente, logado como ADMIN) e reinicie o servidor.

## Estrutura

```
├── server.js
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   ├── seed.js
│   └── seed-data.js        dados iniciais (catálogo, fontes, argumentos, usuários)
├── scripts/                atualizar-fichas, testar-ia
├── src/
│   ├── app.js
│   ├── database/           Prisma, repositórios e preparação do banco
│   └── modules/
│       ├── admin/          cadastros e histórico de alterações
│       ├── assistant/      assistente de perguntas
│       ├── auth/           login (JWT) e conta do usuário
│       ├── comparator/     comparador e contraproposta
│       ├── crm/            clientes, funil, agenda e painel de vendas
│       ├── knowledge/      busca na base de conhecimento
│       ├── photos/         fotos dos modelos
│       ├── proposals/      propostas para o cliente
│       ├── sales/          argumentos, objeções e mercado
│       ├── training/       guia de vendas e prova
│       ├── users/          gestão de usuários
│       ├── vehicles/       catálogo e ficha técnica
│       └── shared/         erros, permissões, rate limit e utilitários
├── public/
│   ├── *.html
│   ├── css/
│   ├── img/
│   ├── js/
│   └── uploads/            fotos enviadas pelo painel
└── tests/
```

## Perfis de acesso

- **ADMIN**: acesso total, incluindo usuários.
- **GERENTE**: catálogo, preços, argumentos, mercado e painel de vendas.
- **VENDEDOR**: consulta, comparador, assistente, calculadora e os próprios clientes.

## Dados

Cada informação do catálogo tem fonte, data e status (Oficial, Estimado ou Não confirmado).
Preços mudam com frequência: confira antes de fechar negócio.

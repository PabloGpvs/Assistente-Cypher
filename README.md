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

Na primeira execução o servidor cria o `.env` a partir do `.env.example` (com um `JWT_SECRET`
aleatório), cria o banco (`prisma/cypher.db`) e carrega o catálogo inicial. Nas próximas, aplica as
migrations pendentes, regenera o Prisma Client quando o schema muda e recarrega o catálogo quando
`prisma/seed-data.js` muda.

Sem `DATABASE_URL` no `.env`, o sistema roda em modo demonstração, com os dados em memória.

### Primeiro acesso

O sistema não vem com nenhuma conta. No primeiro acesso, a tela de login pede para criar a conta
de administrador. Depois disso, o cadastro fica fechado e as contas da equipe são criadas pelo
administrador em **Cadastros > Criar conta**.

### Backup

Com o banco ativo, o servidor salva uma cópia por dia em `prisma/backups/diario-AAAA-MM-DD.db`
e mantém as últimas 14 (ajustável com `BACKUP_DIAS` no `.env`). Antes de aplicar uma migration,
ele também faz uma cópia do banco na mesma pasta.

## Scripts

| Comando                    | Descrição                                                         |
|----------------------------|-------------------------------------------------------------------|
| `npm run dev`              | Servidor com reload automático                                    |
| `npm start`                | Servidor                                                          |
| `npm test`                 | Testes da API (modo demonstração)                                 |
| `npm run atualizar-fichas` | Força a recarga do catálogo a partir de `prisma/seed-data.js` (servidor parado) |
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
│   └── seed-data.js        catálogo: marcas, modelos, fichas, fontes e argumentos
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

O catálogo (marcas, modelos, versões, fichas, argumentos e mercado) vem de `prisma/seed-data.js`.
Ao editar esse arquivo, basta reiniciar o servidor: ele faz backup e recarrega o catálogo sem mexer
em contas, clientes, agenda, simulações e histórico. Alterações de catálogo feitas pelo painel são
substituídas nessa recarga, então mudanças permanentes devem ir para o `seed-data.js`.

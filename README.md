# Assistente Cypher

Sistema de apoio a vendas para concessionária: catálogo com ficha técnica, comparador com
concorrentes, assistente de perguntas, argumentos e objeções, calculadora, propostas para o
cliente, CRM (clientes, funil e agenda), guia de vendas com prova e painel administrativo.

**Stack:** Node.js, Express, Prisma, SQLite (no PC) ou Turso (na nuvem) e front-end em HTML/CSS/JS puro.

## Como rodar

```bash
npm install
npm run dev
```

Acesse http://localhost:3000.

Na primeira execução o servidor cria o `.env` a partir do `.env.example` (com um `JWT_SECRET`
aleatório), cria o banco (`prisma/cypher.db`) e carrega o catálogo inicial. Nas próximas, instala
dependências novas do `package.json`, aplica as migrations pendentes, regenera o Prisma Client quando
o schema muda e recarrega o catálogo quando `prisma/seed-data.js` muda.

Sem `DATABASE_URL` no `.env`, o sistema roda em modo demonstração, com os dados em memória.

### Primeiro acesso

O sistema não vem com nenhuma conta. No primeiro acesso, a tela de login pede para criar a conta
de administrador. Depois disso, o cadastro fica fechado e as contas da equipe são criadas pelo
administrador em **Cadastros > Criar conta**.

### Backup

Com o banco local ativo, o servidor salva uma cópia por dia em `prisma/backups/diario-AAAA-MM-DD.db`
e mantém as últimas 14 (ajustável com `BACKUP_DIAS` no `.env`). Antes de aplicar uma migration,
ele também faz uma cópia do banco na mesma pasta. No Turso, o próprio serviço guarda o histórico
do banco.

## Publicar na internet (grátis)

O servidor roda no **Render** (plano grátis) e o banco fica no **Turso** (SQLite na nuvem, plano
grátis). O Render apaga os arquivos a cada reinício, por isso o banco e as fotos dos modelos não
podem ficar em arquivo lá.

1. **Turso** ([turso.tech](https://turso.tech)): crie a conta e um banco na região
   **AWS us-east-1 (Virginia)**. Copie a URL (`libsql://...turso.io`) e crie um token
   (*Create Token*, com permissão de leitura e escrita).
2. **Render** ([render.com](https://render.com)): entre com o GitHub, clique em
   **New > Blueprint** e escolha este repositório. O `render.yaml` já configura tudo; o Render pede
   só `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN`. O `JWT_SECRET` é gerado sozinho.
3. Ao subir, o servidor cria as tabelas no Turso e carrega o catálogo. Abra o endereço
   `https://<nome>.onrender.com` e **crie a conta de administrador na hora** (o primeiro acesso é
   aberto até alguém criar o ADM).

Cada push no GitHub publica a versão nova sozinho. No plano grátis o servidor dorme após 15
minutos sem uso: o primeiro acesso depois disso leva uns 30 a 50 segundos.

**Levar os dados do PC para a nuvem** (opcional): com o servidor local parado, rode
`npm run enviar-banco`. O script pede a URL e o token do Turso e copia contas, clientes, agenda,
simulações, fotos, histórico e catálogo, **substituindo** o que estiver no Turso. Depois reinicie o
serviço no Render (*Manual Deploy > Restart service*).

**IA na nuvem:** a chave ativada pela tela do assistente fica só até o servidor reiniciar. Para
deixar fixa, coloque `ANTHROPIC_API_KEY` em *Environment* no Render.

### App no celular (PWA)

O sistema é instalável como app, sem loja: no Android (Chrome) aparece o aviso **Instalar**; no
iPhone, use **Compartilhar > Adicionar à Tela de Início** no Safari. Abre em tela cheia, com o ícone
da Cypher. Funciona no endereço publicado (HTTPS) e em `localhost`.

## Copiloto do WhatsApp

O Cypher sugere a resposta para a pergunta do cliente; o vendedor decide se usa. Nada é enviado sozinho.

- **Computador:** extensão do Chrome na pasta `extensao-whatsapp` (instalação no `LEIA-ME.md` dela).
  Painel do lado do WhatsApp Web com a resposta, "Colocar na conversa", "Copiar" e o cliente do CRM.
- **Celular (Android):** com o Cypher instalado na tela inicial, segure a mensagem no WhatsApp >
  **Compartilhar** > **Cypher**. Abre a tela `copiloto.html` com a resposta pronta para copiar.
  No iPhone, copie a mensagem e use "Colar da área de transferência" na mesma tela.

## Scripts

| Comando                    | Descrição                                                         |
|----------------------------|-------------------------------------------------------------------|
| `npm run dev`              | Servidor com reload automático                                    |
| `npm start`                | Servidor                                                          |
| `npm test`                 | Testes da API (modo demonstração)                                 |
| `npm run atualizar-fichas` | Força a recarga do catálogo a partir de `prisma/seed-data.js` (servidor parado) |
| `npm run testar-ia`        | Testa a chave da API de IA configurada no `.env`                  |
| `npm run seed`             | Recria o catálogo do zero                                         |
| `npm run enviar-banco`     | Copia o banco do PC para o Turso (substitui o que está lá)        |

## Assistente

Por padrão o assistente responde com regras próprias a partir dos dados cadastrados, sem custo.
Opcionalmente dá para ligar respostas geradas por IA: preencha `ANTHROPIC_API_KEY` no `.env`
(ou pela tela do assistente, logado como ADMIN) e reinicie o servidor.

## Estrutura

```
├── server.js
├── render.yaml             configuração do Render (publicação)
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   ├── seed.js
│   └── seed-data.js        catálogo: marcas, modelos, fichas, fontes e argumentos
├── scripts/                atualizar-fichas, testar-ia, enviar-banco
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
│   ├── manifest.webmanifest, sw.js   app instalável (PWA)
│   └── uploads/            fotos antigas (no modo banco, as fotos ficam no banco)
└── tests/
```

## Perfis de acesso

- **ADMIN**: acesso total, incluindo usuários.
- **GERENTE**: catálogo, preços, argumentos, mercado e painel de vendas.
- **VENDEDOR**: consulta, comparador, assistente, calculadora e os próprios clientes.

## Lojas

O sistema atende duas lojas do grupo, cada uma com o próprio visual:

- **Leapmotor**: verde e limão.
- **Omoda | Jaecoo**: grafite, branco e fonte Raleway.

Cada conta de GERENTE ou VENDEDOR pertence a uma loja e só vê os clientes, a agenda, as simulações,
os argumentos e o painel dela. No catálogo, as marcas da própria loja aparecem como "Nossa marca" e
as demais (inclusive as da outra loja do grupo) como concorrentes. O **ADMIN** vê as duas lojas e troca
entre elas pelas abas no topo do menu. A loja de cada conta é escolhida em Cadastros > Usuários.

## Dados

Cada informação do catálogo tem fonte, data e status (Oficial, Estimado ou Não confirmado).
Preços mudam com frequência: confira antes de fechar negócio.

O catálogo (marcas, modelos, versões, fichas, argumentos e mercado) vem de `prisma/seed-data.js`.
Ao editar esse arquivo, basta reiniciar o servidor: ele faz backup e recarrega o catálogo sem mexer
em contas, clientes, agenda, simulações e histórico. Alterações de catálogo feitas pelo painel são
substituídas nessa recarga, então mudanças permanentes devem ir para o `seed-data.js`.

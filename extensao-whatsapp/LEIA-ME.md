# Cypher Copiloto para WhatsApp (extensão do Chrome)

Painel do lado direito do WhatsApp Web. Quando o cliente pergunta sobre um carro, o painel já mostra a
resposta do Assistente do Cypher. O vendedor decide: **Colocar na conversa** (escreve na caixa de
mensagem, sem enviar), **Copiar** ou ignorar. Nada é enviado sozinho.

O painel também:
- lê as últimas mensagens da conversa, para entender perguntas de continuação ("e a garantia?" depois de falar do C10);
- mostra se o contato já é cliente no Cypher (pelo nome ou telefone) e o link da ficha;
- mostra o **carro citado** na conversa: preço, números e condições especiais, com "Colocar resumo";
- traz as **mensagens prontas** do CRM (primeiro contato, test drive, simulação...) com o nome e o carro preenchidos;
- para ADMIN e diretor, tem abas para trocar de loja.

## Instalar (uma vez em cada computador)

O jeito mais fácil: no Cypher, abra **Copiloto WhatsApp > Instalar no computador ou celular**. A página
baixa a extensão já com o endereço do Cypher e mostra o passo a passo. Pela pasta do projeto:

1. No Chrome, abra `chrome://extensions`.
2. Ligue o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha esta pasta (`extensao-whatsapp`).
4. Clique no ícone de quebra-cabeça da barra do Chrome e fixe o **Cypher Copiloto**.
5. Clique no ícone do Cypher, informe o endereço do Cypher (ex.: `https://assistente-cypher.onrender.com`),
   o e-mail e a senha de quem vai usar.
6. Abra (ou recarregue) o `web.whatsapp.com`.

Para esconder o painel, use a seta no topo dele; o botão redondo do Cypher no canto traz de volta.

## Bom saber

- As respostas são as mesmas do Assistente do Cypher. Sem a IA paga, perguntas de ficha (autonomia,
  preço, consumo, comparação) já saem prontas; para as outras, o painel mostra os trechos da base.
- A extensão só lê a conversa aberta na tela. Se o WhatsApp mudar o site, os seletores ficam no começo
  do `content.js` (objeto `SELETORES`).
- Cada vendedor entra com a própria conta: ele só vê os clientes dele, como no site.

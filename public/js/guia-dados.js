// Conteúdo do Guia de vendas (passo a passo para vendedores novos).
// Baseado no processo clássico de venda em concessionária ("road to the sale"),
// adaptado para elétricos e Ultra-Híbridos. Edite à vontade: a tela monta tudo daqui.
//
// Campos de cada etapa:
//   id, titulo, resumo, objetivo, tempo (estimado), fazer [ ], falas [ ] (prontas para copiar),
//   evitar [ ], dica (opcional), cypher [ { rotulo, href } ] (atalhos do sistema)

const GUIA = {
    etapas: [
        {
            id: "preparo",
            titulo: "Antes do cliente chegar",
            resumo: "Preparação do dia",
            objetivo: "Chegar pronto: conhecer o produto, a agenda do dia e ter o carro de test drive em ordem.",
            tempo: "15 min no início do dia",
            fazer: [
                "Abra a Agenda: veja retornos atrasados, test drives do dia e clientes que abriram a proposta.",
                "Confira o carro de test drive: limpo, sem objetos pessoais, bateria carregada (e tanque com combustível no Ultra-Híbrido), pneus calibrados e o celular de demonstração pareado.",
                "Revise as campanhas e preços do mês na tela Mercado. Cliente informado percebe quando o vendedor não sabe.",
                "Tenha na ponta da língua os números que mais aparecem: autonomia, tempo de recarga, garantia e preço de cada versão."
            ],
            falas: [],
            evitar: [
                "Descobrir na frente do cliente que o carro de test drive está descarregado.",
                "Começar o dia sem olhar quem precisa de retorno."
            ],
            dica: "O cliente de hoje chega pesquisado: costuma ter visto vários sites e comparado lojas antes de vir. Saber o produto melhor que ele é o mínimo.",
            cypher: [{ rotulo: "Abrir os Clientes", href: "/clientes.html" }, { rotulo: "Ver o Mercado", href: "/mercado.html" }]
        },
        {
            id: "contato",
            titulo: "Primeiro contato",
            resumo: "Responder rápido e marcar a visita",
            objetivo: "Responder o contato (WhatsApp, telefone, site, Instagram) em minutos e transformar a conversa em visita ou test drive marcado.",
            tempo: "Responder em até 5 minutos",
            fazer: [
                "Responda o quanto antes. Quanto mais o contato espera, mais ele esfria e mais chance tem de já estar falando com outra loja.",
                "Cadastre o cliente no sistema na hora, com o modelo de interesse e de onde ele veio.",
                "Responda a pergunta que ele fez (preço, autonomia, disponibilidade) e já faça uma pergunta de volta para entender o uso.",
                "Objetivo da conversa: marcar dia e hora para conhecer o carro. Ofereça duas opções de horário.",
                "Agende o test drive no sistema e mande a confirmação um dia antes."
            ],
            falas: [
                "Olá, [nome]! Aqui é o [seu nome], da [loja]. Obrigado pelo interesse no [modelo]. Para eu te passar as condições certas: você pensa em usar mais na cidade ou também em viagem?",
                "O melhor jeito de sentir o [modelo] é dirigindo. Tenho horário para test drive amanhã às 10h ou às 16h. Qual fica melhor para você?",
                "Combinado! Fica agendado [dia] às [hora]. Traga sua CNH. Te mando uma mensagem um dia antes para confirmar."
            ],
            evitar: [
                "Mandar só o preço e esperar o cliente voltar sozinho.",
                "Desistir depois de uma tentativa. Muitos clientes só respondem no terceiro, quarto contato. Varie o horário e o canal.",
                "Textos longos no WhatsApp. Seja curto e termine com uma pergunta."
            ],
            dica: "No sistema, as mensagens prontas de WhatsApp (botão WhatsApp no cliente) já vêm preenchidas com o nome do cliente e o modelo.",
            cypher: [{ rotulo: "+ Novo cliente", href: "/clientes.html?novo=1" }]
        },
        {
            id: "recepcao",
            titulo: "Recepção na loja",
            resumo: "Boas-vindas sem pressão",
            objetivo: "Deixar o cliente à vontade e ganhar o direito de fazer perguntas.",
            tempo: "2 a 3 minutos",
            fazer: [
                "Receba em até um minuto depois que ele entrar. Sorria, apresente-se pelo nome e pergunte o dele.",
                "Se ele já conversou com você antes, retome de onde parou (o histórico está no cadastro do cliente).",
                "Ofereça água ou café e um lugar para sentar se ele veio acompanhado.",
                "Deixe-o olhar o carro que veio ver. Fique por perto, sem grudar."
            ],
            falas: [
                "Bom dia! Eu sou o [seu nome]. Seja bem-vindo. Como você se chama?",
                "Você é o [nome] que conversou comigo pelo WhatsApp sobre o [modelo], certo? Que bom que veio! Ele está aqui, separei para você ver.",
                "Fique à vontade para olhar. Enquanto isso, me conta: o que te chamou atenção nele?"
            ],
            evitar: [
                "Abrir com \"Só dando uma olhadinha?\" ou \"Posso ajudar?\": a resposta automática é \"não, obrigado\".",
                "Julgar o cliente pela roupa ou pelo carro com que chegou.",
                "Fazer o cliente repetir tudo o que já contou no WhatsApp."
            ],
            cypher: [{ rotulo: "Buscar o cliente", href: "/clientes.html" }]
        },
        {
            id: "descoberta",
            titulo: "Descoberta",
            resumo: "Entender a necessidade antes de mostrar o carro",
            objetivo: "Entender rotina, orçamento, prazo, quem decide e o que é indispensável. É a etapa mais importante, e a mais pulada.",
            tempo: "5 a 10 minutos",
            fazer: [
                "Faça perguntas abertas e escute mais do que fala. Anote no cadastro do cliente.",
                "Descubra o uso: quantos km por dia, cidade ou estrada, quantas pessoas, viagens frequentes.",
                "Descubra a recarga: tem garagem com tomada? Condomínio permite carregador? Há eletroposto perto do trabalho?",
                "Descubra o pagamento: à vista, financiado, com carro na troca? Qual parcela cabe no mês?",
                "Descubra o prazo e quem decide: compra para quando? Alguém mais participa da decisão?",
                "Descubra a concorrência: já viu outro carro? Qual? O que gostou nele?"
            ],
            falas: [
                "Me conta um pouco da sua rotina: quantos quilômetros você roda num dia normal?",
                "Onde o carro dorme? Tem garagem com tomada ou é condomínio?",
                "O que não pode faltar no seu próximo carro?",
                "Você pensa em dar seu carro atual na troca?",
                "Você está olhando outros modelos também? O que mais gostou neles?",
                "Para quando você está pensando em fazer a troca?"
            ],
            evitar: [
                "Perguntas de sim/não em lista (\"quer teto solar?\").",
                "Pular a descoberta e sair falando de ficha técnica.",
                "Esquecer de perguntar quem mais decide: a objeção \"vou falar com minha esposa/meu marido\" nasce aqui."
            ],
            dica: "Descoberta fraca vira fechamento fraco: quase toda objeção do final é uma pergunta que não foi feita no começo.",
            cypher: [{ rotulo: "Perguntas que o cliente costuma fazer", href: "/argumentos.html?tipo=FAQ" }]
        },
        {
            id: "apresentacao",
            titulo: "Escolha e apresentação do carro",
            resumo: "Mostrar o que importa para ESTE cliente",
            objetivo: "Confirmar o modelo e a versão certos e apresentar o carro ligando cada recurso a algo que o cliente disse.",
            tempo: "10 a 15 minutos",
            fazer: [
                "Comece pelo carro que ele veio ver. Só sugira outra versão se fizer sentido para o que ele contou.",
                "Dê a volta no carro (frente, lateral, traseira, porta-malas, banco de trás, painel), mas fale só do que conecta com a rotina dele.",
                "Use a regra: recurso → benefício → para ele. Ex.: \"O porta-malas tem X litros, então o carrinho do bebê cabe com folga\".",
                "Deixe o cliente tocar: sentar no banco de trás, abrir o porta-malas, mexer na central.",
                "Se ele citou um concorrente, use o Comparador ali mesmo, no tablet."
            ],
            falas: [
                "Você comentou que roda uns [X] km por dia. Com a autonomia dele, você carrega em casa uma ou duas vezes por semana e esquece posto.",
                "Senta aqui atrás um minuto. Você disse que leva as crianças: olha o espaço para as pernas.",
                "Você vinha olhando o [concorrente], né? Deixa eu te mostrar lado a lado no tablet, com os números de cada um."
            ],
            evitar: [
                "Despejar a ficha técnica inteira. Excesso de informação cansa e confunde.",
                "A mesma apresentação decorada para todo cliente.",
                "Falar mal do concorrente. Compare com fatos e números."
            ],
            cypher: [{ rotulo: "Veículos", href: "/veiculos.html" }, { rotulo: "Comparador", href: "/comparador.html" }]
        },
        {
            id: "testdrive",
            titulo: "Test drive",
            resumo: "Deixar o carro vender",
            objetivo: "Fazer o cliente sentir o carro na rotina dele. É a etapa que mais pesa na decisão: quem dirige compra muito mais do que quem não dirige.",
            tempo: "15 a 30 minutos",
            fazer: [
                "Peça a CNH antes de sair e explique o trajeto em poucas palavras.",
                "Mostre os comandos básicos parado: banco, espelhos, câmbio, freio de mão, modo de condução, regeneração.",
                "Deixe o cliente dirigir. Você vai no banco do passageiro.",
                "Nos primeiros minutos, fique quieto: deixe ele se acostumar.",
                "Monte o trajeto pelo que ele contou: trânsito, avenida, lombada, manobra para estacionar.",
                "Mostre rápido e deixe ele testar: arrancada silenciosa, frenagem regenerativa, piloto adaptativo, câmera 360.",
                "Faça perguntas abertas e observe a reação."
            ],
            falas: [
                "Repara no silêncio na arrancada. Agora experimenta acelerar um pouco mais.",
                "Solta o acelerador aqui: sentiu ele segurando sozinho? É a regeneração recarregando a bateria.",
                "O que você está achando da posição de dirigir?",
                "Vamos fazer uma baliza ali para você ver a câmera?"
            ],
            evitar: [
                "Falar o tempo todo. Fale no máximo um terço do tempo; o silêncio deixa o cliente imaginar o carro como dele.",
                "Trajeto com obra, buraco ou trânsito parado.",
                "Mostrar potência para quem se preocupa com estacionar (e vice-versa).",
                "Voltar direto para a mesa de proposta sem conversar antes."
            ],
            dica: "Ao voltar, estacione e converse ali mesmo, nos primeiros minutos, enquanto a impressão está fresca: \"O que você achou?\" e \"De 0 a 10, quanto ele atende ao que você precisa? O que faria ser um 10?\".",
            cypher: [{ rotulo: "Agendar test drive", href: "/clientes.html" }]
        },
        {
            id: "usado",
            titulo: "Avaliação do usado",
            resumo: "Transparência no valor da troca",
            objetivo: "Avaliar o carro do cliente com transparência. Dá para fazer enquanto ele faz o test drive, para ganhar tempo.",
            tempo: "Em paralelo ao test drive",
            fazer: [
                "Peça a chave e o documento do usado logo depois da descoberta e passe para o avaliador.",
                "Ande ao redor do carro junto com o cliente, sem comentar defeitos de forma depreciativa.",
                "Explique de onde vem o valor: tabela de referência, estado, quilometragem, revisões, procura do modelo e custo para deixar o carro pronto para revenda.",
                "Mostre o cálculo, não só o número final."
            ],
            falas: [
                "Enquanto você testa o carro, nosso avaliador já olha o seu. Assim você não perde tempo esperando.",
                "Deixa eu te mostrar como chegamos nesse valor: a referência de mercado é X; com a quilometragem e esses itens, fica em Y.",
                "Sei que o carro tem valor para você. Vamos olhar o negócio inteiro: com esse valor na troca, a diferença fica em Z."
            ],
            evitar: [
                "Desvalorizar o carro do cliente (\"esse modelo ninguém quer\").",
                "Dar um número sem explicação: o cliente desconfia de conta escondida.",
                "Prometer um valor de troca antes da avaliação."
            ],
            cypher: [{ rotulo: "Calculadora (troca e entrada)", href: "/calculadora.html" }]
        },
        {
            id: "proposta",
            titulo: "Proposta e números",
            resumo: "Mostrar os valores com clareza",
            objetivo: "Apresentar uma proposta clara: preço, troca, entrada e parcelas, linha por linha.",
            tempo: "5 a 10 minutos",
            fazer: [
                "Monte na Calculadora com o que ele contou na descoberta (entrada, usado, prazo).",
                "Explique em ordem: valor do carro → valor do usado → diferença → formas de pagamento.",
                "Mostre duas ou três opções de parcela e deixe o cliente escolher.",
                "Seja transparente: prazo maior baixa a parcela, mas aumenta o total pago.",
                "Gere a proposta pelo sistema e mande o link no WhatsApp dele: você vai ver quando ele abrir.",
                "Depois de apresentar, fique em silêncio e espere a reação."
            ],
            falas: [
                "Esse é o valor do carro. Aqui o seu usado entra com X. A diferença fica em Y. Para essa diferença, tenho três caminhos: à vista, entrada mais 36 vezes de Z, ou 48 vezes de W. Qual combina mais com você?",
                "Vou te mandar a proposta no WhatsApp para você ter tudo por escrito, válida até [data]."
            ],
            evitar: [
                "Jogar um papel na mesa e perguntar \"e aí, o que acha?\".",
                "Esconder taxas ou custos que vão aparecer depois.",
                "Começar oferecendo desconto antes de o cliente pedir."
            ],
            cypher: [{ rotulo: "Calculadora", href: "/calculadora.html" }, { rotulo: "Gerar proposta (no cliente)", href: "/clientes.html" }]
        },
        {
            id: "objecoes",
            titulo: "Objeções e negociação",
            resumo: "Ouvir, entender e resolver",
            objetivo: "Tratar as dúvidas e travas do cliente com calma. Objeção não é um \"não\": é um pedido de mais informação ou de segurança.",
            tempo: "Varia",
            fazer: [
                "Use o método O-R-I-R: Ouvir (sem interromper), Reconhecer (\"entendo sua preocupação\"), Isolar (\"é só isso que te impede?\"), Resolver (com fatos e opções).",
                "Descubra se a objeção é real (específica) ou uma defesa por não estar pronto.",
                "Antes de dar desconto, resolva com valor: equipamento, garantia, custo por km, condições de pagamento.",
                "Se precisar ceder, ceda cada vez menos e sempre em troca de um compromisso (\"se eu conseguir, fechamos hoje?\").",
                "Veja as objeções mais comuns e as respostas na seção abaixo e na tela Argumentos."
            ],
            falas: [
                "Entendo. Além disso, tem mais alguma coisa que te impede de levar o carro hoje?",
                "Se eu conseguir deixar a parcela em [valor], você fecha comigo hoje?",
                "Esse é realmente o melhor que consigo. O que já está incluído é [itens]."
            ],
            evitar: [
                "Discutir ou contradizer o cliente.",
                "Dar desconto grande logo de cara: o cliente entende que dá para pedir mais.",
                "Criar urgência falsa (\"só hoje\") quando não é verdade. Use só prazos reais, como fim de campanha.",
                "Prometer o que a loja não pode cumprir."
            ],
            dica: "Paciência fecha negócio: a maioria das vendas passa por várias objeções antes do sim.",
            cypher: [{ rotulo: "Quebrar uma objeção", href: "/argumentos.html?tipo=OBJECAO" }, { rotulo: "Rebater concorrente", href: "/comparador.html" }]
        },
        {
            id: "fechamento",
            titulo: "Fechamento",
            resumo: "Pedir a venda",
            objetivo: "Pedir o negócio de forma natural quando o carro foi escolhido, testado e os números estão na mesa.",
            tempo: "Minutos",
            fazer: [
                "Faça perguntas de teste ao longo da conversa para medir se ele está pronto.",
                "Peça a venda com uma pergunta simples e direta.",
                "Use a escolha alternativa: pergunte sobre detalhes da compra (cor, data de entrega).",
                "Resuma o acordo antes de assinar: carro, versão, cor, valor, troca, pagamento, entrega.",
                "Marque a negociação como Vendido no sistema e agende o pós-venda."
            ],
            falas: [
                "É esse o carro que você quer levar para casa?",
                "Prefere o cinza ou o verde?",
                "Então ficamos assim: [modelo e versão], cor [cor], seu usado entra com [valor] e o restante em [condição]. Posso preparar o pedido?",
                "Se você sair para pensar, o que precisaria acontecer para decidir?"
            ],
            evitar: [
                "Não pedir a venda por medo de parecer insistente.",
                "Complicar o fechamento com mais informação.",
                "Entrar em pânico e dar desconto na última hora sem o cliente pedir."
            ],
            cypher: [{ rotulo: "Meus clientes", href: "/clientes.html" }]
        },
        {
            id: "entrega",
            titulo: "Documentação e entrega técnica",
            resumo: "Uma entrega que o cliente vai contar",
            objetivo: "Cuidar do financiamento, da documentação e de uma entrega técnica completa. Ela é um direito do cliente e começa o relacionamento.",
            tempo: "45 a 60 min na entrega",
            fazer: [
                "Explique as próximas etapas e quanto tempo levam (análise de crédito, faturamento, documentação/emplacamento, preparação do carro).",
                "Peça os documentos de uma vez (RG, CPF, CNH, comprovante de residência; se financiar, os que o banco pedir). Siga o checklist da loja.",
                "Mantenha o cliente informado. Avise antes que ele precise perguntar.",
                "Na entrega: carro limpo, carregado, com a documentação conferida.",
                "Entrega técnica: pareie o celular, configure o aplicativo, mostre como carregar (tomada, wallbox e eletroposto), modos de condução, regeneração, ADAS, manual e garantia.",
                "Deixe a primeira revisão já agendada e explique o que a garantia cobre.",
                "Tire uma foto da entrega (se o cliente quiser): ótimo para as redes da loja e para ele."
            ],
            falas: [
                "Daqui para frente, o processo é: análise de crédito (até X), faturamento e documentação (até Y). Eu te aviso a cada etapa pelo WhatsApp.",
                "Antes de você sair, vamos parear seu celular e eu te mostro como carregar em casa e na rua.",
                "Sua primeira revisão já está marcada para [data]. Qualquer dúvida, é só me chamar."
            ],
            evitar: [
                "Entregar a chave e se despedir sem explicar o carro.",
                "Prometer prazo de entrega ou documentação que não depende só de você.",
                "Sumir depois da assinatura: a ansiedade do cliente aumenta enquanto espera."
            ],
            cypher: [{ rotulo: "Argumentos sobre recarga e garantia", href: "/argumentos.html" }]
        },
        {
            id: "posvenda",
            titulo: "Pós-venda e indicação",
            resumo: "O cliente de hoje é a venda de amanhã",
            objetivo: "Manter contato depois da entrega para garantir a satisfação, resolver dúvidas cedo e gerar indicações.",
            tempo: "Contatos em 1, 7 e 30 dias",
            fazer: [
                "No dia seguinte: mensagem perguntando se está tudo certo e se ficou alguma dúvida.",
                "Em 7 dias: pergunte como está sendo a experiência com o carro e com a recarga. O sistema já sugere esse lembrete quando você marca Vendido.",
                "Em 30 dias: lembre da primeira revisão e peça uma avaliação da loja.",
                "Peça indicação quando o cliente estiver satisfeito: amigos e família são os clientes mais fáceis de fechar.",
                "Lembre de datas: aniversário de compra, fim da garantia, campanhas de troca."
            ],
            falas: [
                "Oi, [nome]! Como foi o primeiro dia com o [modelo]? Ficou alguma dúvida sobre a recarga ou o aplicativo?",
                "Que bom que você está gostando! Se alguém da família ou do trabalho estiver pensando em trocar de carro, me indica? Vou cuidar como cuidei de você."
            ],
            evitar: [
                "Comemorar a venda e esquecer o cliente.",
                "Só aparecer quando quer vender de novo."
            ],
            cypher: [{ rotulo: "Clientes", href: "/clientes.html" }]
        }
    ],

    // Objeções mais comuns (respostas gerais; os argumentos de cada modelo ficam na tela Argumentos)
    objecoes: [
        {
            frase: "Está caro.",
            entender: "Caro comparado a quê? Pode ser uma oferta concorrente, a parcela ou só uma defesa.",
            responder: "Pergunte qual valor ele esperava e com qual carro está comparando. Compare equipamento contra equipamento (use o Comparador). Mostre o custo por km e o que está incluído. Se o problema for a parcela, passe para a conversa de pagamento.",
            fala: "Entendo. Com qual carro você está comparando? Vamos colocar lado a lado, item por item, para ver se é a mesma coisa."
        },
        {
            frase: "Preciso pensar.",
            entender: "Quase sempre é uma dúvida que não foi dita: carro, números ou momento.",
            responder: "Pergunte, com calma, sobre o que especificamente. Descubra se é o carro, os números ou o prazo, e resolva a dúvida real. Se ele realmente precisa de tempo, agende o retorno com dia e hora.",
            fala: "Claro, é uma decisão importante. Para eu te ajudar: o que ainda está pesando, o carro em si, os valores ou o momento?"
        },
        {
            frase: "Vou conversar com minha esposa / meu marido.",
            entender: "Outra pessoa participa da decisão (devia ter aparecido na descoberta).",
            responder: "Isole: se a outra pessoa aprovar, é este o carro e o negócio? Pergunte o que ela costuma questionar e responda agora. Convide para um test drive juntos ou uma chamada de vídeo.",
            fala: "Faz todo sentido decidir juntos. Se ela aprovar, é esse o carro que vocês querem? Que tal trazê-la para um test drive amanhã?"
        },
        {
            frase: "A parcela ficou alta.",
            entender: "O carro serve; o fluxo de caixa é que não fecha.",
            responder: "Pergunte qual parcela cabe. Mostre caminhos: mais entrada, prazo maior, outra versão ou um valor melhor de troca. Deixe ele escolher e seja honesto se não houver como.",
            fala: "Qual parcela ficaria confortável para você? Tenho alguns caminhos para chegar perto disso."
        },
        {
            frase: "Meu usado vale mais.",
            entender: "Existe apego e uma referência na cabeça dele.",
            responder: "Reconheça o valor emocional. Mostre de onde vem o número (referência de mercado, estado, km, preparação). Compare com o trabalho e o risco de vender sozinho. Olhe o negócio inteiro, não só a troca.",
            fala: "Sei que você cuidou bem dele. Deixa eu te mostrar como chegamos nesse valor, e vamos olhar a diferença final, que é o que pesa no bolso."
        },
        {
            frase: "Vou ver em outra loja.",
            entender: "Ele quer ter certeza de que está fazendo um bom negócio.",
            responder: "Não brigue. Pergunte o que ele vai comparar. Deixe a proposta por escrito com validade (link no WhatsApp) e agende um retorno. Você vai ver quando ele abrir a proposta.",
            fala: "Faz bem em pesquisar. Vou te mandar a proposta por escrito, válida até [data], para você comparar com calma. Posso te chamar [dia] para ver o que achou?"
        },
        {
            frase: "E se a autonomia não der?",
            entender: "Medo de ficar sem carga. Depende da rotina dele.",
            responder: "Volte aos números da descoberta: km por dia × autonomia = quantas recargas por semana. Lembre que a autonomia real varia com velocidade, ar-condicionado e relevo. No Ultra-Híbrido, o gerador a combustão garante as viagens longas.",
            fala: "Você roda uns [X] km por dia. Mesmo com uso pesado de ar-condicionado, você carrega uma ou duas vezes por semana. E para viagem, o Ultra-Híbrido tem o gerador: você nunca fica parado."
        },
        {
            frase: "Onde eu vou carregar?",
            entender: "Dúvida prática sobre a rotina de recarga.",
            responder: "Mostre as opções: tomada comum, wallbox em casa (e o custo de instalação), eletropostos perto da casa e do trabalho (app de mapas de recarga). Para quem mora em condomínio, explique como funciona a instalação.",
            fala: "A maioria dos donos carrega em casa, à noite, como celular. Vamos ver no mapa os eletropostos perto da sua casa e do seu trabalho?"
        },
        {
            frase: "E a bateria? E se estragar?",
            entender: "Medo do componente mais caro do carro e da desvalorização.",
            responder: "Explique a garantia da bateria (prazo e km, veja em Argumentos), que a bateria perde capacidade aos poucos, e como cuidar para ela durar. Seja honesto: não prometa números que não estão na garantia.",
            fala: "A bateria tem garantia própria de [prazo], está no contrato. E ela não para de uma vez: perde capacidade bem devagar ao longo dos anos."
        }
    ],

    regras: [
        "Escute mais do que fala.",
        "Pergunte antes de apresentar.",
        "Ligue cada recurso a algo que o cliente disse.",
        "Todo cliente sai com o próximo passo marcado na agenda.",
        "Nunca prometa o que a loja não pode cumprir.",
        "Compare com fatos; nunca fale mal do concorrente.",
        "Proposta sempre por escrito (link do sistema).",
        "A venda continua depois da entrega."
    ],

    // Referências usadas para montar o guia
    fontes: [
        { nome: "AutoAlert: The Steps of the Sale (2026)", url: "https://www.autoalert.com/car-sales-process/" },
        { nome: "Rework: Processo de vendas automotivo", url: "https://resources.rework.com/pt/libraries/automotive-sales-growth/automotive-sales-process" },
        { nome: "Rework: Melhores práticas de test drive", url: "https://resources.rework.com/pt/libraries/automotive-sales-growth/test-drive-best-practices" },
        { nome: "Rework: Tratamento de objeções automotivas", url: "https://resources.rework.com/pt/libraries/automotive-sales-growth/objection-handling-in-automotive" },
        { nome: "Rework: Técnicas de negociação e fechamento", url: "https://resources.rework.com/pt/libraries/automotive-sales-growth/negotiation-closing-techniques" },
        { nome: "Rework: Tempo de resposta a leads", url: "https://resources.rework.com/pt/libraries/automotive-sales-growth/lead-response-time-optimization" },
        { nome: "Garagem360: Entrega técnica de carros 0 km", url: "https://garagem360.com.br/?p=137950" },
        { nome: "Revista Oeste: O que avaliar antes de comprar um elétrico", url: "https://revistaoeste.com/variedades/10-coisas-para-avaliar-antes-de-comprar-um-carro-eletrico/" }
    ]
};

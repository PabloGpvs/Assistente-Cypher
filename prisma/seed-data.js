// Base do Assistente Cypher: linhas vendidas pelas lojas do grupo (Leapmotor e Omoda | Jaecoo)
// e principais concorrentes.
// Leapmotor: pesquisa de 01/12/2026 nas fichas técnicas oficiais (Stellantis Media Brasil,
// BYD Brasil e rede Geely) e, para preços e campanhas, na imprensa especializada.
// Omoda | Jaecoo, GWM e Toyota: pesquisa de 04/12/2026 no site oficial da Omoda & Jaecoo,
// no media center da GWM e na imprensa especializada (a marca não publica fichas em PDF).
//
// Lojas: brands[].store diz qual loja vende a marca (shared/lojas.js); marca sem store é
// concorrente. Argumentos sem modelo podem ter store (só aquela loja vê); sem store, valem
// para todas.
// Cada versão e cada item da ficha apontam para a fonte de onde o número saiu.
//
// Referências usam slug (texto) para ficar legível; o seed e o modo
// demonstração convertem em ids.
//
// Specs: { chave: valor }, { chave: [valor, "STATUS"] } ou { chave: [valor, "STATUS", "fonte"] }.
// Status e fonte padrão vêm da versão (specStatus e source). O preço usa priceSource.
// Para atualizar o banco depois de editar este arquivo: npm run atualizar-fichas

const VERIFICADO = "2026-12-01";

const sources = [
    // ---- Leapmotor (fichas oficiais publicadas pela Stellantis) ----
    { key: "st-c10-bev", name: "Ficha técnica oficial Leapmotor C10 Elétrico (Stellantis Media Brasil)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/download-model-document/522" },
    { key: "st-c10-reev", name: "Ficha técnica oficial Leapmotor C10 Ultra-Híbrido (Stellantis Media Brasil)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/download-model-document/521" },
    { key: "st-b10-bev", name: "Ficha técnica oficial Leapmotor B10 Elétrico (Stellantis Media Brasil)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/download-model-document/520" },
    { key: "st-b10-reev", name: "Ficha técnica oficial Leapmotor B10 Ultra-Híbrido (Stellantis Media Brasil)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/download-model-document/572" },
    { key: "st-b10-reev-press", name: "Comunicado Leapmotor B10 Ultra-Híbrido 2027 (Stellantis, 28/09/2026)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/leapmotor/press/leapmotor-b10-ultra-hibrido-2027-amplia-a-unica-gama-com-tecnologia-reev-do-brasil" },
    { key: "st-garantia", name: "Comunicado: Leapmotor amplia garantia para seis anos (Stellantis, 22/09/2026)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/leapmotor/press/leapmotor-amplia-garantia-da-sua-gama-para-seis-anos" },
    { key: "st-lancamento", name: "Comunicado de estreia da Leapmotor no Brasil (Stellantis, 04/11/2025)", kind: "OFICIAL", url: "https://www.media.stellantis.com/uploads/br/news/lancamentoleapmotor-690a7ffb0afcc.pdf" },
    { key: "c10-itens", name: "Itens de série do C10 (ficha oficial distribuída pela rede e imprensa: O Povo, Motorshow)", kind: "IMPRENSA", url: "https://www.opovo.com.br/noticias/veiculos/2025/11/08/leapmotor-c10-o-suv-com-um-gerador-de-energia-ambulante.html" },
    { key: "leap-site-ofertas", name: "Site oficial Leapmotor Brasil: ofertas do C10 e do B10 Ultra-Híbrido", kind: "OFICIAL", url: "https://www.leapmotor.com.br/", checkedAt: "2026-12-04" },
    { key: "b10-itens", name: "Itens de série do B10 Elétrico (CNN Brasil e AutoPapo, abr/2026)", kind: "IMPRENSA", url: "https://www.cnnbrasil.com.br/auto/leapmotor-b10-sera-nacional-e-suv-eletrico-parte-de-r-182-990/" },
    { key: "ncap-c10", name: "Euro NCAP: Leapmotor C10, 5 estrelas (2024)", kind: "OFICIAL", url: "https://www.euroncap.com/en/results/leapmotor/c10/53757" },
    { key: "ncap-b10", name: "Leapmotor B10: 5 estrelas Euro NCAP (comunicado Stellantis Portugal)", kind: "OFICIAL", url: "https://www.media.stellantis.com/uploads/pt/attachment/5106/leapmotorb10_cincoestrelasncap-691edf95d2b5f.pdf" },
    { key: "leap-precos", name: "Preços públicos Leapmotor na campanha de Black Friday (Autoo, nov/2026)", kind: "IMPRENSA", url: "https://www.autoo.com.br/black-friday-da-leapmotor-mantm-preos-dos-suvs-mas-oferece-brindes-e-financiamento/" },
    { key: "leap-bf", name: "Black Friday Leapmotor: condições de financiamento (Vrum, nov/2026)", kind: "IMPRENSA", url: "https://www.vrum.com.br/bom-negocio/2026/11/7537602-leapmotor-oferece-suvs-com-ipva-seguro-ou-wallbox-gratis-em-black-friday.html" },
    { key: "t03-brasil", name: "Leapmotor T03 não será vendido no Brasil (Garagem360)", kind: "IMPRENSA", url: "https://garagem360.com.br/leapmotor-t03-fica-para-tras-e-stellantis-desiste-de-lancar-rival-do-byd-dolphin-mini/" },
    { key: "st-t03-eu", name: "Ficha técnica oficial Leapmotor T03, versão europeia (Stellantis Media)", kind: "OFICIAL", url: "https://www.media.stellantis.com/uploads/fr/attachment/8217/t03brochure_en-66f58fb03368c.pdf" },
    { key: "t03-uk", name: "Leapmotor T03: altura, peso e lugares (Fleet News, Reino Unido)", kind: "IMPRENSA", url: "https://www.fleetnews.co.uk/electric-fleet/electric-car-and-van-data/leapmotor/t03-3039" },
    { key: "t03-preco-pt", name: "Preço do T03 em Portugal (Guia do Automóvel)", kind: "IMPRENSA", url: "https://www.guiadoautomovel.pt/marcas/leapmotor/T03/precos" },

    // ---- Concorrentes ----
    { key: "geely-ex5", name: "Ficha técnica Geely EX5 (rede Geely Brasil)", kind: "OFICIAL", url: "https://static.autoforce.com/plugins/files/clientes/geely-brasil/produtos/ws/ficha-tecnica-geely-ex5.pdf" },
    { key: "geely-ex5-preco", name: "Preço Geely EX5 (Gazeta SP, set/2026)", kind: "IMPRENSA", url: "https://www.gazetasp.com.br/automotor/geely-ex5-oferece-nova-opcao-de-acabamento-da-cabine-na-versao-max-sem-custo-adicional/" },
    { key: "geely-emi", name: "Lançamento do Geely EX5 EM-i (O Povo, 16/04/2026)", kind: "IMPRENSA", url: "https://www.opovo.com.br/noticias/veiculos/2026/04/16/amp/geely-lanca-ex5-hibrido-com-autonomia-de-1-300-km-partindo-de-rs-1999-mil.html" },
    { key: "byd-yuan", name: "Ficha técnica BYD Yuan Plus AWD (BYD Brasil, rev. 09/07/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_YuanPlusAWD_V2.pdf" },
    { key: "byd-yuan-preco", name: "Preço BYD Yuan Plus AWD 2027 (AutoPapo)", kind: "IMPRENSA", url: "https://autopapo.com.br/noticia/byd-renova-yuan-plus-com-tracao-integral-e-desempenho-aprimorado/" },
    { key: "byd-songplus", name: "Ficha técnica BYD Song Plus 1.5T DM-i (BYD Brasil, jul/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_SongPlus1.5T_V2.pdf" },
    { key: "byd-songplus-preco", name: "Comunicado BYD Song Plus 2027 (BYD Brasil, 04/03/2026)", kind: "OFICIAL", url: "https://www.byd.com/br/noticias-byd-brasil/byd-song-plus-2027-alcanca-um-novo-patamar-com-motor-turbo---bat" },
    { key: "byd-songpro", name: "Ficha técnica BYD Song Pro DM-i Flex (BYD Brasil, rev. 05/08/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/product/songpro-flex/BYD_SongProFlex_Rev3_05_08_2026.pdf" },
    { key: "byd-songpro-preco", name: "Lançamento BYD Song Pro Flex 2027 (Band, 05/08/2026)", kind: "IMPRENSA", url: "https://www.band.com.br/bandmotor/noticias/novo-byd-song-pro-2027-ganha-visual-renovado-sem-subir-de-preco-202608052206" },
    { key: "byd-dolphin-gs", name: "Ficha técnica BYD Dolphin GS (BYD Brasil, rev. 09/07/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_DolphinGS_V2.pdf", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-se", name: "Ficha técnica BYD Dolphin Special Edition (BYD Brasil, rev. 09/07/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_DolphinSE_V2.pdf", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-plus", name: "Ficha técnica BYD Dolphin Plus (BYD Brasil, rev. 09/07/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_DolphinPlus_V2.pdf", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-site", name: "Página oficial do BYD Dolphin (BYD Brasil)", kind: "OFICIAL", url: "https://www.byd.com/br/car/dolphin", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-se-preco", name: "Comunicado de lançamento do Dolphin Special Edition (BYD Brasil, 07/04/2026)", kind: "OFICIAL", url: "https://www.byd.com/br/byd-lan%C3%A7a-dolphin-special-edition-e-yuan-plus-2027-tra%C3%A7%C3%A3o-integral", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-gs-preco", name: "Dolphin GS 2026 mantém preço de R$ 149.990 (Vrum, jul/2025; tabela FIPE 0 km de nov/2026 confirma)", kind: "IMPRENSA", url: "https://www.vrum.com.br/noticias/2025/07/7203200-byd-dolphin-gs-2026-estreia-com-novos-itens-e-mantem-preco-de-rs-149.html", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-plus-preco", name: "Preços da família Dolphin 2027 (Tabela Carros, abr/2026)", kind: "IMPRENSA", url: "https://tabelacarros.com/post/byd-atualiza-linha-2027-com-dolphin-e-yuan-plus-potentes", checkedAt: "2026-12-02" },

    // ---- Omoda | Jaecoo ----
    { key: "oj-site-e5", name: "Página oficial do novo Omoda E5: versões e preços (Omoda & Jaecoo Brasil)", kind: "OFICIAL", url: "https://www.omodajaecoo.com.br/novo-omoda-e5", checkedAt: "2026-12-04" },
    { key: "oj-site-omoda5", name: "Página oficial do Omoda 5 SHS-H: versões e preços (Omoda & Jaecoo Brasil)", kind: "OFICIAL", url: "https://www.omodajaecoo.com.br/omoda-5-shs-h", checkedAt: "2026-12-04" },
    { key: "oj-site-omoda7", name: "Página oficial do Omoda 7 SHS-P: versões e preços (Omoda & Jaecoo Brasil)", kind: "OFICIAL", url: "https://www.omodajaecoo.com.br/omoda-7-shs-p", checkedAt: "2026-12-04" },
    { key: "oj-site-jaecoo5", name: "Página oficial do Jaecoo 5 SHS-H: versões e preços (Omoda & Jaecoo Brasil)", kind: "OFICIAL", url: "https://www.omodajaecoo.com.br/jaecoo-5", checkedAt: "2026-12-04" },
    { key: "oj-site-jaecoo7", name: "Página oficial do Jaecoo 7 SHS-P: versões, itens e preços (Omoda & Jaecoo Brasil)", kind: "OFICIAL", url: "https://www.omodajaecoo.com.br/jaecoo-7", checkedAt: "2026-12-04" },
    { key: "oj-lanc-5-7", name: "Lançamento do Omoda 5 SHS-H e do Omoda 7 SHS-P (site oficial Omoda & Jaecoo Brasil)", kind: "OFICIAL", url: "https://omodajaecoo.com.br/noticias/omoda-jaecoo-brasil-lanca-modelos-omoda-5-shs-h-e-omoda-7-shs-p-no-mercado-brasileiro" },
    { key: "e5-terra", name: "Omoda E5 2027: motor, baterias, recarga e garantia (Terra, nov/2026)", kind: "IMPRENSA", url: "https://www.terra.com.br/noticias/omoda-e5-chega-a-preco-de-volkswagen-t-cross-veja-o-que-muda,0691cf4cb13aab883fd51475f6ed5022w3biugf7.html" },
    { key: "e5-primo", name: "Omoda E5 2027 Elite x Prestige: preços e equipamentos (Primo Auto, nov/2026)", kind: "IMPRENSA", url: "https://primoauto.com.br/novo-omoda-e5-2027-precos-elite-prestige-comparativo" },
    { key: "e5-comprecar", name: "Omoda E5 2027: telas e recarga por versão (Comprecar, nov/2026)", kind: "IMPRENSA", url: "https://blog.comprecar.com.br/blog/omoda-e5-2027-elite-prestige-diferencas/" },
    { key: "e5-desempenho", name: "Omoda E5 2027: 0 a 100 km/h e velocidade máxima (O Petróleo, dez/2026)", kind: "IMPRENSA", url: "https://opetroleo.com.br/omoda-e5-2027-fica-r-50-mil-mais-barato-ganha-motor-de-210-cv-e-desafia-rivais-no-brasil/" },
    { key: "e5-medidas", name: "Omoda E5 2027: medidas e recarga de 30% a 80% (Grupo Sentinela, nov/2026)", kind: "IMPRENSA", url: "https://www.gruposentinela.com.br/novo-omoda-e5-e-r-60-mil-mais-barato-que-antecessor-veja-precos-e-versoes/" },
    { key: "omoda5-webmotors", name: "Omoda 5: medidas e itens de série por versão (Webmotors)", kind: "IMPRENSA", url: "https://www.webmotors.com.br/omoda/5/2026" },
    { key: "omoda5-consumo", name: "Omoda 5: consumo Inmetro e tanque (Game Over Drive, out/2026)", kind: "IMPRENSA", url: "https://gameoverdrive.com.br/omoda-5-2026-preco-consumo-ficha-tecnica-versoes/" },
    { key: "omoda5-autopapo", name: "Omoda 5 HEV e Omoda 7 PHEV: bateria e garantia (AutoPapo)", kind: "IMPRENSA", url: "https://autopapo.com.br/noticia/omoda-5-omoda-7/" },
    { key: "omoda5-avaliacao", name: "Avaliação Omoda 5 Prestige: itens de série e garantia (Auto+)", kind: "IMPRENSA", url: "https://www.automaistv.com.br/avaliacao/omoda-5-e-um-soco-na-cara-de-outros-suvs-compactos-avaliacao/" },
    { key: "omoda7-vrum", name: "Omoda 7 SHS-P: medidas, porta-malas e garantia (Vrum, ago/2026)", kind: "IMPRENSA", url: "https://www.vrum.com.br/mercado/2026/08/7486324-omoda-jaecoo-8-e-omoda-7-sao-apresentados-no-brasil-veja-detalhes.html" },
    { key: "omoda7-rede", name: "Omoda 7 SHS-P: potências e velocidade máxima (rede Omoda Jaecoo Kazza Motors)", kind: "IMPRENSA", url: "https://www.omodajaecookazzamotors.com.br/novos/omoda-7-shs-p" },
    { key: "omoda7-europa", name: "Omoda 7 na Europa: bateria de 18,4 kWh e torque de 365 Nm (e-konomista, Portugal)", kind: "IMPRENSA", url: "https://www.e-konomista.pt/omoda-7-suv-hibrido/" },
    { key: "omoda7-teste", name: "Avaliação Omoda 7 PHEV: preços e teste de autonomia (Motor Show)", kind: "IMPRENSA", url: "https://motorshow.com.br/avaliacao-omoda-7-phev-chega-forte" },
    { key: "jaecoo7-2027", name: "Jaecoo 7 2027: versões, preços, ficha e equipamentos (Carro.Blog.Br, jul/2026)", kind: "IMPRENSA", url: "https://carro.blog.br/carros/jaecoo/jaecoo-7-2027-versoes-precos-ficha-tecnica-e-equipamentos-do-suv-hibrido-plug-in.html" },
    { key: "jaecoo7-medidas", name: "Ficha técnica do Jaecoo 7: medidas, porta-malas e tanque (O Povo)", kind: "IMPRENSA", url: "https://www.opovo.com.br/noticias/veiculos/2025/04/22/omoda-e5-e-jaecoo-7-suvs-feitos-para-a-transicao-energetica.html" },
    { key: "jaecoo7-itens", name: "Jaecoo 7 SHS: airbags, câmera 540° e potências (NSC Total)", kind: "IMPRENSA", url: "https://www.nsctotal.com.br/?p=7490577" },
    { key: "jaecoo5-band", name: "Jaecoo 5: preços após o lote de lançamento, consumo Inmetro e medidas (Band, out/2026)", kind: "IMPRENSA", url: "https://www.band.com.br/bandmotor/jaecoo-5-chega-ao-brasil-com-224-cv-e-preco-a-partir-de-r-154-990" },
    { key: "jaecoo5-webmotors", name: "Jaecoo 5 2027: desempenho, medidas e tanque (Webmotors)", kind: "IMPRENSA", url: "https://www.webmotors.com.br/jaecoo/5/2027" },
    { key: "jaecoo5-itens", name: "Jaecoo 5: itens da versão Comfort (AutoPapo, out/2026)", kind: "IMPRENSA", url: "https://autopapo.com.br/noticia/jaecoo-5-lancamento-preco-versoes/" },
    { key: "jaecoo5-rede", name: "Jaecoo 5 SHS-H: teto Sky Screen e potências (Eurovia Omoda Jaecoo)", kind: "IMPRENSA", url: "https://www.euroviaomoda.com.br/modelos/jaecoo-5-shs-h" },
    { key: "jaecoo5-garantia", name: "Jaecoo 5: lote de lançamento e garantia de sete anos (Mundo do Automóvel para PCD)", kind: "IMPRENSA", url: "https://mundodoautomovelparapcd.com.br/jaecoo-5-chega-ao-brasil-por-r-154-990-com-224-cv-e-consumo-de-155-km-l/" },
    { key: "e5-autoent", name: "Omoda E5 2027: ficha completa por versão, pesos, pneus, bancos e som (Autoentusiastas, nov/2026)", kind: "IMPRENSA", url: "https://autoentusiastas.com.br/?p=270503" },
    { key: "e5-revistacarro", name: "Novo Omoda E5: as quatro cores (Revista Carro, nov/2026)", kind: "IMPRENSA", url: "https://revistacarro.com.br/novo-omoda-e5-chega-por-r-149-mil-e-quer-desafiar-suvs/" },
    { key: "e5-rede", name: "Novo Omoda E5 Prestige: bancos bicolores (concessionária Omoda Jaecoo Now)", kind: "IMPRENSA", url: "https://omodajaecoonow.com.br/modelos/omoda-e5" },
    { key: "omoda5-cores", name: "Omoda 5 HEV: as quatro cores no Brasil (Auto+)", kind: "IMPRENSA", url: "https://www.automaistv.com.br/novidades/omoda-5-hibrido-tera-quatro-opcoes-de-cores-no-brasil/" },
    { key: "omoda5-g360", name: "Ficha técnica do Omoda 5 HEV: câmbio, tanque e itens da Prestige (Garagem360)", kind: "IMPRENSA", url: "https://garagem360.com.br/ficha-tecnica-do-omoda-5-hev-suv-hibrido-tem-224-cv-ate-1000-km-de-autonomia-e-preco-de-tcross/" },
    { key: "omoda5-fichacompleta", name: "Omoda 5 Prestige 1.5 HEV: pneus e diâmetro de giro (Ficha Completa)", kind: "IMPRENSA", url: "https://www.fichacompleta.com.br/carros/omoda/omoda-5-5-prestige-1-5-hev-2026" },
    { key: "omoda7-ficha", name: "Omoda 7 Luxury 2027: ficha técnica completa (Webmotors)", kind: "IMPRENSA", url: "https://www.webmotors.com.br/catalogo/comparativo-de-carros/omoda-7-2027-1-5-tgdi-phev-luxury-dht-388560" },
    { key: "omoda7-tribuna", name: "Omoda 7 SHS-P: porta-malas com bancos rebatidos e rodas por versão (Tribuna PR)", kind: "IMPRENSA", url: "https://www.tribunapr.com.br/noticias/automoveis/omoda-7-shs-p-preco-brasil-hibrido-plug-in/amp/" },
    { key: "jaecoo5-comprecar", name: "Jaecoo 5: cores, itens por versão e medidas (Comprecar, out/2026)", kind: "IMPRENSA", url: "https://www.comprecar.com.br/revista/jaecoo-5-chega-ao-brasil-a-partir-de-r-154990" },
    { key: "jaecoo5-autoo", name: "Jaecoo 5 2027: altura do solo (Autoo)", kind: "IMPRENSA", url: "https://www.autoo.com.br/jaecoo-5-2027-veja-preco-consumo-e-equipamentos-do-rival-de-t-cross-creta-e-outros/" },
    { key: "jaecoo7-encontra", name: "Jaecoo 7 2027: itens de cada versão (Encontra Carros)", kind: "IMPRENSA", url: "https://www.encontracarros.com.br/jaecoo-7-2027/amp/" },
    { key: "jaecoo7-elite", name: "Jaecoo 7 Elite: peso, altura do solo e capacidade de carga (Encontra Carros)", kind: "IMPRENSA", url: "https://www.encontracarros.com.br/?p=77188" },
    { key: "faq-lavar", name: "10 perguntas e respostas sobre como é ter um carro elétrico (AutoPapo)", kind: "IMPRENSA", url: "https://autopapo.com.br/noticia/perguntas-respostas-ter-carro-eletrico/" },
    { key: "faq-alagamento", name: "Carro elétrico pode atravessar alagamentos? Veja como agir (AutoPapo)", kind: "IMPRENSA", url: "https://autopapo.com.br/noticia/carro-eletrico-enchente/" },
    { key: "faq-efeito-memoria", name: "Bateria de carro elétrico 'vicia' igual à de um celular? (Autoo)", kind: "IMPRENSA", url: "https://www.autoo.com.br/bateria-de-carro-eletrico-vicia-igual-de-um-celular/" },
    { key: "faq-carregar-todo-dia", name: "Carregar carro elétrico todo dia estraga a bateria? (Vrum, jul/2026)", kind: "IMPRENSA", url: "https://www.vrum.com.br/aceleradas/2026/07/7470810-carregar-carro-eletrico-todo-dia-estraga-a-bateria-veja-a-resposta.html" },
    { key: "faq-autonomia-uso", name: "Autonomia e recarga de carros elétricos e híbridos (Webmotors)", kind: "IMPRENSA", url: "https://www.webmotors.com.br/carros-eletricos/autonomia-e-recarga/" },
    { key: "jaecoo7-vrum", name: "Jaecoo 7 2027: seis combinações de cores e bancos em couro desde a Elite (Vrum, jul/2026)", kind: "IMPRENSA", url: "https://www.vrum.com.br/mercado/2026/07/7454426-jaecoo-7-2027-estreia-novas-versoes-e-parte-de-rs-189.html" },
    { key: "oj-chegada", name: "Omoda e Jaecoo chegam ao Brasil: marcas distintas na mesma loja (CNN Brasil)", kind: "IMPRENSA", url: "https://www.cnnbrasil.com.br/auto/chinesas-omoda-e-jaecoo-chegam-ao-brasil-com-dois-modelos-saiba-os-precos/" },
    { key: "oj-2027", name: "Omoda & Jaecoo confirma sete lançamentos no Brasil em 2027 (Mecânica Online, set/2026)", kind: "IMPRENSA", url: "https://mecanicaonline.com.br/2026/09/omoda-jaecoo-confirma-sete-lancamentos-no-brasil-em-2027/" },

    // ---- Concorrentes da Omoda | Jaecoo ----
    { key: "gwm-h6-2027", name: "Haval H6 2027 vira híbrido plug-in flex fabricado no Brasil (GWM Media Center, jun/2026)", kind: "OFICIAL", url: "https://www.gwmmotors.com.br/pt/media-center/news/2026/gwm-haval-h6-se-torna-o-primeiro-hibrido-plug-in-flex-fabricado-no-brasil-e-fortalece-o-pioneirismo-da-marca-em-eletrificacao" },
    { key: "gwm-h6-numeros", name: "Haval H6 2027: preços, potências, 0 a 100 km/h e consumo (A Crítica)", kind: "IMPRENSA", url: "https://acritica.net/automoveis/gwm-haval-h6-2027-flex-preco-r-199990/" },
    { key: "gwm-h6-phev-preco", name: "Haval H6 PHEV19 2027 por R$ 250.000 (Autoo, jun/2026)", kind: "IMPRENSA", url: "https://www.autoo.com.br/gwm-lanca-haval-h6-hibrido-plug-in-flex-da-linha-2027-veja-precos-e-o-que-muda-no-suv/" },
    { key: "gwm-h6-phev-bateria", name: "Haval H6 PHEV19: bateria de 19 kWh e torque de 540 Nm (Olhar Digital)", kind: "IMPRENSA", url: "https://olhardigital.com.br/2025/11/18/carros-e-tecnologia/gwm-nova-familia-haval-h6-chega-ao-brasil-com-preco-inicial-de-r-223-mil/" },
    { key: "toyota-cc-hybrid", name: "Corolla Cross XRV Hybrid 2027: preço, potência e consumo Inmetro (Itatiaia, out/2026)", kind: "IMPRENSA", url: "https://www.itatiaia.com.br/auto/toyota-corolla-cross-ressuscita-versao-hibrida-para-brigar-com-chineses/" },
    { key: "toyota-cc-medidas", name: "Toyota Corolla Cross 2027: medidas e porta-malas (Webmotors)", kind: "IMPRENSA", url: "https://www.webmotors.com.br/toyota/corolla-cross/2027" },
    { key: "toyota-yc-precos", name: "Toyota Yaris Cross: preços e potência das versões (Itatiaia)", kind: "IMPRENSA", url: "https://www.itatiaia.com.br/auto/toyota-yaris-cross-veja-os-precos-equipamentos-e-consumo-das-versoes/" },
    { key: "toyota-yc-consumo", name: "Yaris Cross híbrido: consumo Inmetro, itens e garantia de 10 anos (Band)", kind: "IMPRENSA", url: "https://www.band.com.br/bandmotor/noticias/toyota-lanca-yaris-cross-2026-hibrido-com-preco-que-surpreende-o-mercado-202511191520" },

    // ---- Internas ----
    { key: "base", name: "Base inicial Cypher (conferir com material oficial)", kind: "ESTIMATIVA", url: null },
    { key: "treinamento", name: "Treinamento interno da concessionária", kind: "INTERNO", url: null }
].map(s => ({ checkedAt: VERIFICADO, ...s }));

const brands = [
    { slug: "leapmotor", name: "Leapmotor", country: "China", store: "leapmotor" },
    { slug: "omoda", name: "Omoda", country: "China", store: "omoda-jaecoo" },
    { slug: "jaecoo", name: "Jaecoo", country: "China", store: "omoda-jaecoo" },
    { slug: "byd", name: "BYD", country: "China" },
    { slug: "geely", name: "Geely", country: "China" },
    { slug: "gwm", name: "GWM", country: "China" },
    { slug: "toyota", name: "Toyota", country: "Japão" }
];

// Textos repetidos nas versões Leapmotor
const LEAP_GARANTIA = {
    garantia_anos: [6, "OFICIAL", "st-garantia"],
    garantia_bateria: ["8 anos para bateria, motor elétrico e inversor (veículo: 6 anos ou 150 mil km)", "OFICIAL", "st-garantia"]
};
const C10_EQUIP = {
    airbags: [7, "OFICIAL", "c10-itens"],
    adas: ["Leap Pilot (ADAS nível 2): piloto automático adaptativo com assistência em congestionamento, frenagem automática de emergência, assistente de faixa, alerta de ponto cego, leitura de placas e câmeras 360°", "OFICIAL", "c10-itens"],
    tela_central_pol: [14.6, "OFICIAL", "c10-itens"],
    ota: ["Sim", "OFICIAL", "c10-itens"],
    teto: ["Panorâmico Sky View de 2,1 m² (não abre)", "OFICIAL", "c10-itens"],
    conectividade: ["App Leapmotor com comandos remotos, chave digital no celular e cartão NFC, V2L (alimenta aparelhos externos)", "OFICIAL", "c10-itens"]
};

// Textos repetidos nas versões Omoda | Jaecoo
const OJ_GARANTIA = {
    garantia_anos: [7, "OFICIAL", "e5-terra"],
    garantia_bateria: ["8 anos (bateria de tração)", "OFICIAL", "e5-terra"]
};
const SHS_H = { // Super Hybrid System híbrido pleno (Omoda 5 e Jaecoo 5)
    potencia_cv: 224, torque_nm: 295, zero_100: 7.9, vel_max: 175, tracao: "Dianteira",
    bateria_kwh: 1.83
};

const models = [
    // Marca comercializada
    {
        slug: "leap-b10", brand: "leapmotor", name: "B10", bodyType: "SUV", segment: "SUV médio",
        powertrain: "BEV", color: "#4f6b8a",
        tagline: "SUV médio 100% elétrico ou Ultra-Híbrido, com tração traseira",
        description: "SUV médio de 4,5 m e 2,735 m de entre-eixos, produzido para o Brasil em duas versões: Elétrico (bateria de 56,2 kWh, 288 km pelo Inmetro) e Ultra-Híbrido REEV (bateria de 18,8 kWh e motor 1.5 que só gera energia, até 900 km WLTP). Nas duas, quem move as rodas é sempre o motor elétrico traseiro de 218 cv. Sete airbags, central de 14,6\" e teto panorâmico de série.",
        competitors: ["byd-song-pro", "geely-ex5", "byd-yuan-plus"],
        versions: [
            {
                name: "B10 Elétrico", modelYear: 2027, price: 182990, priceStatus: "OFICIAL", priceSource: "leap-precos",
                source: "st-b10-bev", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 56.2, autonomia_inmetro: 288,
                    potencia_cv: 218, torque_nm: 240, zero_100: 7.6, vel_max: 170, tracao: "Traseira",
                    recarga_dc_kw: 140, recarga_ac_kw: 11, dc_30_80_min: 16,
                    comprimento_mm: 4515, entre_eixos_mm: 2735, porta_malas_l: 405,
                    airbags: [7, "OFICIAL", "b10-itens"],
                    adas: ["ADAS nível 2: piloto automático inteligente, centralizador de faixa, frenagem automática de emergência, alerta de ponto cego, alerta de tráfego cruzado com frenagem e câmera 360°", "OFICIAL", "b10-itens"],
                    ncap: ["5 estrelas Euro NCAP (2025)", "OFICIAL", "ncap-b10"],
                    tela_central_pol: [14.6, "OFICIAL", "b10-itens"],
                    teto: ["Panorâmico Skyview de 1,8 m² com cortina elétrica", "OFICIAL", "b10-itens"],
                    conectividade: ["Android Auto e Apple CarPlay sem fio, app Leap+", "OFICIAL", "b10-itens"],
                    ...LEAP_GARANTIA
                }
            },
            {
                name: "B10 Ultra-Híbrido", modelYear: 2027, price: 189990, priceStatus: "OFICIAL", priceSource: "leap-site-ofertas",
                source: "st-b10-reev", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 18.8, autonomia_inmetro: 68, autonomia_total_wltp: 900,
                    consumo_cidade_kml: 13.5, consumo_estrada_kml: 12.3,
                    potencia_cv: 218, torque_nm: 240, zero_100: 7.8, vel_max: 170, tracao: "Traseira",
                    motor_combustao: "1.5 a gasolina (1.499 cm³), só gera energia: não move as rodas. Tanque de 50 L",
                    recarga_dc_kw: 46, recarga_ac_kw: 6.6, dc_30_80_min: 18,
                    comprimento_mm: 4530, entre_eixos_mm: 2735, porta_malas_l: 350,
                    airbags: [7, "OFICIAL", "st-b10-reev-press"],
                    adas: ["Leap Pilot (nível 2): frenagem automática com detecção de pedestres e ciclistas, assistente de faixa, piloto automático adaptativo, alerta de tráfego cruzado traseiro, alerta de ponto cego, farol alto automático, leitura de placas e monitor de fadiga", "OFICIAL", "st-b10-reev-press"],
                    ncap: ["\"Nota máxima\" em testes de segurança, segundo a Leapmotor (o comunicado não diz qual programa)", "NAO_CONFIRMADO", "st-b10-reev-press"],
                    tela_central_pol: [14.6, "OFICIAL", "st-b10-reev-press"],
                    teto: ["Panorâmico SkyView de mais de 1,8 m²", "OFICIAL", "st-b10-reev-press"],
                    conectividade: ["Android Auto e Apple CarPlay sem fio, câmera 360°, som de 12 alto-falantes", "OFICIAL", "st-b10-reev-press"],
                    garantia_anos: [6, "OFICIAL", "st-b10-reev-press"],
                    garantia_bateria: ["8 anos para bateria, motor elétrico e componentes de alta tensão", "OFICIAL", "st-b10-reev-press"]
                }
            }
        ]
    },
    {
        slug: "leap-c10", brand: "leapmotor", name: "C10", bodyType: "SUV", segment: "SUV grande",
        powertrain: "BEV", color: "#1f5a44",
        tagline: "SUV grande 100% elétrico ou Ultra-Híbrido, com quase 1.000 km de autonomia",
        description: "SUV de 4,74 m com 2,825 m de entre-eixos e acabamento premium, em duas versões: Elétrico (bateria de 69,9 kWh, 338 km pelo Inmetro, porta-malas de 465 L + 32 L dianteiro) e Ultra-Híbrido REEV (bateria de 28,4 kWh, 111 km só no elétrico pelo Inmetro e até 950 km WLTP com o gerador 1.5). Tração sempre elétrica, traseira. 5 estrelas Euro NCAP.",
        competitors: ["byd-song-plus", "geely-ex5", "byd-yuan-plus", "byd-song-pro"],
        versions: [
            {
                name: "C10 Elétrico", modelYear: 2027, price: 214990, priceStatus: "OFICIAL", priceSource: "leap-precos",
                source: "st-c10-bev", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 69.9, autonomia_inmetro: 338,
                    potencia_cv: 218, torque_nm: 320, zero_100: 8.3, vel_max: 170, tracao: "Traseira",
                    recarga_dc_kw: 84, recarga_ac_kw: 11, dc_30_80_min: 30,
                    comprimento_mm: 4739, entre_eixos_mm: 2825, porta_malas_l: 465,
                    ncap: ["5 estrelas Euro NCAP (2024)", "OFICIAL", "ncap-c10"],
                    ...C10_EQUIP,
                    ...LEAP_GARANTIA
                }
            },
            {
                name: "C10 Ultra-Híbrido", modelYear: 2027, price: 219990, priceStatus: "OFICIAL", priceSource: "leap-precos",
                source: "st-c10-reev", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 28.4, autonomia_inmetro: 111, autonomia_total_wltp: 950,
                    potencia_cv: 215, torque_nm: 320, zero_100: 8.2, vel_max: 170, tracao: "Traseira",
                    motor_combustao: "1.5 a gasolina (1.499 cm³, ciclo Atkinson), só gera energia: não move as rodas. Tanque de 50 L",
                    recarga_dc_kw: 65, recarga_ac_kw: 6.6, dc_30_80_min: 18,
                    comprimento_mm: 4739, entre_eixos_mm: 2825, porta_malas_l: 435,
                    ncap: ["5 estrelas Euro NCAP (teste de 2024, feito na versão elétrica)", "OFICIAL", "ncap-c10"],
                    ...C10_EQUIP,
                    ...LEAP_GARANTIA
                }
            }
        ]
    },

    // Referência (não vendido no Brasil)
    {
        slug: "leap-t03", brand: "leapmotor", name: "T03", bodyType: "HATCH", segment: "Compacto urbano",
        powertrain: "BEV", color: "#7fa8a0", soldInBrazil: false,
        tagline: "Hatch urbano elétrico vendido na Europa (não vendido no Brasil)",
        description: "Fica no sistema só como referência: a Stellantis desistiu de vender o T03 no Brasil. Na Europa é um compacto de 3,62 m e 4 lugares, com bateria de 37,3 kWh e 265 km de autonomia combinada (WLTP), vendido a partir de cerca de 19,3 mil euros em Portugal. Os números abaixo são da ficha europeia; não há medição do Inmetro.",
        competitors: [],
        versions: [{
            name: "T03 (Europa)", modelYear: 2025, price: null, priceStatus: "NAO_CONFIRMADO", priceSource: "t03-preco-pt",
            source: "st-t03-eu", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 37.3, autonomia_wltp: 265, consumo_kwh_100: 16.3,
                potencia_cv: 95, torque_nm: 158, zero_100: 12.7, vel_max: 130, tracao: "Dianteira",
                recarga_dc_kw: 48, recarga_ac_kw: 6.6, dc_30_80_min: 36,
                comprimento_mm: 3620, entre_eixos_mm: 2400, porta_malas_l: 210,
                airbags: 6, adas: "LEAP Pilot: piloto automático adaptativo, frenagem automática de emergência, alerta de colisão, assistente e alerta de faixa, ponto cego, alerta de abertura de porta e monitor de fadiga",
                ncap: ["Sem resultado Euro NCAP publicado", "NAO_CONFIRMADO", "st-t03-eu"],
                tela_central_pol: 10.1, ota: "Sim", teto: "Panorâmico com cortina elétrica",
                conectividade: "App Leapmotor com comandos remotos e chave Bluetooth, Wi-Fi a bordo, navegação online"
            }
        }]
    },

    // Concorrentes
    {
        slug: "geely-ex5", brand: "geely", name: "EX5", bodyType: "SUV", segment: "SUV médio",
        powertrain: "BEV", color: "#8a99ad", competitors: [],
        tagline: "SUV médio 100% elétrico, tração dianteira",
        versions: [{
            name: "EX5 Pro", modelYear: 2026, price: 195800, priceStatus: "NAO_CONFIRMADO", priceSource: "geely-ex5-preco", // Gazeta SP (set/2026) diz R$ 195.800; Webmotors ainda mostra R$ 205.800
            source: "geely-ex5", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 60.22, autonomia_inmetro: 413, potencia_cv: 218, torque_nm: 320, zero_100: 6.9, vel_max: 180,
                tracao: "Dianteira", recarga_dc_kw: 100, recarga_ac_kw: 11, dc_30_80_min: 20,
                comprimento_mm: 4615, entre_eixos_mm: 2750, porta_malas_l: 461,
                airbags: 6, adas: "ACC, assistente de faixa, frenagem automática de emergência, ponto cego, alerta e frenagem de tráfego cruzado traseiro, câmera 540°",
                tela_central_pol: 15.4,
                garantia_anos: [6, "NAO_CONFIRMADO"],
                garantia_bateria: ["8 anos ou 150 mil km (a ficha não deixa claro)", "NAO_CONFIRMADO"]
            }
        }]
    },
    {
        slug: "byd-yuan-plus", brand: "byd", name: "Yuan Plus AWD", bodyType: "SUV", segment: "SUV compacto",
        powertrain: "BEV", color: "#7aa6c9", competitors: [],
        tagline: "SUV elétrico com dois motores e tração integral",
        versions: [{
            name: "Yuan Plus AWD", modelYear: 2027, price: 269990, priceStatus: "OFICIAL", priceSource: "byd-yuan-preco",
            source: "byd-yuan", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 74.88, autonomia_inmetro: 378, potencia_cv: 449, torque_nm: 560, zero_100: 3.9, vel_max: 200,
                tracao: "Integral (AWD)", recarga_dc_kw: 205, recarga_ac_kw: 11,
                comprimento_mm: 4455, entre_eixos_mm: 2720, porta_malas_l: 490,
                adas: "ACC, assistente de faixa, frenagem automática de emergência, ponto cego, alertas e frenagem de tráfego cruzado dianteiro e traseiro, leitura de placas",
                tela_central_pol: 15.6,
                garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km)"
            }
        }]
    },
    {
        slug: "byd-song-plus", brand: "byd", name: "Song Plus DM-i", bodyType: "SUV", segment: "SUV médio",
        powertrain: "PHEV", color: "#7aa6c9", competitors: [],
        tagline: "SUV híbrido plug-in: motor a combustão também move as rodas",
        versions: [{
            name: "Song Plus 1.5T DM-i", modelYear: 2027, price: 249990, priceStatus: "OFICIAL", priceSource: "byd-songplus-preco",
            source: "byd-songplus", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 26.6, autonomia_inmetro: 99, autonomia_total_nedc: 1150, potencia_cv: 240, torque_nm: 300, zero_100: 8.1, vel_max: 180,
                motor_combustao: "1.5 turbo a gasolina, também move as rodas (híbrido plug-in). Tanque de 57 L", tracao: "Dianteira",
                recarga_dc_kw: 18, recarga_ac_kw: 6.6, comprimento_mm: 4780, entre_eixos_mm: 2770, porta_malas_l: 552,
                adas: "ACC, assistente de faixa, frenagem automática de emergência, ponto cego, alertas de colisão e de tráfego cruzado traseiro, leitura de placas",
                tela_central_pol: 15.6,
                garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km)"
            }
        }]
    },
    {
        slug: "byd-song-pro", brand: "byd", name: "Song Pro DM-i Flex", bodyType: "SUV", segment: "SUV médio",
        powertrain: "PHEV", color: "#7aa6c9", competitors: [],
        tagline: "SUV híbrido plug-in flex, produzido no Brasil",
        versions: [{
            name: "Song Pro GS Flex", modelYear: 2027, price: 199990, priceStatus: "OFICIAL", priceSource: "byd-songpro-preco",
            source: "byd-songpro", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 18.3, autonomia_inmetro: 72, autonomia_total_nedc: 1105, potencia_cv: 219, torque_nm: 300, zero_100: 8.8, vel_max: 180,
                motor_combustao: "1.5 flex (etanol ou gasolina), também move as rodas (híbrido plug-in). Tanque de 52 L", tracao: "Dianteira",
                recarga_ac_kw: 6.6, comprimento_mm: 4740, entre_eixos_mm: 2710, porta_malas_l: 530,
                adas: "ACC, assistente de faixa, frenagem automática de emergência, alerta de colisão frontal, leitura de placas; ponto cego e tráfego cruzado traseiro (conferir na GS)",
                tela_central_pol: 12.8, teto: "Panorâmico com abertura elétrica (GS)",
                garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km, uso não comercial)"
            }
        }]
    },
    {
        slug: "byd-dolphin", brand: "byd", name: "Dolphin", bodyType: "HATCH", segment: "Hatch compacto",
        powertrain: "BEV", color: "#7aa6c9", competitors: [],
        tagline: "Hatch compacto 100% elétrico, nas versões GS, Special Edition e Plus",
        description: "O hatch elétrico mais conhecido da BYD no Brasil, com 2,70 m de entre-eixos (espaço interno de carro maior). Três versões: GS (entrada, 95 cv, 291 km pelo Inmetro), Special Edition (visual novo, 177 cv e pacote completo de assistências) e Plus (bateria maior, 204 cv, 330 km e teto panorâmico). Ponto fraco do GS e do SE: porta-malas de 250 L. O GS não tem frenagem automática nem alerta de faixa.",
        versions: [
            {
                name: "Dolphin GS", modelYear: 2026, price: 149990, priceStatus: "OFICIAL", priceSource: "byd-dolphin-gs-preco",
                source: "byd-dolphin-gs", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 44.9, autonomia_inmetro: 291, potencia_cv: 95, torque_nm: 180, zero_100: 10.9, vel_max: 150,
                    tracao: "Dianteira", recarga_dc_kw: 60, recarga_ac_kw: 6.6, dc_30_80_min: [30, "OFICIAL", "byd-dolphin-site"],
                    comprimento_mm: 4130, entre_eixos_mm: 2700, porta_malas_l: 250,
                    airbags: 6, adas: "Só o básico: piloto automático simples (sem ACC), controle de estabilidade e tração, monitoramento da pressão dos pneus. Sem frenagem automática, alerta de faixa ou ponto cego",
                    tela_central_pol: 12.8, ota: "Sim", conectividade: "V2L (alimenta aparelhos externos)",
                    garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km; uso comercial: 6 anos ou 100 mil km)"
                }
            },
            {
                name: "Dolphin Special Edition", modelYear: 2027, price: 159990, priceStatus: "OFICIAL", priceSource: "byd-dolphin-se-preco",
                source: "byd-dolphin-se", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 45.12, autonomia_inmetro: 272, potencia_cv: 177, torque_nm: 290, zero_100: 8, vel_max: 160,
                    tracao: "Dianteira", recarga_dc_kw: 80, recarga_ac_kw: 6.6,
                    comprimento_mm: 4280, entre_eixos_mm: 2700, porta_malas_l: 250,
                    airbags: 6, adas: "Pacote ADAS 2: ACC, alerta de colisão frontal, frenagem automática de emergência, assistente e alerta de mudança de faixa, ponto cego, alerta e frenagem de tráfego cruzado traseiro, alerta de abertura de porta, farol alto automático e câmera 360°",
                    tela_central_pol: 12.8, ota: "Sim", conectividade: "Apple CarPlay e Android Auto, Google Assistente, carregador de celular por indução de 50 W",
                    garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km; uso comercial: 6 anos ou 100 mil km)"
                }
            },
            {
                name: "Dolphin Plus", modelYear: 2026, price: 184800, priceStatus: "NAO_CONFIRMADO", priceSource: "byd-dolphin-plus-preco", // preço de tabela de abr/2026; FIPE 0 km de out/2026: R$ 182.902
                source: "byd-dolphin-plus", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 60.48, autonomia_inmetro: 330, potencia_cv: 204, torque_nm: 310, zero_100: 7, vel_max: 160,
                    tracao: "Dianteira", recarga_dc_kw: 80, recarga_ac_kw: 11,
                    comprimento_mm: 4290, entre_eixos_mm: 2700, porta_malas_l: 345,
                    airbags: 7, adas: "Pacote ADAS 2: ACC, alertas de colisão frontal e traseira, frenagem automática de emergência, assistente e alerta de mudança de faixa, ponto cego, alertas e frenagem de tráfego cruzado dianteiro e traseiro, leitura de placas, alerta de abertura de porta e câmera 360°",
                    tela_central_pol: 12.8, ota: "Sim", teto: "Panorâmico com cortina elétrica",
                    conectividade: "Apple CarPlay e Android Auto, pacote de dados 4G, V2L",
                    garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km; uso comercial: 6 anos ou 100 mil km)"
                }
            }
        ]
    },
    // ---- Omoda | Jaecoo (loja omoda-jaecoo) ----
    {
        slug: "omoda-e5", brand: "omoda", name: "E5", bodyType: "SUV", segment: "SUV compacto",
        powertrain: "BEV", color: "#8c97a6",
        tagline: "SUV cupê 100% elétrico de 210 cv, a partir de R$ 160.990",
        description: "Renovado na linha 2027, com motor dianteiro de 210 cv e duas baterias: Elite (50,6 kWh, 278 km pelo Inmetro, recarga rápida de 110 kW) e Prestige (60,9 kWh, 320 km, 130 kW). Porta-malas de 372 L + 32 L dianteiro. No lote de lançamento (nov/2026) saiu por R$ 149.990 e R$ 179.990; hoje, R$ 160.990 e R$ 185.990 no site oficial. A Prestige soma o pacote de assistências (ADAS), teto solar, tela de 15,6\", som Sony e câmera 540°.",
        competitors: ["byd-dolphin", "geely-ex5", "byd-yuan-plus", "leap-b10"],
        versions: [
            {
                name: "E5 Elite", modelYear: 2027, price: 160990, priceStatus: "OFICIAL", priceSource: "oj-site-e5",
                source: "e5-terra", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 50.6, autonomia_inmetro: 278, potencia_cv: 210, torque_nm: 288,
                    zero_100: [7.2, "OFICIAL", "e5-desempenho"], vel_max: [171, "OFICIAL", "e5-desempenho"], tracao: "Dianteira",
                    recarga_dc_kw: 110, recarga_ac_kw: 6.6, dc_30_80_min: [16, "OFICIAL", "e5-medidas"],
                    comprimento_mm: [4550, "OFICIAL", "e5-medidas"], entre_eixos_mm: [2630, "OFICIAL", "e5-medidas"], porta_malas_l: [372, "OFICIAL", "e5-medidas"],
                    airbags: [7, "OFICIAL", "e5-primo"],
                    adas: ["Sem o pacote de assistências ativas (fica só na Prestige)", "OFICIAL", "e5-terra"],
                    tela_central_pol: [12.3, "OFICIAL", "e5-comprecar"],
                    ...OJ_GARANTIA
                }
            },
            {
                name: "E5 Prestige", modelYear: 2027, price: 185990, priceStatus: "OFICIAL", priceSource: "oj-site-e5",
                source: "e5-terra", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 60.9, autonomia_inmetro: 320, potencia_cv: 210, torque_nm: 288,
                    zero_100: [7.2, "OFICIAL", "e5-desempenho"], vel_max: [171, "OFICIAL", "e5-desempenho"], tracao: "Dianteira",
                    recarga_dc_kw: 130, recarga_ac_kw: 11, dc_30_80_min: [16, "OFICIAL", "e5-medidas"],
                    comprimento_mm: [4550, "OFICIAL", "e5-medidas"], entre_eixos_mm: [2630, "OFICIAL", "e5-medidas"], porta_malas_l: [372, "OFICIAL", "e5-medidas"],
                    airbags: [7, "OFICIAL", "e5-primo"],
                    adas: ["Pacote de assistências à condução (piloto automático adaptativo, frenagem automática e assistentes de faixa) e câmera 540°", "OFICIAL", "e5-primo"],
                    tela_central_pol: [15.6, "OFICIAL", "e5-comprecar"],
                    teto: ["Teto solar", "OFICIAL", "e5-primo"],
                    conectividade: ["Som Sony de 8 alto-falantes, bancos dianteiros com ventilação, aquecimento e massagem, V2L (alimenta aparelhos externos)", "OFICIAL", "e5-primo"],
                    ...OJ_GARANTIA
                }
            }
        ]
    },
    {
        slug: "omoda-5", brand: "omoda", name: "5 SHS-H", bodyType: "SUV", segment: "SUV compacto",
        powertrain: "HEV", color: "#6b7480",
        tagline: "SUV cupê híbrido pleno de 224 cv que não precisa de tomada",
        description: "Híbrido pleno (SHS-H): motor 1.5 turbo a gasolina de 135 cv e elétrico de 204 cv, 224 cv combinados, câmbio híbrido DHT e bateria de 1,83 kWh que se recarrega sozinha. Faz 15,1 km/l na cidade e 13,2 km/l na estrada (Inmetro) e passa de 1.000 km com um tanque, segundo a marca. 7 airbags, incluindo um central entre os bancos da frente, e 14 assistências à condução.",
        competitors: ["toyota-corolla-cross-hybrid", "gwm-h6-hev", "byd-song-pro"],
        versions: ["Luxury", "Prestige"].map(v => ({
            name: `5 SHS-H ${v}`, modelYear: 2027,
            price: v === "Luxury" ? 167990 : 186990, priceStatus: "OFICIAL", priceSource: "oj-site-omoda5",
            source: "oj-lanc-5-7", specStatus: "OFICIAL",
            specs: {
                ...SHS_H,
                bateria_kwh: [1.83, "OFICIAL", "omoda5-autopapo"],
                torque_nm: [295, "OFICIAL", "omoda5-consumo"],
                tracao: ["Dianteira", "OFICIAL", "omoda5-consumo"],
                motor_combustao: ["1.5 turbo a gasolina (135 cv) + motor elétrico de 204 cv. Híbrido pleno: não carrega na tomada. Tanque de 51 L", "OFICIAL", "omoda5-consumo"],
                consumo_cidade_kml: [15.1, "OFICIAL", "omoda5-consumo"], consumo_estrada_kml: [13.2, "OFICIAL", "omoda5-consumo"],
                comprimento_mm: [4447, "OFICIAL", "omoda5-webmotors"], entre_eixos_mm: [2610, "OFICIAL", "omoda5-webmotors"], porta_malas_l: [372, "OFICIAL", "omoda5-webmotors"],
                airbags: [7, "OFICIAL", "omoda5-webmotors"],
                adas: "14 assistências: piloto automático adaptativo em qualquer velocidade, monitor de ponto cego, assistente de permanência em faixa e frenagem automática de emergência. Câmeras 360°",
                tela_central_pol: 12.3,
                teto: ["Teto solar (só sobre os bancos da frente)", "OFICIAL", "omoda5-avaliacao"],
                conectividade: "Duas telas curvas de 12,3\" (painel e central), Android Auto e Apple CarPlay sem fio, carregador por indução de 50 W",
                garantia_anos: [7, "OFICIAL", "omoda5-avaliacao"],
                garantia_bateria: ["8 anos ou 150 mil km", "OFICIAL", "omoda5-autopapo"]
            }
        }))
    },
    {
        slug: "omoda-7", brand: "omoda", name: "7 SHS-P", bodyType: "SUV", segment: "SUV médio",
        powertrain: "PHEV", color: "#9aa3ad",
        tagline: "SUV híbrido plug-in de 279 cv, topo de linha da Omoda",
        description: "Híbrido plug-in (SHS-P) com motor 1.5 turbo e elétrico de 204 cv, 279 cv combinados. Roda até 60 km só no elétrico (Inmetro) e 1.200 km no total, segundo a marca; em teste no Brasil passou de 1.400 km com um tanque. Mede 4,66 m, com 2,72 m de entre-eixos e porta-malas de 590 L. Central de 15,6\" nas duas versões; a Prestige soma rodas 20\", head-up display, som Sony de 12 alto-falantes e 8 airbags.",
        competitors: ["byd-song-plus", "gwm-h6-phev", "leap-c10"],
        versions: ["Luxury", "Prestige"].map(v => ({
            name: `7 SHS-P ${v}`, modelYear: 2026,
            price: v === "Luxury" ? 254990 : 279990, priceStatus: "OFICIAL", priceSource: "oj-site-omoda7",
            source: "oj-lanc-5-7", specStatus: "OFICIAL",
            specs: {
                potencia_cv: 279, torque_nm: [365, "NAO_CONFIRMADO", "omoda7-europa"], zero_100: 8.4,
                vel_max: [180, "OFICIAL", "omoda7-rede"], tracao: "Dianteira",
                bateria_kwh: [18.4, "NAO_CONFIRMADO", "omoda7-europa"],
                autonomia_inmetro: 60, autonomia_total: 1200,
                motor_combustao: ["1.5 turbo a gasolina (135 cv) + motor elétrico de 204 cv. Híbrido plug-in", "OFICIAL", "omoda7-rede"],
                comprimento_mm: [4660, "OFICIAL", "omoda7-vrum"], entre_eixos_mm: [2720, "OFICIAL", "omoda7-vrum"], porta_malas_l: [590, "OFICIAL", "omoda7-vrum"],
                ...(v === "Prestige" ? { airbags: 8 } : {}),
                tela_central_pol: 15.6,
                conectividade: v === "Prestige"
                    ? "Head-up display colorido, som Sony de 12 alto-falantes (390 W), banco do passageiro com massagem, aquecimento e ventilação, carregador por indução de 50 W"
                    : "Head-up display colorido, carregador por indução de 50 W",
                garantia_anos: [7, "OFICIAL", "omoda7-vrum"],
                garantia_bateria: ["8 anos", "OFICIAL", "omoda7-vrum"]
            }
        }))
    },
    {
        slug: "jaecoo-5", brand: "jaecoo", name: "5 SHS-H", bodyType: "SUV", segment: "SUV compacto",
        powertrain: "HEV", color: "#4d6b7a",
        tagline: "SUV compacto híbrido pleno de 224 cv, o mais em conta da marca",
        description: "Mesmo conjunto híbrido pleno do Omoda 5 (1.5 turbo de 135 cv + elétrico de 204 cv, 224 cv combinados), num SUV de visual quadrado com 4,38 m e porta-malas de 410 L (1.214 L com bancos rebatidos). Faz 15,5 km/l na cidade e 13,7 km/l na estrada (Inmetro). Lançado em 01/10/2026 com lote de 3.600 unidades a R$ 154.990 (Comfort) e R$ 179.990 (Prestige); hoje o site oficial mostra R$ 155.990 e R$ 180.990. A grande diferença da Prestige é o pacote de segurança (ADAS).",
        competitors: ["toyota-yaris-cross-hybrid", "toyota-corolla-cross-hybrid", "byd-song-pro"],
        versions: ["Comfort", "Prestige"].map(v => ({
            name: `5 SHS-H ${v}`, modelYear: 2027,
            price: v === "Comfort" ? 155990 : 180990, priceStatus: "OFICIAL", priceSource: "oj-site-jaecoo5",
            source: "jaecoo5-band", specStatus: "OFICIAL",
            specs: {
                ...SHS_H,
                zero_100: [7.9, "OFICIAL", "jaecoo5-webmotors"], vel_max: [175, "OFICIAL", "jaecoo5-webmotors"],
                motor_combustao: ["1.5 turbo a gasolina (135 cv) + motor elétrico de 204 cv. Híbrido pleno: não carrega na tomada. Tanque de 51 L", "OFICIAL", "jaecoo5-webmotors"],
                consumo_cidade_kml: 15.5, consumo_estrada_kml: 13.7,
                comprimento_mm: 4380, entre_eixos_mm: 2620, porta_malas_l: 410,
                ...(v === "Comfort"
                    ? { airbags: [6, "OFICIAL", "jaecoo5-itens"], tela_central_pol: [9, "OFICIAL", "jaecoo5-itens"],
                        adas: ["Sem o pacote ADAS (só na Prestige). Tem piloto automático e câmera de ré", "OFICIAL", "jaecoo5-itens"] }
                    : { adas: ["Pacote ADAS de assistências à condução (a principal diferença para a Comfort)", "OFICIAL", "jaecoo5-band"],
                        teto: ["Panorâmico Sky Screen de 1,45 m²", "NAO_CONFIRMADO", "jaecoo5-rede"] }),
                garantia_anos: [7, "OFICIAL", "jaecoo5-garantia"]
            }
        }))
    },
    {
        slug: "jaecoo-7", brand: "jaecoo", name: "7", bodyType: "SUV", segment: "SUV médio",
        powertrain: "PHEV", color: "#5b6f63",
        tagline: "SUV médio híbrido plug-in de 339 cv e 79 km no elétrico",
        description: "Híbrido plug-in (SHS-P): motor 1.5 turbo de 135 cv e elétrico de 204 cv, 339 cv e 52 kgfm combinados. Bateria de 18,4 kWh, 79 km só no elétrico (Inmetro) e 1.200 km no total com o tanque de 60 L, segundo a marca. Linha 2027 em três versões: Elite, SHS Luxury (câmera 540°, ADAS, bancos ventilados, teto panorâmico) e SHS Prestige (soma monitor de ponto cego, centralização na faixa, head-up display e som Sony).",
        competitors: ["byd-song-pro", "byd-song-plus", "gwm-h6-phev", "leap-c10"],
        versions: [
            { nome: "7 Elite", preco: 190990 },
            { nome: "7 SHS Luxury", preco: 235990 },
            { nome: "7 SHS Prestige", preco: 257990 }
        ].map(({ nome, preco }) => ({
            name: nome, modelYear: 2027, price: preco, priceStatus: "OFICIAL", priceSource: "oj-site-jaecoo7",
            source: "jaecoo7-2027", specStatus: "OFICIAL",
            specs: {
                potencia_cv: 339, torque_nm: 510, bateria_kwh: [18.4, "OFICIAL", "oj-site-jaecoo7"], autonomia_inmetro: 79, autonomia_total: 1200,
                motor_combustao: "1.5 turbo a gasolina (135 cv, 20,4 kgfm) + motor elétrico de 204 cv (31,6 kgfm). Híbrido plug-in. Tanque de 60 L",
                comprimento_mm: [4500, "OFICIAL", "jaecoo7-medidas"], entre_eixos_mm: [2672, "OFICIAL", "jaecoo7-medidas"], porta_malas_l: [500, "OFICIAL", "jaecoo7-medidas"],
                airbags: nome === "7 Elite" ? [6, "OFICIAL", "oj-site-jaecoo7"] : [7, "OFICIAL", "jaecoo7-itens"],
                ...(nome === "7 Elite" ? {} : {
                    adas: nome === "7 SHS Prestige"
                        ? "Câmera 540°, piloto automático adaptativo, frenagem automática de emergência, alerta e centralização de faixa, assistente de congestionamento, monitor de ponto cego, alerta de tráfego cruzado, alerta de colisão traseira e monitor de fadiga"
                        : "Câmera 540°, piloto automático adaptativo, frenagem automática de emergência, alerta de saída de faixa e assistente de congestionamento",
                    tela_central_pol: 14.8,
                    teto: "Solar panorâmico",
                    conectividade: nome === "7 SHS Prestige" ? "Painel digital de 10,25\", head-up display, som Sony, bancos dianteiros ventilados, carregador por indução refrigerado" : "Painel digital de 10,25\", bancos dianteiros ventilados, carregador por indução refrigerado"
                }),
                garantia_anos: [7, "ESTIMADO", "oj-lanc-5-7"]
            }
        }))
    },

    // ---- Concorrentes da Omoda | Jaecoo ----
    {
        slug: "gwm-h6-hev", brand: "gwm", name: "Haval H6 HEV", bodyType: "SUV", segment: "SUV médio",
        powertrain: "HEV", color: "#7a8691", competitors: [],
        tagline: "SUV médio híbrido pleno flex de 248 cv, feito no Brasil",
        versions: [{
            name: "Haval H6 HEV ONE", modelYear: 2027, price: 199990, priceStatus: "OFICIAL", priceSource: "gwm-h6-numeros",
            source: "gwm-h6-numeros", specStatus: "OFICIAL",
            specs: {
                potencia_cv: 248, torque_nm: 535, zero_100: 7.6,
                motor_combustao: ["1.5 turbo flex + motor elétrico. Híbrido pleno: não carrega na tomada", "OFICIAL", "gwm-h6-2027"],
                consumo_cidade_kml: 15.8,
                adas: ["ADAS nível 2+, head-up display e comandos de voz", "OFICIAL", "gwm-h6-2027"]
            }
        }]
    },
    {
        slug: "gwm-h6-phev", brand: "gwm", name: "Haval H6 PHEV", bodyType: "SUV", segment: "SUV médio",
        powertrain: "PHEV", color: "#6d7a86", competitors: [],
        tagline: "SUV médio híbrido plug-in flex de 326 cv, feito no Brasil",
        versions: [{
            name: "Haval H6 PHEV19", modelYear: 2027, price: 250000, priceStatus: "OFICIAL", priceSource: "gwm-h6-phev-preco",
            source: "gwm-h6-numeros", specStatus: "OFICIAL",
            specs: {
                potencia_cv: 326, torque_nm: [540, "OFICIAL", "gwm-h6-phev-bateria"], zero_100: 7.4,
                bateria_kwh: [19, "OFICIAL", "gwm-h6-phev-bateria"], autonomia_inmetro: [77, "OFICIAL", "gwm-h6-2027"],
                motor_combustao: ["1.5 turbo flex + motor elétrico dianteiro. Híbrido plug-in", "OFICIAL", "gwm-h6-2027"],
                tracao: ["Dianteira", "OFICIAL", "gwm-h6-phev-bateria"]
            }
        }]
    },
    {
        slug: "toyota-corolla-cross-hybrid", brand: "toyota", name: "Corolla Cross Hybrid", bodyType: "SUV", segment: "SUV médio",
        powertrain: "HEV", color: "#a3a8ad", competitors: [],
        tagline: "SUV médio híbrido pleno flex, referência do segmento",
        versions: [{
            name: "Corolla Cross XRV Hybrid", modelYear: 2027, price: 213990, priceStatus: "OFICIAL", priceSource: "toyota-cc-hybrid",
            source: "toyota-cc-hybrid", specStatus: "OFICIAL",
            specs: {
                potencia_cv: 122,
                motor_combustao: "1.8 flex de ciclo Atkinson (101 cv no etanol) + dois motores elétricos. Híbrido pleno: não carrega na tomada",
                consumo_cidade_kml: 16.6, consumo_estrada_kml: 14,
                comprimento_mm: [4460, "OFICIAL", "toyota-cc-medidas"], entre_eixos_mm: [2640, "OFICIAL", "toyota-cc-medidas"], porta_malas_l: [440, "OFICIAL", "toyota-cc-medidas"]
            }
        }]
    },
    {
        slug: "toyota-yaris-cross-hybrid", brand: "toyota", name: "Yaris Cross Hybrid", bodyType: "SUV", segment: "SUV compacto",
        powertrain: "HEV", color: "#b0a99f", competitors: [],
        tagline: "SUV compacto híbrido pleno flex, o mais econômico da Toyota",
        versions: [{
            name: "Yaris Cross XRX Hybrid", modelYear: 2027, price: 189990, priceStatus: "OFICIAL", priceSource: "toyota-yc-precos",
            source: "toyota-yc-precos", specStatus: "OFICIAL",
            specs: {
                potencia_cv: 111,
                motor_combustao: "1.5 flex + motor elétrico. Híbrido pleno: não carrega na tomada",
                consumo_cidade_kml: [17.9, "OFICIAL", "toyota-yc-consumo"], consumo_estrada_kml: [15.3, "OFICIAL", "toyota-yc-consumo"],
                adas: ["Toyota Safety Sense, monitor de ponto cego e visão 360°", "OFICIAL", "toyota-yc-consumo"],
                garantia_anos: [10, "OFICIAL", "toyota-yc-consumo"]
            }
        }]
    }
];

// ---- Detalhes de acabamento por versão (dez/2026) ----
// Cores externas e internas, rodas e pneus, medidas, peso, bancos, som, ar e itens de série.
// Chave: "slug-do-modelo|Nome da versão" (Omoda 5 e Jaecoo 5 têm versões com o mesmo nome).
// O que nenhuma fonte trouxe ficou de fora de propósito (melhor sem o dado do que com um chute).
const CAMBIO_DIRETO = "Automático de uma marcha (transmissão direta, sem trocas)";
const CAMBIO_DHT = "Automático DHT (câmbio híbrido dedicado)";
const B10_COMUM = {
    largura_mm: [1885, "OFICIAL", "st-b10-bev"], lugares: [5, "OFICIAL", "st-b10-bev"],
    rodas_pol: [18, "OFICIAL", "st-b10-bev"],
    pneus: ["225/50 R18 na frente e 235/50 R18 atrás (medidas diferentes por eixo)", "OFICIAL", "st-b10-bev"],
    cambio: [CAMBIO_DIRETO, "OFICIAL", "st-b10-bev"],
    "extra:Largura com retrovisores": ["2,11 m", "OFICIAL", "st-b10-bev"]
};
const C10_COMUM = {
    largura_mm: [1900, "OFICIAL", "st-c10-bev"], altura_mm: [1680, "OFICIAL", "st-c10-bev"], altura_solo_mm: [180, "OFICIAL", "st-c10-bev"],
    lugares: [5, "OFICIAL", "st-c10-bev"], rodas_pol: [20, "OFICIAL", "st-c10-bev"],
    pneus: ["245/45 R20, rodas de liga escurecidas", "OFICIAL", "st-c10-bev"],
    cambio: [CAMBIO_DIRETO, "OFICIAL", "st-c10-bev"],
    cores: ["Verde Boreal, Preto Eclipse, Cinza Tundra, Branco Alvorada e Cinza Noturno", "OFICIAL", "st-c10-bev"],
    bancos: ["Com revestimento sintético certificado OEKO-TEX; dianteiros com ajuste elétrico, aquecimento e ventilação; banco do motorista com memória; encosto traseiro reclinável", "OFICIAL", "c10-itens"],
    som: ["De 840 W, com 12 alto-falantes e subwoofer", "OFICIAL", "c10-itens"],
    ar_condicionado: ["Digital de duas zonas, com saída para o banco traseiro e ionizador", "OFICIAL", "c10-itens"],
    "extra:Largura com retrovisores": ["2,128 m", "OFICIAL", "st-c10-bev"],
    "extra:Diâmetro de giro": ["11,2 m", "OFICIAL", "st-c10-bev"]
};
const E5_COMUM = {
    comprimento_mm: [4545, "OFICIAL", "e5-autoent"], largura_mm: [1830, "OFICIAL", "e5-autoent"], altura_mm: [1588, "OFICIAL", "e5-autoent"],
    altura_solo_mm: [171, "OFICIAL", "e5-autoent"], lugares: [5, "OFICIAL", "e5-autoent"],
    cambio: [CAMBIO_DIRETO, "OFICIAL", "e5-autoent"],
    cores: ["Branco Artic, Preto Andromeda, Cinza Centaurus e Azul Quasar", "OFICIAL", "e5-revistacarro"],
    ar_condicionado: ["Digital automático de duas zonas", "OFICIAL", "e5-autoent"],
    "extra:Porta-malas máximo": ["1.079 L", "OFICIAL", "e5-autoent"],
    "extra:Porta-malas dianteiro": ["32 L", "OFICIAL", "e5-autoent"],
    "extra:Estepe": ["Temporário, 125/80 R17", "OFICIAL", "e5-autoent"]
};
const OMODA5_COMUM = {
    largura_mm: [1824, "OFICIAL", "omoda5-webmotors"], altura_mm: [1588, "OFICIAL", "omoda5-webmotors"],
    lugares: [5, "OFICIAL", "omoda5-g360"], tanque_l: [51, "OFICIAL", "omoda5-g360"],
    rodas_pol: [18, "OFICIAL", "omoda5-webmotors"], pneus: ["215/55 R18", "OFICIAL", "omoda5-fichacompleta"],
    cambio: [CAMBIO_DHT, "OFICIAL", "omoda5-g360"],
    cores: ["Branco Artic, Prata Alya, Preto Andromeda e Cinza Centaurus", "OFICIAL", "omoda5-cores"],
    ar_condicionado: ["Automático de duas zonas, com ionizador e saída para o banco traseiro", "OFICIAL", "omoda5-webmotors"],
    "extra:Diâmetro de giro": ["10,9 m", "OFICIAL", "omoda5-fichacompleta"]
};
const OMODA7_COMUM = {
    largura_mm: [1875, "OFICIAL", "omoda7-ficha"], altura_mm: [1670, "OFICIAL", "omoda7-ficha"], altura_solo_mm: [157, "OFICIAL", "omoda7-ficha"],
    lugares: [5, "OFICIAL", "omoda7-ficha"], tanque_l: [60, "OFICIAL", "omoda7-ficha"],
    cambio: ["Automático DHT de 3ª geração (câmbio híbrido dedicado)", "OFICIAL", "oj-site-omoda7"],
    cores: ["Branco Artic, Prata Crest, Preto Andromeda e Cinza Theron (a marca fala em 5 cores, mas a quinta não aparece nas fontes; confirmar na loja)", "NAO_CONFIRMADO", "omoda7-teste"],
    "extra:Porta-malas máximo": ["1.368 L", "OFICIAL", "omoda7-tribuna"]
};
const JAECOO5_COMUM = {
    largura_mm: [1860, "OFICIAL", "jaecoo5-comprecar"], altura_mm: [1650, "OFICIAL", "jaecoo5-comprecar"],
    altura_solo_mm: [176, "OFICIAL", "jaecoo5-autoo"], lugares: [5, "OFICIAL", "jaecoo5-comprecar"], tanque_l: [51, "OFICIAL", "jaecoo5-webmotors"],
    rodas_pol: [18, "OFICIAL", "jaecoo5-comprecar"], cambio: [CAMBIO_DHT, "OFICIAL", "jaecoo5-webmotors"],
    airbags: [6, "OFICIAL", "jaecoo5-comprecar"],
    ar_condicionado: ["Digital automático de duas zonas, com filtragem do ar", "OFICIAL", "jaecoo5-comprecar"],
    "extra:Porta-malas máximo": ["1.214 L", "OFICIAL", "jaecoo5-comprecar"]
};
const JAECOO7_COMUM = {
    largura_mm: [1865, "OFICIAL", "jaecoo7-medidas"], altura_mm: [1670, "OFICIAL", "jaecoo7-medidas"],
    lugares: [5, "OFICIAL", "jaecoo7-medidas"], tanque_l: [60, "OFICIAL", "jaecoo7-medidas"],
    rodas_pol: [19, "OFICIAL", "jaecoo7-encontra"], cambio: [CAMBIO_DHT, "OFICIAL", "jaecoo7-vrum"],
    cores: ["6 opções de cor: Branco Artic, Prata Crest, Cinza Highland e Preto Andromeda, mais duas combinações bicolores com teto preto", "OFICIAL", "jaecoo7-vrum"],
    ar_condicionado: ["Digital automático de duas zonas, com saída para o banco traseiro", "OFICIAL", "jaecoo7-encontra"]
};

const DETALHES = {
    "leap-b10|B10 Elétrico": {
        ...B10_COMUM,
        altura_mm: [1670, "OFICIAL", "st-b10-bev"], altura_solo_mm: [185, "OFICIAL", "st-b10-bev"], peso_kg: [1780, "OFICIAL", "st-b10-bev"],
        cores: ["Preto Eclipse, Branco Lunar, Cinza Noturno, Cinza Tundra e Roxo Aurora", "OFICIAL", "st-b10-bev"],
        cores_internas: ["Preto", "OFICIAL", "st-b10-bev"],
        bancos: ["Em couro sintético, com ajustes manuais (sem regulagem elétrica)", "OFICIAL", "st-b10-bev"],
        som: ["De 6 alto-falantes", "NAO_CONFIRMADO"],
        ar_condicionado: ["Automático de uma zona, com saída para o banco traseiro", "OFICIAL", "st-b10-bev"],
        itens_serie: ["7 airbags, painel digital de 8\", central de 14,6\", teto panorâmico de 1,8 m² com cortina elétrica, câmera 360°, Android Auto e Apple CarPlay sem fio, porta-malas dianteiro de 21,5 L", "OFICIAL", "b10-itens"],
        "extra:Porta-malas dianteiro": ["21,5 L", "OFICIAL", "st-b10-bev"],
        "extra:Capacidade de carga": ["435 kg", "OFICIAL", "st-b10-bev"],
        "extra:Diâmetro de giro": ["10,5 m", "OFICIAL", "st-b10-bev"]
    },
    "leap-b10|B10 Ultra-Híbrido": {
        ...B10_COMUM,
        altura_mm: [1655, "OFICIAL", "st-b10-reev"], altura_solo_mm: [170, "OFICIAL", "st-b10-reev"], peso_kg: [1785, "OFICIAL", "st-b10-reev"],
        tanque_l: [50, "OFICIAL", "st-b10-reev"],
        cores: ["Branco Lunar, Prata Estelar, Cinza Tundra, Preto Eclipse e Azul Celeste (o Azul Celeste é exclusivo do Ultra-Híbrido)", "OFICIAL", "st-b10-reev"],
        cores_internas: ["Preto ou cinza-claro (o cinza-claro é exclusivo do Ultra-Híbrido)", "OFICIAL", "st-b10-reev"],
        bancos: ["Dianteiros com ajuste elétrico, memória e ventilação, e espuma de várias densidades", "OFICIAL", "st-b10-reev"],
        som: ["De 840 W, com 12 alto-falantes e subwoofer", "OFICIAL", "st-b10-reev"],
        ar_condicionado: ["Digital automático, com saídas para o banco traseiro", "OFICIAL", "st-b10-reev"],
        itens_serie: ["Tampa traseira elétrica, apoio de braço central traseiro, iluminação ambiente, duas USB atrás, câmera 360°, central de 14,6\" e teto panorâmico", "OFICIAL", "st-b10-reev"],
        "extra:Porta-malas máximo": ["1.419 L", "OFICIAL", "st-b10-reev"]
    },
    "leap-c10|C10 Elétrico": {
        ...C10_COMUM,
        peso_kg: [2007, "OFICIAL", "st-c10-bev"],
        cores_internas: ["Preto (uma fonte cita roxo-escuro; confirmar na loja)", "NAO_CONFIRMADO", "st-c10-bev"],
        itens_serie: ["Tampa traseira motorizada, chave digital no celular e cartão NFC, V2L, porta-malas dianteiro de 32 L, teto panorâmico de 2,1 m², central de 14,6\", 7 airbags e câmeras 360°", "OFICIAL", "c10-itens"],
        "extra:Porta-malas dianteiro": ["32 L", "OFICIAL", "st-c10-bev"],
        "extra:Capacidade de carga": ["453 kg", "OFICIAL", "st-c10-bev"]
    },
    "leap-c10|C10 Ultra-Híbrido": {
        ...C10_COMUM,
        peso_kg: [1976, "OFICIAL", "st-c10-reev"], tanque_l: [50, "OFICIAL", "st-c10-reev"],
        cores_internas: ["Preto ou caramelo", "OFICIAL", "st-c10-reev"],
        itens_serie: ["Tampa traseira motorizada, chave digital no celular e cartão NFC, V2L, teto panorâmico de 2,1 m², central de 14,6\", 7 airbags e câmeras 360°", "OFICIAL", "c10-itens"],
        "extra:Capacidade de carga": ["434 kg", "OFICIAL", "st-c10-reev"]
    },
    "leap-t03|T03 (Europa)": {
        largura_mm: [1652, "OFICIAL", "st-t03-eu"], altura_mm: [1577, "OFICIAL", "t03-uk"], peso_kg: [1175, "OFICIAL", "t03-uk"],
        lugares: [4, "OFICIAL", "t03-uk"], rodas_pol: [15, "OFICIAL", "st-t03-eu"],
        cambio: [CAMBIO_DIRETO, "OFICIAL", "st-t03-eu"],
        cores: ["Light White (branco), Starry Silver (prata) e Glacier Blue (azul)", "OFICIAL", "st-t03-eu"],
        ar_condicionado: ["Ar-condicionado", "OFICIAL", "t03-uk"],
        itens_serie: ["Versão única: painel digital de 8\", central de 10,1\", teto panorâmico com cortina elétrica, câmera de ré, sensores de estacionamento traseiros, piloto automático adaptativo e rodas de liga 15\"", "OFICIAL", "st-t03-eu"]
    },

    "omoda-e5|E5 Elite": {
        ...E5_COMUM,
        peso_kg: [1660, "OFICIAL", "e5-autoent"], rodas_pol: [17, "OFICIAL", "e5-autoent"], pneus: ["215/60 R17", "OFICIAL", "e5-autoent"],
        cores_internas: ["Escuro, com bancos de tecido", "NAO_CONFIRMADO", "e5-autoent"],
        bancos: ["De tecido, com ajustes manuais", "OFICIAL", "e5-autoent"],
        som: ["De 6 alto-falantes", "OFICIAL", "e5-autoent"],
        itens_serie: ["7 airbags, painel digital de 8\", central de 12,3\" com Android Auto e Apple CarPlay sem fio, câmera de ré, sensores de estacionamento, sensor de chuva, tampa traseira elétrica com sensor, iluminação ambiente, Auto Hold, faróis e lanternas em LED, V2L", "OFICIAL", "e5-autoent"],
        "extra:Capacidade de carga": ["425 kg", "OFICIAL", "e5-autoent"]
    },
    "omoda-e5|E5 Prestige": {
        ...E5_COMUM,
        peso_kg: [1742, "OFICIAL", "e5-autoent"], rodas_pol: [18, "OFICIAL", "e5-autoent"], pneus: ["215/55 R18", "OFICIAL", "e5-autoent"],
        cores_internas: ["Bicolor (bancos em material sintético de dois tons)", "OFICIAL", "e5-rede"],
        bancos: ["Em material sintético premium bicolor; dianteiros com ajuste elétrico, aquecimento e ventilação; motorista com ajuste lombar elétrico e massagem", "OFICIAL", "e5-autoent"],
        som: ["Sony premium de 8 alto-falantes", "OFICIAL", "e5-autoent"],
        itens_serie: ["Tudo da Elite, mais: ADAS com 18 funções, câmera 540°, teto solar elétrico, painel de 8,8\", central de 15,6\", retrovisor interno eletrocrômico e som Sony", "OFICIAL", "e5-autoent"],
        "extra:Capacidade de carga": ["518 kg", "OFICIAL", "e5-autoent"]
    },

    "omoda-5|5 SHS-H Luxury": {
        ...OMODA5_COMUM,
        som: ["Premium (a marca não informa quantos alto-falantes nesta versão)", "OFICIAL", "omoda5-webmotors"],
        itens_serie: ["Rodas 18\", 7 airbags, câmeras 360°, faróis LED com farol alto automático, sensores de estacionamento dianteiros e traseiros, monitor de pressão dos pneus, teto solar, chave presencial, partida remota, retrovisores com aquecimento e rebatimento elétrico, apoio de braço traseiro", "OFICIAL", "omoda5-webmotors"]
    },
    "omoda-5|5 SHS-H Prestige": {
        ...OMODA5_COMUM,
        bancos: ["Dianteiros com ajustes elétricos; motorista com aquecimento e ventilação", "OFICIAL", "omoda5-webmotors"],
        som: ["Sony", "OFICIAL", "omoda5-g360"],
        itens_serie: ["Tudo da Luxury, mais: alerta de ponto cego, assistente de faixa, frenagem automática de emergência, piloto automático adaptativo, alerta de tráfego cruzado traseiro, sensor de chuva, tampa do porta-malas motorizada, porta-luvas climatizado, carregador por indução e som Sony", "OFICIAL", "omoda5-webmotors"]
    },

    "omoda-7|7 SHS-P Luxury": {
        ...OMODA7_COMUM,
        peso_kg: [1855, "OFICIAL", "omoda7-ficha"], rodas_pol: [19, "OFICIAL", "oj-site-omoda7"], pneus: ["235/50 R19", "OFICIAL", "omoda7-ficha"],
        airbags: [7, "OFICIAL", "omoda7-ficha"],
        bancos: ["Couro sintético; dianteiros com ajuste elétrico e ventilação; motorista com memória", "OFICIAL", "omoda7-teste"],
        som: ["De 8 alto-falantes", "OFICIAL", "omoda7-ficha"],
        ar_condicionado: ["Digital de duas zonas", "OFICIAL", "omoda7-teste"],
        conectividade: ["Android Auto e Apple CarPlay sem fio, carregador por indução refrigerado, USB-C", "OFICIAL", "omoda7-ficha"],
        itens_serie: ["Central de 15,6\" 2.5K, teto solar Wide Panorama, ADAS 2.5 com 18 funções, câmera 540°, tampa traseira elétrica, faróis full LED, monitor de pressão dos pneus, retrovisores com aquecimento e memória, 7 airbags", "OFICIAL", "oj-site-omoda7"]
    },
    "omoda-7|7 SHS-P Prestige": {
        ...OMODA7_COMUM,
        rodas_pol: [20, "OFICIAL", "oj-site-omoda7"],
        bancos: ["Couro sintético; dianteiros elétricos com ventilação e aquecimento; motorista com memória e ajuste lombar; passageiro com massagem e função relax; bancos traseiros aquecidos e volante aquecido", "OFICIAL", "oj-site-omoda7"],
        som: ["Sony Concert Sound, com 12 alto-falantes e 390 W", "OFICIAL", "oj-site-omoda7"],
        ar_condicionado: ["Digital de duas zonas, com ionizador e filtro PM2,5", "OFICIAL", "omoda7-teste"],
        itens_serie: ["Tudo da Luxury, mais: rodas 20\", 8 airbags (com central dianteiro), central de 15,6\" com função sliding, head-up display, fragrâncias L'Essence, estacionamento semiautomático, V2L, iluminação ambiente personalizável e som Sony de 12 alto-falantes", "OFICIAL", "oj-site-omoda7"]
    },

    "jaecoo-5|5 SHS-H Comfort": {
        ...JAECOO5_COMUM,
        cores: ["Branco Arctic, Preto Andromeda, Cinza Centaurus e Azul Gaia (todas metálicas, de cor única)", "OFICIAL", "jaecoo5-comprecar"],
        bancos: ["De tecido resistente a manchas, com ajustes manuais", "OFICIAL", "jaecoo5-comprecar"],
        som: ["De 6 alto-falantes", "OFICIAL", "jaecoo5-comprecar"],
        itens_serie: ["Rodas 18\", 6 airbags, central de 9\", painel digital de 8\", Android Auto e Apple CarPlay sem fio, câmera de ré, Auto Hold, sensor de chuva e acendimento automático dos faróis, monitor de pressão dos pneus, Isofix, faróis com projetor e luzes diurnas em LED", "OFICIAL", "jaecoo5-comprecar"]
    },
    "jaecoo-5|5 SHS-H Prestige": {
        ...JAECOO5_COMUM,
        cores: ["Branco Arctic, Preto Andromeda, Cinza Centaurus e Azul Gaia (todas metálicas). O Branco Arctic vem com teto preto (bicolor), só nesta versão", "OFICIAL", "jaecoo5-comprecar"],
        bancos: ["Em material sintético premium com tratamento Top Coat (fácil de limpar, pet friendly); dianteiros com ajuste elétrico e ventilação", "OFICIAL", "jaecoo5-comprecar"],
        som: ["Sony premium de 8 alto-falantes", "OFICIAL", "jaecoo5-comprecar"],
        teto: ["Panorâmico Sky Screen de 1,45 m²", "OFICIAL", "jaecoo5-comprecar"],
        tela_central_pol: [13.2, "OFICIAL", "jaecoo5-comprecar"],
        itens_serie: ["Tudo da Comfort, mais: central de 13,2\", som Sony, carregador por indução de 50 W refrigerado, chave presencial, faróis full LED, rack de teto, teto Sky Screen, ADAS 2.5 com 17 funções, câmera 540°, sensores dianteiros e iluminação ambiente", "OFICIAL", "jaecoo5-comprecar"]
    },

    "jaecoo-7|7 Elite": {
        ...JAECOO7_COMUM,
        altura_solo_mm: [200, "OFICIAL", "jaecoo7-elite"], peso_kg: [1795, "OFICIAL", "jaecoo7-elite"],
        tela_central_pol: [13.2, "OFICIAL", "jaecoo7-encontra"],
        bancos: ["Couro sintético; dianteiros com ajuste elétrico", "OFICIAL", "jaecoo7-vrum"],
        som: ["De 6 alto-falantes", "OFICIAL", "jaecoo7-encontra"],
        itens_serie: ["Rodas 19\", 6 airbags, painel digital de 10,25\", central de 13,2\" com GPS, câmera de ré, carregador por indução, porta-malas elétrico, faróis full LED, Auto Hold", "OFICIAL", "jaecoo7-encontra"],
        "extra:Capacidade de carga": ["415 kg", "OFICIAL", "jaecoo7-elite"]
    },
    "jaecoo-7|7 SHS Luxury": {
        ...JAECOO7_COMUM,
        bancos: ["Couro sintético; dianteiros com ajuste elétrico e ventilação", "OFICIAL", "jaecoo7-encontra"],
        som: ["De 6 alto-falantes", "OFICIAL", "jaecoo7-encontra"],
        itens_serie: ["Tudo da Elite, mais: câmera 540° com função carro transparente, teto solar panorâmico elétrico, bancos ventilados, airbag de joelho do motorista, app com comandos remotos, atualização remota (OTA), nova iluminação ambiente e porta-malas com sensor de presença", "OFICIAL", "jaecoo7-encontra"]
    },
    "jaecoo-7|7 SHS Prestige": {
        ...JAECOO7_COMUM,
        bancos: ["Couro sintético; dianteiros com ajuste elétrico, ventilação e aquecimento; motorista com memória (junto com os retrovisores)", "OFICIAL", "jaecoo7-encontra"],
        som: ["Sony de 8 alto-falantes", "OFICIAL", "jaecoo7-encontra"],
        itens_serie: ["Tudo da Luxury, mais: head-up display, som Sony, bancos aquecidos, memória no banco do motorista, câmera dashcam, projeção de luz nas portas e ADAS 2.5 (ponto cego, centralização de faixa e tráfego cruzado)", "OFICIAL", "jaecoo7-encontra"]
    }
};
for (const m of models) for (const v of m.versions) {
    const extra = DETALHES[`${m.slug}|${v.name}`];
    if (extra) v.specs = { ...v.specs, ...extra };
}

const salesArguments = [
    // ---- Omoda | Jaecoo ----
    { model: null, store: "omoda-jaecoo", type: "DIFERENCIAL", title: "Garantia de 7 anos e 8 anos para a bateria", tags: ["garantia", "bateria", "pós-venda"], status: "OFICIAL", source: "e5-terra",
      body: "A Omoda & Jaecoo dá 7 anos de garantia para o veículo e 8 anos para a bateria de tração (consulte as condições do contrato). Use isso logo no início com quem tem receio de marca nova." },
    { model: null, store: "omoda-jaecoo", type: "DIFERENCIAL", title: "Super Hybrid System: três jeitos de eletrificar", tags: ["shs", "híbrido", "plug-in", "elétrico"], status: "OFICIAL", source: "oj-lanc-5-7",
      body: "A loja tem as três tecnologias: híbrido pleno SHS-H (Omoda 5 e Jaecoo 5, não precisam de tomada), híbrido plug-in SHS-P (Omoda 7 e Jaecoo 7, rodam 60 a 79 km só no elétrico) e 100% elétrico (Omoda E5). Descubra a rotina do cliente e indique a que encaixa, em vez de empurrar uma só." },
    { model: "omoda-5", type: "ARGUMENTO", title: "Airbag central entre os bancos da frente", tags: ["segurança", "airbags", "família"], status: "OFICIAL", source: "oj-lanc-5-7",
      body: "O Omoda 5 tem 7 airbags, incluindo um central entre motorista e passageiro, que evita que os dois batam um no outro numa colisão lateral. A marca diz que é o único da faixa de preço com esse item. A carroceria usa 78% de aço de alta resistência." },
    { model: "omoda-5", type: "ARGUMENTO", title: "Híbrido de 224 cv que não depende de tomada", tags: ["híbrido", "consumo", "desempenho"], status: "OFICIAL", source: "omoda5-consumo",
      body: "São 224 cv e 0 a 100 km/h em 7,9 s, mais forte que os híbridos da Toyota da mesma faixa, e 15,1 km/l na cidade (Inmetro). O cliente abastece como num carro comum: a bateria se recarrega nas frenagens e com o motor." },
    { model: "jaecoo-5", type: "ARGUMENTO", title: "SUV compacto híbrido mais potente do Brasil", tags: ["híbrido", "desempenho", "preço"], status: "OFICIAL", source: "jaecoo5-band",
      body: "Com 224 cv e 0 a 100 km/h em 7,9 s, a marca posiciona o Jaecoo 5 como o SUV compacto híbrido mais potente do país, a partir de R$ 155.990. Faz 15,5 km/l na cidade e tem porta-malas de 410 L. Compare com o Yaris Cross Hybrid (111 cv): mais força pelo mesmo tipo de tecnologia." },
    { model: "jaecoo-7", type: "ARGUMENTO", title: "339 cv e 79 km só no elétrico", tags: ["plug-in", "desempenho", "autonomia"], status: "OFICIAL", source: "jaecoo7-2027",
      body: "O Jaecoo 7 soma 339 cv e 52 kgfm. Com a bateria de 18,4 kWh roda 79 km no elétrico (Inmetro), o suficiente para a semana de muita gente carregando em casa, e chega a 1.200 km no total com o tanque de 60 L." },
    { model: "omoda-e5", type: "ARGUMENTO", title: "Elétrico com recarga rápida e preço de SUV a combustão", tags: ["elétrico", "recarga", "preço"], status: "OFICIAL", source: "e5-medidas",
      body: "O E5 2027 parte de R$ 160.990 com 210 cv e recarrega de 30% a 80% em cerca de 16 minutos em carregador rápido. A Prestige vai a 320 km (Inmetro) com bateria de 60,9 kWh." },
    { model: "omoda-7", type: "ARGUMENTO", title: "Mais de 1.400 km com um tanque", tags: ["plug-in", "autonomia", "viagem"], status: "OFICIAL", source: "omoda7-teste",
      body: "Em teste da imprensa entre São Paulo e Espírito Santo, o Omoda 7 rodou 1.422 km com um tanque. No dia a dia são até 60 km só no elétrico (Inmetro): carregando em casa, boa parte da rotina sai sem gasolina." },
    { model: null, store: "omoda-jaecoo", type: "OBJECAO", title: "\"Omoda? Jaecoo? Nunca ouvi falar. E o pós-venda?\"", tags: ["pós-venda", "confiança", "marca"], status: "OFICIAL", source: "oj-chegada",
      body: "As duas marcas são do grupo Chery International, vendidas juntas na mesma loja, e chegaram ao Brasil com rede própria. Mostre a garantia de 7 anos (8 para a bateria), apresente a oficina da loja e o plano de revisões. Não prometa prazos de peças que você não confirmou." },
    { model: null, store: "omoda-jaecoo", type: "OBJECAO", title: "\"Híbrido que não carrega na tomada economiza mesmo?\"", tags: ["híbrido", "consumo"], status: "OFICIAL", source: "jaecoo5-band",
      body: "Sim: pelo Inmetro, o Jaecoo 5 faz 15,5 km/l e o Omoda 5, 15,1 km/l na cidade, com 224 cv. Na calculadora do Cypher compare com o carro atual do cliente, usando a quilometragem dele. Se ele roda muito e tem garagem, apresente também o plug-in (Jaecoo 7 ou Omoda 7)." },
    { model: null, store: "omoda-jaecoo", type: "FAQ", title: "Qual a diferença entre SHS-H e SHS-P?", tags: ["shs", "híbrido", "plug-in"], status: "OFICIAL", source: "oj-lanc-5-7",
      body: "SHS-H é o híbrido pleno: bateria pequena (1,83 kWh) que se recarrega sozinha, sem tomada (Omoda 5 e Jaecoo 5). SHS-P é o híbrido plug-in: bateria maior que se carrega na tomada e roda dezenas de km só no elétrico (Omoda 7, até 60 km; Jaecoo 7, até 79 km). Nos dois, o motor a combustão também move as rodas." },
    { model: null, store: "omoda-jaecoo", type: "FAQ", title: "Quais lançamentos vêm por aí?", tags: ["linha", "lançamentos"], status: "NAO_CONFIRMADO", source: "oj-2027",
      body: "A marca confirmou sete lançamentos para 2027, entre modelos e versões novas. O Omoda 4 é o único revelado com nome; a imprensa também cita o Jaecoo 8 de sete lugares e um elétrico de entrada. Não prometa datas nem preços ao cliente." },

    { model: null, store: "leapmotor", type: "DIFERENCIAL", title: "Tração sempre elétrica, até no Ultra-Híbrido", tags: ["reev", "ultra-híbrido", "condução"], status: "OFICIAL", source: "st-lancamento",
      body: "Toda a linha Leapmotor no Brasil anda 100% do tempo com motor elétrico. No Ultra-Híbrido (REEV) o motor 1.5 a gasolina só gera energia para a bateria e nunca move as rodas. Por isso o carro tem o silêncio e a resposta de um elétrico, mesmo com o gerador ligado." },
    { model: null, store: "leapmotor", type: "DIFERENCIAL", title: "Garantia de 6 anos e 8 anos para a parte elétrica", tags: ["garantia", "bateria", "pós-venda"], status: "OFICIAL", source: "st-garantia",
      body: "A linha 2027 tem garantia de 6 anos ou 150 mil km (o que vier primeiro). Bateria de tração, motor elétrico e inversor têm 8 anos. Vale também para carros 2026/2027 já entregues." },
    { model: null, store: "leapmotor", type: "DIFERENCIAL", title: "Atualizações pela internet (OTA)", tags: ["tecnologia", "software"], status: "OFICIAL", source: "c10-itens",
      body: "O carro recebe melhorias de software pela internet, como um celular. Novas funções e correções chegam sem precisar ir à concessionária." },
    { model: null, store: "leapmotor", type: "DIFERENCIAL", title: "Pós-venda com a estrutura da Stellantis", tags: ["pós-venda", "confiança", "peças"], status: "OFICIAL", source: "st-lancamento",
      body: "A Leapmotor é parceira da Stellantis (Fiat, Jeep, Peugeot, Citroën, Ram) e usa a estrutura de pós-venda do grupo, com revisões a preço fixo. Mostre ao cliente a oficina da loja e o plano de revisões; confirme prazos de peças da sua região antes de prometer." },
    { model: null, store: "leapmotor", type: "ARGUMENTO", title: "Segurança 5 estrelas Euro NCAP", tags: ["segurança", "família", "airbags"], status: "OFICIAL", source: "ncap-c10",
      body: "O C10 tirou 5 estrelas no Euro NCAP em 2024 (89% em proteção de adultos e 85% de crianças) e o B10 também tem 5 estrelas Euro NCAP. Os dois vêm com 7 airbags, incluindo um central entre os bancos da frente." },
    { model: "leap-c10", type: "ARGUMENTO", title: "Espaço de carro maior pelo preço de SUV médio", tags: ["espaço", "família"], status: "OFICIAL", source: "st-c10-bev",
      body: "Com 2,825 m de entre-eixos e 4,74 m de comprimento, o C10 oferece espaço traseiro de categoria acima. Na versão Elétrica são 465 L de porta-malas e mais 32 L sob o capô. Sente o cliente no banco de trás: é o argumento que mais convence famílias." },
    { model: "leap-c10", type: "ARGUMENTO", title: "C10 Ultra-Híbrido: elétrico no dia a dia, sem ansiedade na estrada", tags: ["reev", "autonomia", "viagem"], status: "OFICIAL", source: "st-c10-reev",
      body: "São 111 km só no elétrico (Inmetro), suficiente para a semana de muita gente, e até 950 km (WLTP) com o gerador. Na cidade o cliente roda no elétrico; na viagem não depende de eletroposto." },
    { model: "leap-b10", type: "ARGUMENTO", title: "B10 Ultra-Híbrido: elétrico na semana, sem depender de tomada na viagem", tags: ["preço", "reev", "entrada"], status: "OFICIAL", source: "leap-site-ofertas",
      body: "Por R$ 189.990 (preço do site oficial em dezembro), o B10 Ultra-Híbrido tem a mesma potência de 218 cv do B10 Elétrico, até 900 km de autonomia (WLTP), 7 airbags e teto panorâmico." },
    { model: "leap-b10", type: "ARGUMENTO", title: "B10 Elétrico: recarga rápida de 16 minutos", tags: ["recarga", "elétrico"], status: "OFICIAL", source: "st-b10-bev",
      body: "Em carregador rápido de 140 kW o B10 Elétrico vai de 30% a 80% em cerca de 16 minutos, o tempo de um café. Em casa, com carregador de 11 kW, faz de 30% a 80% em 3,9 horas." },
    { model: null, store: "leapmotor", type: "OBJECAO", title: "\"É uma marca nova, e o pós-venda?\"", tags: ["pós-venda", "confiança", "revenda"], status: "OFICIAL", source: "st-garantia",
      body: "Reconheça a dúvida, que é legítima. Mostre a garantia de 6 anos (8 anos para bateria, motor elétrico e inversor), a parceria com a Stellantis e o plano de revisões a preço fixo. Ofereça o contato da oficina da concessionária. Não prometa prazos de peças que você não confirmou." },
    { model: null, store: "leapmotor", type: "OBJECAO", title: "\"A bateria vai durar quanto? E se der problema?\"", tags: ["bateria", "garantia"], status: "OFICIAL", source: "st-garantia",
      body: "As baterias da Leapmotor são LFP (fosfato de ferro-lítio), química conhecida pela durabilidade em ciclos de carga, e têm garantia de 8 anos junto com motor elétrico e inversor. Explique que a perda de capacidade é gradual, não um defeito de uma hora para outra." },
    { model: null, store: "leapmotor", type: "OBJECAO", title: "\"Onde eu vou carregar?\"", tags: ["recarga", "infraestrutura"],
      body: "Pergunte onde o cliente mora e se tem garagem. Na maior parte dos casos a recarga é feita em casa, durante a noite. Para viagens, mostre os eletropostos na rota dele. Se ele não tiver onde carregar, apresente o C10 ou o B10 Ultra-Híbrido: dá para abastecer com gasolina." },
    { model: null, type: "OBJECAO", title: "\"Carro elétrico desvaloriza muito\"", tags: ["revenda", "desvalorização"],
      body: "Evite prometer valor de revenda. Mostre o custo total de uso (energia, revisões e impostos) na calculadora: a economia mensal compensa parte da depreciação. Se houver programa de recompra ou supervalorização do usado vigente, apresente." },
    { model: null, store: "leapmotor", type: "FAQ", title: "Qual a diferença entre o Ultra-Híbrido e um híbrido plug-in?", tags: ["reev", "phev", "concorrência"], status: "OFICIAL", source: "st-lancamento",
      body: "No Ultra-Híbrido (REEV) da Leapmotor o motor a gasolina só gera energia e as rodas são sempre movidas pelo motor elétrico. Em um híbrido plug-in como o BYD Song Plus ou o Song Pro, o motor a combustão também move as rodas. Na prática, o REEV dirige sempre como um elétrico." },
    { model: null, type: "FAQ", title: "Pode lavar e andar na chuva?", tags: ["uso", "segurança", "lavar", "lava-jato", "chuva"], status: "OFICIAL", source: "faq-lavar",
      body: "Sim. O sistema elétrico é selado e as fábricas testam o carro sob chuva forte, então dá para lavar do mesmo jeito que qualquer carro, inclusive em lava-jato." },
    { model: null, type: "FAQ", title: "Pode passar em alagamento?", tags: ["alagamento", "enchente", "água", "poça", "segurança"], status: "OFICIAL", source: "faq-alagamento",
      body: "Só em trecho raso e bem devagar, como com qualquer carro: as montadoras recomendam não deixar a água passar da altura do assoalho. O sistema de alta tensão é selado, mas na dúvida o melhor é não atravessar. Depois da água, toque o freio algumas vezes para secar os discos." },
    { model: null, type: "FAQ", title: "Preciso esperar a bateria acabar para carregar?", tags: ["recarga", "bateria", "uso", "esperar acabar"], status: "OFICIAL", source: "faq-efeito-memoria",
      body: "Não. Bateria de lítio não tem efeito memória: dá para carregar sempre que quiser, mesmo com bastante carga ainda. O ideal é criar o hábito de carregar em casa, como o celular. Para o dia a dia, siga o limite de carga que o manual recomenda." },
    { model: null, type: "FAQ", title: "Carregar todo dia estraga a bateria?", tags: ["recarga", "bateria", "durabilidade", "vida útil"], status: "OFICIAL", source: "faq-carregar-todo-dia",
      body: "Não. Carregar todo dia é o uso normal de um elétrico, e o próprio carro controla a carga para proteger a bateria. A perda de capacidade é gradual, ao longo dos anos, e não um defeito de uma hora para outra." },
    { model: null, type: "FAQ", title: "A autonomia cai com o ar-condicionado e na estrada?", tags: ["autonomia", "ar-condicionado", "estrada", "consumo", "velocidade"], status: "OFICIAL", source: "faq-autonomia-uso",
      body: "Cai um pouco. Ar-condicionado, velocidade alta e muito peso aumentam o consumo, como em qualquer carro. Na cidade, com trânsito, o elétrico costuma render mais do que na estrada, porque recupera energia nas frenagens. Mostre ao cliente a autonomia do Inmetro, que é a medição mais próxima do uso real." },
    { model: null, type: "FAQ", title: "Quanto custa carregar em casa?", tags: ["recarga", "economia"],
      body: "Multiplique o tamanho da bateria (kWh) pela tarifa de energia (R$/kWh). A calculadora do Cypher faz a conta por mês com base na quilometragem do cliente." },
    { model: null, store: "leapmotor", type: "FAQ", title: "O T03 ainda vai chegar?", tags: ["t03", "linha", "lançamentos"], status: "OFICIAL", source: "t03-brasil",
      body: "Não. A Stellantis desistiu de vender o T03 no Brasil: ele aparece no Cypher só como referência, com a ficha europeia. A linha atual é B10 e C10, cada um nas versões Elétrico e Ultra-Híbrido. O hatch B03 foi confirmado para 2027 e o B05 só foi exibido no Festival Interlagos, sem lançamento confirmado." }
];

const market = [
    { brand: "omoda", model: "omoda-e5", kind: "LANCAMENTO", title: "Novo Omoda E5 2027 a partir de R$ 149.990 no lote de lançamento",
      detail: "Elite (50,6 kWh, 278 km) e Prestige (60,9 kWh, 320 km), 210 cv. Encerrado o lote, R$ 159.990 e R$ 184.990. R$ 60 mil abaixo do E5 anterior.", date: "2026-11-05", status: "OFICIAL", source: "e5-primo" },
    { brand: "jaecoo", model: "jaecoo-5", kind: "LANCAMENTO", title: "Jaecoo 5 chega por R$ 154.990 em lote de 3.600 unidades",
      detail: "Híbrido pleno de 224 cv, Comfort e Prestige. Depois do lote, R$ 159.990 e R$ 184.990.", date: "2026-10-01", status: "OFICIAL", source: "jaecoo5-band" },
    { brand: "omoda", model: null, kind: "PRECO", title: "Tabela do site oficial Omoda & Jaecoo em dezembro",
      detail: "E5 R$ 160.990 / 185.990, Omoda 5 R$ 167.990 / 186.990, Omoda 7 R$ 254.990 / 279.990, Jaecoo 5 R$ 155.990 / 180.990 e Jaecoo 7 R$ 190.990 / 235.990 / 257.990.", date: "2026-12-04", status: "OFICIAL", source: "oj-site-jaecoo7" },
    { brand: "jaecoo", model: "jaecoo-7", kind: "VERSAO", title: "Jaecoo 7 2027 ganha versão Elite e mais equipamentos",
      detail: "Três versões: Elite (R$ 189.990), SHS Luxury (R$ 234.990) e SHS Prestige (R$ 256.990). Sem mudanças mecânicas.", date: "2026-07-01", status: "OFICIAL", source: "jaecoo7-2027" },
    { brand: "omoda", model: null, kind: "LANCAMENTO", title: "Omoda & Jaecoo promete sete lançamentos em 2027",
      detail: "Omoda 4 confirmado; a imprensa cita Jaecoo 8 de sete lugares, elétrico de entrada e híbridos flex com produção nacional.", date: "2026-09-30", status: "NAO_CONFIRMADO", source: "oj-2027" },
    { brand: "gwm", model: "gwm-h6-phev", kind: "LANCAMENTO", title: "GWM Haval H6 2027 vira flex e passa a ser feito no Brasil",
      detail: "HEV ONE por R$ 199.990 (248 cv) e PHEV19 por R$ 250.000 (326 cv, 77 km no elétrico). Rival direto do Jaecoo 7 e do Omoda 7.", date: "2026-06-09", status: "OFICIAL", source: "gwm-h6-2027" },
    { brand: "toyota", model: "toyota-corolla-cross-hybrid", kind: "VERSAO", title: "Corolla Cross ganha versão híbrida XRV de R$ 213.990",
      detail: "Mesmo conjunto 1.8 híbrido flex de 122 cv, com menos equipamentos que a XRX Hybrid. Rival do Omoda 5.", date: "2026-10-15", status: "OFICIAL", source: "toyota-cc-hybrid" },

    { brand: "leapmotor", model: "leap-b10", kind: "PRECO", title: "B10 Ultra-Híbrido aparece por R$ 189.990 no site oficial",
      detail: "Valor promocional à vista em dezembro (no lançamento eram R$ 179.990). Financiado: entrada de cerca de 60% e 24x a 0,99% ao mês. O C10 Ultra-Híbrido segue a partir de R$ 219.990, com 36x a 0%.", date: "2026-12-04", status: "OFICIAL", source: "leap-site-ofertas" },
    { brand: "leapmotor", model: null, kind: "CAMPANHA", title: "Black Friday Leapmotor: wallbox, seguro ou IPVA grátis",
      detail: "Na compra de um B10 ou C10 0 km o cliente escolhe um brinde: wallbox, seguro ou IPVA 2026 com emplacamento. C10 Ultra-Híbrido com 60% de entrada e saldo em 36x a 0%; C10 Elétrico e B10 Ultra-Híbrido com 60% de entrada e 24x a 0,99% ao mês. Os preços não mudaram.",
      date: "2026-11-12", status: "OFICIAL", source: "leap-bf" },
    { brand: "leapmotor", model: "leap-b10", kind: "LANCAMENTO", title: "B10 Ultra-Híbrido chega às lojas por R$ 179.990",
      detail: "Versão única REEV, a mais barata da marca. 218 cv, bateria de 18,8 kWh e até 900 km (WLTP).", date: "2026-10-15", status: "OFICIAL", source: "st-b10-reev-press" },
    { brand: "leapmotor", model: null, kind: "VERSAO", title: "Garantia da linha 2027 sobe para 6 anos",
      detail: "6 anos ou 150 mil km para B10 e C10 2026/2027 em diante, inclusive carros já entregues. Bateria, motor elétrico e inversor seguem com 8 anos.", date: "2026-09-22", status: "OFICIAL", source: "st-garantia" },
    { brand: "byd", model: "byd-song-pro", kind: "LANCAMENTO", title: "BYD Song Pro vira flex e passa a ser feito no Brasil",
      detail: "GL por R$ 176.990 e GS por R$ 199.990. 219 cv na GS, 72 km no elétrico (Inmetro). Concorre direto com o B10 Ultra-Híbrido.", date: "2026-08-04", status: "OFICIAL", source: "byd-songpro-preco" },
    { brand: "geely", model: null, kind: "LANCAMENTO", title: "Geely EX5 EM-i, híbrido plug-in, chega ao Brasil",
      detail: "Versões Pro, Max e Ultra, de R$ 199,9 mil a R$ 244,9 mil, com até 112 km no elétrico (Inmetro). Mais um rival dos Ultra-Híbridos.", date: "2026-04-16", status: "OFICIAL", source: "geely-emi" },
    { brand: "byd", model: "byd-song-plus", kind: "VERSAO", title: "BYD Song Plus 2027 ganha bateria maior e motor turbo",
      detail: "Bateria de 26,6 kWh e 99 km no elétrico (Inmetro), mantendo R$ 249.990.", date: "2026-03-04", status: "OFICIAL", source: "byd-songplus-preco" }
];

const documents = [
    { model: "omoda-5", title: "Lançamento oficial Omoda 5 SHS-H e Omoda 7 SHS-P", kind: "FICHA", source: "oj-lanc-5-7",
      url: "https://omodajaecoo.com.br/noticias/omoda-jaecoo-brasil-lanca-modelos-omoda-5-shs-h-e-omoda-7-shs-p-no-mercado-brasileiro",
      content: "Omoda 5 SHS-H: 1.5 TGDI de 5ª geração + elétrico de 150 kW e 310 Nm, 165 kW (224 cv) combinados, 0 a 100 km/h em 7,9 s, máxima de 175 km/h, mais de 1.000 km com um tanque, 14 ADAS, airbag central dianteiro, telas curvas de 12,3\". Luxury a partir de R$ 159.990 e Prestige R$ 184.990. Omoda 7 SHS-P: 205 kW (279 cv), 0 a 100 km/h em 8,4 s, até 60 km no elétrico (Inmetro) e 1.200 km no total, central de 15,6\", HUD colorido, 8 airbags na Prestige. Luxury R$ 254.990 e Prestige R$ 279.990." },
    { model: "jaecoo-7", title: "Jaecoo 7 2027: versões e equipamentos", kind: "FICHA", source: "jaecoo7-2027",
      url: "https://carro.blog.br/carros/jaecoo/jaecoo-7-2027-versoes-precos-ficha-tecnica-e-equipamentos-do-suv-hibrido-plug-in.html",
      content: "Jaecoo 7 SHS-P: 1.5 turbo de 135 cv + elétrico de 204 cv, 339 cv e 52 kgfm combinados, bateria de 18,3 kWh, 79 km no elétrico (Inmetro), 1.200 km no total, tanque de 60 L. Elite R$ 189.990, SHS Luxury R$ 234.990, SHS Prestige R$ 256.990." },

    { model: "leap-c10", title: "Ficha técnica oficial C10 Elétrico", kind: "FICHA", source: "st-c10-bev",
      url: "https://www.media.stellantis.com/br-pt/download-model-document/522",
      content: "C10 Elétrico (BEV): motor traseiro de 218 cv e 320 Nm, bateria LFP de 69,9 kWh, 338 km de autonomia (Inmetro). Recarga AC 11 kW (30-80% em 3,9 h) e DC 84 kW (30-80% em 30 min). 0 a 100 km/h em 8,3 s, máxima de 170 km/h. 4.739 mm de comprimento, 2.825 mm de entre-eixos, porta-malas de 465 L + 32 L dianteiro. Rodas aro 20." },
    { model: "leap-c10", title: "Ficha técnica oficial C10 Ultra-Híbrido", kind: "FICHA", source: "st-c10-reev",
      url: "https://www.media.stellantis.com/br-pt/download-model-document/521",
      content: "C10 Ultra-Híbrido (REEV): motor elétrico traseiro de 215 cv e 320 Nm; motor 1.5 a gasolina só como gerador, tanque de 50 L. Bateria LFP de 28,4 kWh: 111 km no elétrico (Inmetro) e 950 km no total (WLTP). Recarga AC 6,6 kW (30-80% em 3 h) e DC 65 kW (30-80% em 18 min). 0 a 100 km/h em 8,2 s. Porta-malas de 435 L." },
    { model: "leap-b10", title: "Ficha técnica oficial B10 Elétrico", kind: "FICHA", source: "st-b10-bev",
      url: "https://www.media.stellantis.com/br-pt/download-model-document/520",
      content: "B10 Elétrico (BEV): motor traseiro de 218 cv e 240 Nm, bateria LFP de 56,2 kWh, 288 km de autonomia (Inmetro). Recarga AC 11 kW (30-80% em 3,9 h) e DC 140 kW (30-80% em 16 min). 0 a 100 km/h em 7,6 s. 4.515 mm de comprimento, 2.735 mm de entre-eixos, porta-malas de 405 L + 21,5 L dianteiro. Rodas aro 18." },
    { model: "leap-b10", title: "Ficha técnica oficial B10 Ultra-Híbrido", kind: "FICHA", source: "st-b10-reev",
      url: "https://www.media.stellantis.com/br-pt/download-model-document/572",
      content: "B10 Ultra-Híbrido (REEV): motor elétrico de 218 cv e 240 Nm; motor 1.5 a gasolina só como gerador, tanque de 50 L. Bateria LFP de 18,8 kWh: 68 km no elétrico (Inmetro) e 900 km no total (WLTP). Consumo Inmetro de 13,5 km/l na cidade e 12,3 km/l na estrada. Recarga AC 6,6 kW (0-100% em 3,5 h) e DC 46 kW (30-80% em 18 min). 0 a 100 km/h em 7,8 s. Porta-malas de 350 L (1.419 L com bancos rebatidos)." },
    { model: null, title: "Treinamento: vender carro elétrico para quem nunca teve um", kind: "TREINAMENTO", url: null, source: "treinamento",
      content: "Comece pelo uso diário do cliente. Calcule quilometragem mensal. Mostre custo por km. Faça test-drive com regeneração forte para mostrar a condução com um pedal." }
];

module.exports = { sources, brands, models, salesArguments, market, documents };

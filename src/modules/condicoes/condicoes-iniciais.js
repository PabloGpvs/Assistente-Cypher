// Condições especiais que já vêm cadastradas na loja Leapmotor, tiradas da imprensa.
// Entram uma vez só: no banco, junto com a migration que cria a tabela (preparar-banco.js);
// no modo demonstração, quando a memória é criada. Depois disso, quem mantém é o gerente.
// Ficam como "não confirmadas" até o gerente conferir com a montadora.

const MIGRATION = "20261207030000_qual_combina_condicoes";

const FONTE_TAXI = "AutoPapo, 18/09/2026: https://autopapo.com.br/curta/leapmotor-corta-precos-de-c10-e-b10-para-taxistas-e-motoristas-de-aplicativo/";
const AVISO = "Valor divulgado na imprensa. Confirme com a montadora antes de passar ao cliente.";

const CONDICOES_INICIAIS = [
    {
        store: "leapmotor", audience: "PCD", modelSlug: "leap-b10", versionName: "B10 Elétrico", price: 161390,
        notes: AVISO,
        source: "Portal de Prefeitura, 06/05/2026: https://portaldeprefeitura.com.br/automoveis/leapmotor-b10-estreia-no-brasil-como-o-primeiro-suv-eletrico-focado-em/620805/"
    },
    {
        store: "leapmotor", audience: "TAXI_APP", modelSlug: "leap-b10", versionName: "B10 Elétrico", price: 144690,
        financing: "Até 84 meses pelo Banco Stellantis", notes: `Programa Move Brasil Táxi e Aplicativos. ${AVISO}`, source: FONTE_TAXI
    },
    {
        store: "leapmotor", audience: "TAXI_APP", modelSlug: "leap-c10", versionName: "C10 Ultra-Híbrido", price: 168090,
        financing: "Até 84 meses pelo Banco Stellantis", notes: `Programa Move Brasil Táxi e Aplicativos. ${AVISO}`, source: FONTE_TAXI
    }
];

// Insere pelo cliente libSQL (o mesmo do preparar-banco), antes de o Prisma carregar
async function inserirNoBanco(client) {
    for (const c of CONDICOES_INICIAIS) {
        await client.execute({
            sql: `INSERT INTO "SpecialCondition" ("store", "audience", "modelSlug", "versionName", "price", "financing", "notes", "source", "confirmed")
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
            args: [c.store, c.audience, c.modelSlug, c.versionName, c.price, c.financing || null, c.notes || null, c.source || null]
        });
    }
}

module.exports = { MIGRATION, CONDICOES_INICIAIS, inserirNoBanco };

-- A etapa "Proposta" saiu do funil: negociações nessa etapa passam para "Negociação"
UPDATE "Opportunity" SET "stage" = 'NEGOCIACAO' WHERE "stage" = 'PROPOSTA';

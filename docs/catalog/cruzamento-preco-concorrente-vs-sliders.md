# Pesquisa histórica de preços de concorrentes

Em 26/05/2026, comparamos a [amostra de concorrentes](base-concorrentes-sapatas.csv) com dados de fatiamento do Orca. O objetivo era identificar peças que exigiam uma nova medição e casos em que a produção sob medida competia com peças injetadas em escala.

Os valores abaixo representam a pesquisa daquela data. Para calcular preços, consulte a [regra vigente](pricing.md).

## Amostras de calibracao

| Concorrente | Nossa familia | Preco concorrente | Input Orca | Leitura |
| --- | --- | ---: | --- | --- |
| ESSENTRA SQR111205A - ponteira quadrada 50x50 | sapata tubo quadrado | R$ 4,68 | `materialGrams` + `printMinutes` da amostra compativel | Validar novo fatiamento se o peso parecer baixo. |
| ESSENTRA BFSA010A - sapata com haste | sapata lisa redonda | R$ 2,23 | `materialGrams` + `printMinutes` da amostra compativel | Existe espaco para margem alta em peca pequena. |
| ESSENTRA SIG 1353C - ponteira/sapata quadrada 2" | sapata lisa quadrada | R$ 3,87 | `materialGrams` + `printMinutes` da amostra compativel | Usar como ancora parcial, sem copiar preco de injetado. |
| ESSENTRA RDR111057A - ponteira quadrada 18x18 | sapata tubo quadrado | R$ 0,37 | `materialGrams` + `printMinutes` da amostra compativel | Commodity injetado pode inviabilizar competicao direta. |

# Peças para aprovação da Baseforma

Abra [o caderno de aprovação](aprovacao.html) no navegador. Escolha a peça para assistir ao vídeo, abrir a definição no Grasshopper e consultar os preços das medidas exibidas. A [ordem de prioridade](prioridades.tsv) leva em conta o uso que a peça acrescenta ao catálogo, o valor de fazer sob medida, a evidência de mercado e a prova física necessária.

## O que a pesquisa permite decidir

O levantamento de dezembro de 2026 é suficiente para escolher protótipos. A pesquisa brasileira registrou dificuldade de encontrar capas externas de 60 × 40, 64 × 42 e 65 × 35 mm. Por isso essas três combinações têm fatias próprias no caderno, além dos extremos de cada controle. Na reposição de cadeiras, o relatório encontrou anúncios de capas genéricas com feltro com mais de mil vendas. Esse volume pertence aos anúncios pesquisados e inclui variantes. A aceitação do preço da peça sob medida continua em aberto. [Relatório técnico](https://claude.ai/artifact/RSqnBCbcWcguLuQizp4JLj) · [Atlas de mercado](https://claude.ai/artifact/HmMQ7U9R43wdY8gK4wBeJi)

O complemento de design mostrou como tornar a função visível na peça e como alguns fornecedores vendem reposição pela cadeira. Os multiplicadores de preço misturam marcas, materiais, países e quantidades. A pesquisa também teve pouca cobertura de estúdios brasileiros que vendem TPU impresso. Para a linha de casa, vale testar a forma, o uso e a disposição a pagar com a primeira amostra. [Atlas de design](https://claude.ai/artifact/V43y7LT21zthFUcD7p4VJj)

### Conferências complementares em 10 de dezembro de 2026

| Uso | O que a oferta confirma | Decisão para a Baseforma |
| --- | --- | --- |
| Organização de cabos | A INPRO anunciava o kit com três por R$ 14,99. [INPRO](https://inprostore.com.br/produtos/organizador-de-cabos) | Avaliar o protótipo com os cabos do cliente. A medida do canal e a facilidade de retirar o cabo precisam justificar o preço por unidade. |
| Batente de porta | A Normatel anunciava a cunha a R$ 18,99. A Umbra anunciava o Buddy a US$ 10. [Normatel](https://www.normatel.com.br/produto/trava-porta-borracha-branco-93780) · [Umbra](https://www.umbra.com/products/buddy-doorstop) | Comparar a altura útil para a fresta e o atrito em piso liso. O preço estrangeiro serve de referência para posicionamento de design. |
| Jardim | A Potrisers vende apoios em conjuntos para elevar vasos. [Potrisers](https://www.potrisers.com/purchase-online) | Testar a drenagem e a estabilidade de três apoios num vaso real. O interesse no Brasil ainda precisa de confirmação. |
| Oficina | A Yost anunciava um conjunto de mordentes MR-360 de 6 polegadas a US$ 28,99. O produto usa alumínio e borracha. [Yost](https://yostvises.com/products/yost-model-mr-360-6-inch-magnetic-aluminum-jaw-cap-with-rubber-surface) | Avaliar a capa de TPU em par, medindo a interferência no mordente real. O preço da Yost corresponde a outro conjunto e material. |

### Oportunidades que aguardam outra evidência

| Oportunidade da pesquisa | Prioridade | O que falta |
| --- | --- | --- |
| Biblioteca de reposição por marca e modelo, pés de tripé, pedestal e instrumento | Alta assim que houver exemplar | Medir uma peça original e conferir o encaixe no equipamento identificado. A biblioteca poderá reaproveitar as definições aprovadas. |
| Refil de encaixe intercambiável, feltro no trenó e formato articulado | Segunda etapa | A base desta rodada aceita disco de feltro adesivo. Um refil mecânico pede projeto da trava e teste de troca. A dobradiça do articulado pede ensaio de fadiga. |
| Batente de fim de curso de porta de correr | Sob consulta | Medir trilho, fixação e curso e conferir o esforço no móvel. O batente de pressão desta rodada atende chapa. |
| Apoio para tampo de vidro ou pedra, revestimento de pedestais e calços genéricos | Sob consulta | Ensaiar mancha, deformação e carga por apoio. Parte da demanda já cabe nas bases lisas da loja. |
| Manoplas e punhos, rodas, revestimentos e pés antivibração | Sob consulta | Verificar suor, desgaste, rigidez e vibração conforme o uso. Para o pé de equipamento desta rodada, aprovar primeiro a montagem da porca. |
| Pés de sofá em tamanhos comuns, mantas, pisos, perfis e mangueiras longos | Baixa | O processo atual perde a vantagem do baixo volume quando a peça é vendida por área, metro ou em medida injetada comum. |
| Sapatas de escada, ponteiras de bengala e andador, peças de proteção infantil | Fora desta rodada | Dependem de qualificação mecânica específica para sustentar uma alegação de segurança. O protetor de quina do caderno é um acessório para o acabamento do tampo. |
| Vedação sob pressão, ventosa, contato alimentar e máscaras de pintura a pó | Fora desta rodada | Estanqueidade, conformidade superficial, higiene e temperatura exigem material e processo qualificados para a aplicação. |

Cor, textura, gravação e kits de reposição são opções comerciais que atravessam as famílias. O primeiro conjunto de amostras testa medidas e encaixes. Na pesquisa, cor e forma ajudam especialmente quando uma foto em uso mostra onde a peça entra.

## Como interpretar os números

Cada linha de [precos.csv](precos.csv) corresponde a um STL resolvido pelo Grasshopper e fatiado individualmente no Orca. A linha guarda as medidas, a massa, o tempo, o perfil e a assinatura SHA-256 da malha. A faixa exibida em cada vídeo inclui mínimo, padrão, dois ajustes isolados e máximo. O CSV inclui também os outros extremos de cada controle. Os nomes “mínima” e “máxima” se referem à posição dos controles.

O custo usa a [fórmula da loja](../../lib/pricing-cost.js) para TPU, perdas, energia, desgaste e manutenção. A sugestão usa a [função de preço do configurador](../../lib/configurator-data.js) sobre o custo medido, arredondado aos centavos. Propomos 3× para o trenó por analogia com o trenó quadrado e 4× para as demais peças por analogia com as bases. O preço sobe ao próximo múltiplo de R$ 0,25 e respeita o mínimo da loja de R$ 0,30. Esses multiplicadores são premissas comerciais para aprovação.

A simulação considera uma unidade do corpo impresso na mesa, com o perfil da P2S, bico de 0,4 mm, camada de 0,2 mm, duas paredes, três camadas de topo e fundo e 8% de preenchimento. Porcas, feltro, fita, montagem e frete ficam fora dessa conta. O caderno também apresenta os totais sugeridos para três apoios de vaso e duas capas de mordente. Um lote com várias peças na mesa pede outro fatiamento para conhecer seu tempo efetivo.

O [ensaio de preenchimento](ensaio-carga.csv) repete as três medidas de referência da ponteira inclinada, do pé com porca e do apoio para vaso com 35% de preenchimento. Ele mede o impacto no tempo e no preço. A capacidade de carga e a deformação dependem de ensaio físico.

## Reproduzir na estação de CAD

Execute a partir da raiz do repositório em PowerShell. O gerador abre uma instância separada do Rhino 7, cria as definições com controles editáveis e saída `EXPORT_3MF`, reabre os arquivos e resolve cada combinação. A malha precisa estar fechada, orientada para fora, em um único corpo e apoiada em Z zero para seguir ao Orca.

```powershell
$kit = ".\Produtos\prototipos-benchmark"
& "$kit\gerar-gh.ps1"
& "$kit\fatiar.ps1" -Orca "C:\Users\Administrador\Desktop\BASEFORMA\site\Produtos\tools\OrcaSlicer_Windows_V2.3.1_portable\orca-slicer.exe"
python "$kit\videos\render.py"
python "$kit\montar_caderno.py"
```

Use `fatiar.ps1 -EnsaioCarga` para reproduzir o comparativo com 35% de preenchimento.

Os vídeos usam Python 3, NumPy, Pillow, trimesh, ModernGL e FFmpeg. O gerador desenha as malhas STL resolvidas e exibe os valores que o Grasshopper recebeu. A vista principal mantém a escala entre medidas e a vista menor mostra a face inferior. O trenó aparece apoiado sobre a extremidade na orientação de impressão. Em uso, ele deita sobre o tubo.

Para cotar uma nova medida de uma peça, passe um JSON com um array de configurações completas. As chaves e os limites estão no índice da coleção. Por exemplo, para a capa redonda, use `[{"diametro":28,"profundidade":20,"folga":0.1}]`.

```powershell
& "$kit\gerar-gh.ps1" -Peca capa-externa-redonda -Medidas .\medidas.json
& "$kit\fatiar.ps1"
python "$kit\montar_caderno.py"
```

Com o Orca fora da pasta de ferramentas deste checkout, passe `-Orca` ou defina `ORCA_SLICER_PATH`. As amostras extras aparecem na tabela como `medida-001` em diante. Os G-codes e os resultados intermediários ficam em [trabalho](trabalho/). O fatiamento reutiliza resultados quando a malha, o executável e os perfis coincidem. Uma nova geração sem o JSON volta ao conjunto de medidas do índice.

## Definições de produção (dezembro de 2026)

`gerar-gh.ps1` grava duas cópias de cada peça. A primeira vai para `definicoes/<id>.gh` e mantém a folga como controle do protótipo. A segunda vai para `Produtos/Scripts-GH/<ghFile>` e é a definição que o configurador usa (`variants[].cad.script` em `catalog/products/<id>.json`). Todos os controles são sliders numéricos com o nome da chave do configurador, e a saída final se chama `EXPORT_3MF`. Nas capas externas, a folga fica fixada no valor de `technicalDefaults` (0 na redonda e na inclinada, 0,2 mm nas de face reta, conforme a recomendação de teste acima). O gerador reabre cada cópia de produção e confere que a medida padrão resolve um sólido fechado. Use `BF_SEM_AMOSTRAS=1` para regenerar só as definições, sem exportar os STLs do caderno.

A superfície de preço do site vem do fluxo canônico (`Produtos/scripts/gh_export_variations.py` → Orca → `Produtos/datasets/slicer_pricing_dataset.csv` → `npm run pricing:build-data`). As 21 peças entram nele com a estratégia `product_halton`, de 80 a 240 amostras conforme o número de medidas. O `precos.csv` deste caderno continua sendo a conferência medida a medida.

As definições estão em desenvolvimento para aprovação de forma e medidas. A publicação de uma família depende da prova física, dos insumos que acompanham a peça e de cobertura de preço para a faixa oferecida ao cliente.

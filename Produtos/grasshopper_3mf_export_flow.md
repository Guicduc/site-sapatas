# Fluxo Canonico De Slice

O fluxo de fatiamento alimenta a precificação a partir de uma única tabela:

```text
Produtos\datasets\slicer_pricing_dataset.csv
```

Essa tabela deve conter, na mesma linha:

- origem Grasshopper e identificadores do produto;
- parametros reais do configurador, como `tamanhoBaseX`, `tamanhoBaseY`, `alturaBase`, `alturaPescoco`, `paredeTubo` e `diametroPescoco`;
- arquivos exportados (`model_file`, `stl_file`, `gcode_file`);
- resultado do Orca (`material_grams`, `print_minutes`);
- custo de producao calculado a partir de material e tempo (`production_cost_brl` e detalhamento).

O CSV bruto antigo do Orca nao deve ser usado como base de preco, porque ele nao tem os parametros das pecas.

## Comandos

Gerar modelos e linhas do dataset a partir do Grasshopper:

```powershell
npm run export:gh
```

Fatiar os modelos apontados no proprio dataset e preencher a mesma tabela:

```powershell
npm run slice:dataset
```

Calcular custo de producao na mesma tabela:

```powershell
npm run cost:build
```

Gerar o modulo estatico usado pelo configurador publico:

```powershell
npm run pricing:build-data
```

Validar estrutura basica do dataset:

```powershell
npm run slice:check
```

## Saidas

O exportador Grasshopper grava:

```text
Produtos\3MF\*.3mf
Produtos\STL\*.stl
Produtos\datasets\slicer_pricing_dataset.csv
Produtos\logs\slicer_pricing_dataset.log
```

O fatiamento Orca grava G-code em:

```text
Produtos\slicer-output\
```

E atualiza no mesmo CSV:

```text
gcode_file
material_grams
print_minutes
filament_mm
orca_version
profile_id
printer_id
material_id
slice_status
slice_error
```

O calculo de custo grava, tambem no mesmo CSV:

```text
material_with_waste_grams
print_hours
material_cost_brl
energy_kwh
energy_cost_brl
maintenance_cost_brl
printer_wear_cost_brl
machine_cost_brl
production_cost_brl
cost_assumption_tpu_brl_kg
cost_assumption_energy_brl_kwh
cost_assumption_power_w
```

## Parametros De Produto

Os nomes de parametro devem bater com `catalog/products/*.json`. `npm run product:check` tambem garante paridade com o runtime durante a migracao.

Chaves usadas pelos manifestos. Consulte a variante para distinguir controles de seleção, sliders CAD e dimensões usadas no preço.

```text
diametro
diametroBase
tamanhoBaseX
tamanhoBaseY
alturaBase
alturaPescoco
diametroPescoco
paredeTubo
pescoco
diametroParafuso
comprimento
espessura
pinos
quantidadePinos
diametroFuro
```

Exemplo para base quadrada:

```text
source_gh,sample_id,category_slug,format_slug,tamanhoBaseX,tamanhoBaseY,alturaBase,alturaPescoco,paredeTubo,model_file,stl_file,material_grams,print_minutes
Produtos/Scripts-GH/Sapata_Interna_Tubo-Quadrado.gh,Sapata_Interna_Tubo-Quadrado__v01,ponteira-interna-tubo,quadrado,30,30,6,20,1.5,Produtos/3MF/Sapata_Interna_Tubo-Quadrado__v01.3mf,Produtos/STL/Sapata_Interna_Tubo-Quadrado__v01.stl,,
```

## Grasshopper

O script operacional fica em:

```text
Produtos\scripts\gh_export_variations.py
```

Ele abre os `.gh` em `Produtos\Scripts-GH\`, aplica amostras dentro dos limites publicos do configurador e grava as linhas do CSV canonico. O manifesto e a fonte dos contratos publicos e CAD; o script mantem apenas estrategias operacionais de amostragem que nao pertencem ao runtime do site.

Para produtos tubulares, o plano tambem aplica as restricoes cruzadas de fabricacao declaradas em `manufacturing.tubeInnerSpan`. Uma amostra e descartada quando a parede consome o vao interno minimo ou quando a caixa da geometria exportada nao contem a altura esperada de base e pescoco.

O limite operacional e de 5 mm de vao interno (`menor tamanho externo - 2 × parede`). Ele e uma margem de seguranca do contrato CAD: todas as geometrias historicas incompletas ocorreram com vao de ate 4 mm. A altura completa, isoladamente, nao torna vendavel uma combinacao com abertura interna menor que esse limite.

Para completar lacunas pontuais sem refazer todo o lote, registre os pontos em `sampling.required_samples` e execute em modo direcionado:

```powershell
$env:GH_APPEND_DATASET="true"
$env:GH_TARGETED_SAMPLES_ONLY="true"
npm run export:gh
```

O modo direcionado exporta somente assinaturas requeridas que ainda nao existem no dataset.
Com `include_boundaries`, isso também inclui os extremos de cada medida e todas as
combinações de mínimos e máximos. Medidas fixadas em `halton_groups` ficam constantes.

Para aumentar a cobertura, ajuste `target_per_group` e use `GH_APPEND_DATASET=true`
com `GH_TARGETED_SAMPLES_ONLY=false`. Restrinja `GH_ONLY` aos nomes dos arquivos
Grasshopper desejados, separados por vírgulas. A meta inclui as amostras existentes
do grupo. Nos passa-fios só contam as linhas com parede de 1,6 mm. Use
`ORCA_SLICE_ONLY_MISSING=true` ao fatiar para preservar as linhas já válidas.

Depois de regenerar os preços, execute também as verificações dos rascunhos.
Elas gravam relatórios separados e mantêm os mesmos limites de erro da loja.

```powershell
npm run pricing:coverage -- --drafts-only
npm run pricing:check -- --drafts-only
```

A sapata trenó quadrada usa dois arquivos Grasshopper e duas superfícies de preço:

- `sapata-u:quadrada:com-pinos` usa `Sapata_Treno_Quadrada.gh`. O plano Halton
  completa 1.400 amostras válidas para cada quantidade de pinos, incluindo as
  amostras válidas do CSV com a mesma geometria. O diâmetro do furo varia de 4 a
  10 mm em passos de 0,1 mm. O exportador descarta a amostra antes de resolver
  a geometria se `diametroFuro + 2 > tamanhoBaseX - 4` ou se, com dois pinos,
  `comprimento / 3 < diametroFuro + 4`. Os 4 mm descontados da largura
  correspondem a duas paredes de até 2 mm.
- `sapata-u:quadrada:sem-pinos` usa `Sapata_Treno_Quadrada-sem-pinos.gh` e
  completa 480 amostras válidas. O arquivo mantém `quantidadePinos` igual a
  zero e preserva o valor salvo de `diametroFuro`.

As duas superfícies variam X e Y de 10 a 60 mm, comprimento de 20 a 100 mm e
espessura de 1,5 a 4 mm. O plano inclui a configuração padrão e os cantos
fabricáveis. Preserve a folga de perfil de 0,30 mm, a altura de pino de
3,5 mm, o raio de filete de 1 mm e a expressão `3/10` do painel
`Escala ponta pino` gravados nos arquivos.

Padrao recomendado para os arquivos `.gh`:

- expor a geometria final em uma saida chamada `EXPORT_3MF`;
- nomear sliders com os mesmos nomes do configurador sempre que possivel;
- quando os sliders estiverem genericos, manter a ordem esperada no script;
- evitar outputs publicos com geometrias intermediarias.

## Orca

O script operacional fica em:

```text
Produtos\scripts\orca-slice-dataset.mjs
```

Ele nao varre mais diretorios para criar uma tabela separada. Ele le `Produtos\datasets\slicer_pricing_dataset.csv`, usa `stl_file` ou `model_file` de cada linha e preenche o resultado do slicer na propria linha.

Variaveis principais:

```text
ORCA_SLICER_PATH=Produtos/tools/OrcaSlicer_Windows_V2.3.1_portable/orca-slicer.exe
ORCA_SLICER_OUTPUT_DIR=Produtos/slicer-output-current
ORCA_DATASET_PATH=Produtos/datasets/slicer_pricing_dataset.csv
ORCA_SLICER_PROFILE_ID=p2s-0.4-tpu-220c-layer-0.2-infill-8-walls-2-shells-3
ORCA_PRINTER_ID=bambu-p2s
ORCA_MATERIAL_ID=tpu
ORCA_NOZZLE_TEMP_C=220
ORCA_BED_TEMP_C=35
```

O script usa esses perfis e o Orca portatil do repositorio por padrao. Evite trocar para o Orca instalado em
`C:\Program Files\OrcaSlicer\orca-slicer.exe` sem refazer um teste isolado, porque essa instalacao falhou ao carregar
os perfis do lote.

Para fatiar apenas linhas ainda nao preenchidas:

```powershell
$env:ORCA_SLICE_ONLY_MISSING="true"
npm run slice:dataset
```

## Relação com o site

O site consome os dados gerados em `lib/slicer-pricing-data.js`. A [regra de precificação](../docs/catalog/pricing.md) explica como as amostras viram custo e preço e distingue a medida comercial de referência (`priceFromBrl`) do mínimo da faixa (`priceMinBrl`).

## Validacao da precificacao

Depois de gerar ou alterar modelos, reconstrua a versao consumida pelo site e rode as tres camadas de verificacao:

```powershell
npm run pricing:build-data
npm run pricing:model-check
npm run pricing:check
npm run pricing:audit
```

- `pricing:model-check` detecta parametros impossiveis e geometrias incompletas no CSV canonico; use `node Produtos/scripts/audit-pricing-models.mjs --fix` somente para classificar mecanicamente linhas ja invalidas.
- `pricing:check` percorre todos os valores de todos os sliders das superficies publicas com o mesmo motor usado pela loja. Alem do contexto padrao, cobre os extremos dos demais parametros e as espessuras de parede 0,8/2/4/6/8 mm.
- `pricing:audit` confere sincronismo do CSV, precos publicados, configuracoes padrao e duas medidas de cobertura: leave-one-out IDW-8 e validacao cruzada em cinco folds do modelo usado no site. Os limites seguem a referencia operacional: mediana de erro de ate 8% e no maximo 10% das amostras acima de 25% de erro por superficie.

O site ajusta, para cada superficie, um polinomio de grau 3 com coeficientes nao negativos sobre as dimensoes normalizadas. Essa restricao torna o custo nao decrescente quando largura, altura ou diametro aumentam. A parede do tubo usa bases lineares separadas porque seu efeito geometrico pode variar nas duas direcoes. O ajuste e gerado por `pricing:build-data` a partir dos slices reais e nunca deve ser editado manualmente.

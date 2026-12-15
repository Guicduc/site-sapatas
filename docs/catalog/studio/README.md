# Estúdio Baseforma

A loja usa a capa com três pontos interativos e as galerias das dez famílias. A [ficha técnica](index.json) relaciona cada arquivo à variante, ao modelo Grasshopper e à amostra de produção. Os manifestos ligam a foto de uso ao vídeo pelo campo `videoSrc`. O slide de uso mostra uma foto até a pessoa clicar em “Ver montagem”. Só então o navegador recebe o vídeo com controles nativos. Sair do slide encerra a reprodução. As páginas retangulares de metalon mantêm a referência visual anterior, que inclui peças retangulares.

![Sapatas montadas em madeira e metal, com ponteiras redonda, esférica e oblonga e sapata U soltas.](../../../public/products/studio/essencial.webp)

### Pontos na capa

Imagem de 2208 × 1242 px. A origem é o canto superior esquerdo. Para usar os pontos de `cover.spots` com CSS, multiplique cada coordenada por 100 e use o resultado em porcentagem sobre a imagem inteira. Preserve a proporção 16:9. Se houver corte, recalcule a posição com o mesmo deslocamento aplicado à foto.

| Produto | Posição | x | y |
| --- | --- | ---: | ---: |
| `sapata-lisa-redonda` | Montada | 0.1573 | 0.4147 |
| `sapata-tubo-quadrado` | Montada | 0.7584 | 0.4042 |
| `sapata-esferica` | Solta | 0.3652 | 0.4290 |
| `sapata-tubo-redondo` | Solta | 0.5506 | 0.6966 |
| `sapata-u` | Solta | 0.2247 | 0.7576 |
| `sapata-tubo-oblongo` | Solta | 0.8090 | 0.6403 |

### Instalação

![Encaixe no tubo redondo, haste na madeira, sapata U, trenó com dois pinos, parafuso e ponteira esférica](instalacao.gif)

O GIF é uma prévia para revisão. Cada vídeo da galeria tem 4 s, 24 quadros/s, 960 × 720 px, H.264 com início rápido e sem áudio. A imagem de uso funciona como pôster e alternativa estática para movimento reduzido. As fotos de catálogo são WebP 1440 × 1080 px. A coluna de conjunto repete a mesma imagem entre variantes do mesmo produto.

| Modelo | Peça | Conjunto | Uso | Vídeo |
| --- | --- | --- | --- | --- |
| Sapata quadrada com rebaixo para parafuso | ![Sapata quadrada com rebaixo para parafuso](../../../public/products/studio/sapata-com-parafuso-quadrada-hero.webp) | ![Variações de cor da sapata quadrada com rebaixo para parafuso](../../../public/products/studio/sapata-com-parafuso-quadrada-family.webp) | ![Sapata quadrada com rebaixo para parafuso sob pé de madeira](../../../public/products/studio/sapata-com-parafuso-quadrada-uso.webp) | [MP4](../../../public/products/studio/sapata-com-parafuso-quadrada-instalacao.mp4) |
| Sapata redonda com rebaixo para parafuso | ![Sapata redonda com rebaixo para parafuso](../../../public/products/studio/sapata-com-parafuso-redonda-hero.webp) | ![Variações de cor da sapata redonda com rebaixo para parafuso](../../../public/products/studio/sapata-com-parafuso-redonda-family.webp) | ![Sapata redonda com rebaixo para parafuso sob pé de madeira](../../../public/products/studio/sapata-com-parafuso-redonda-uso.webp) | [MP4](../../../public/products/studio/sapata-com-parafuso-redonda-instalacao.mp4) |
| Sapata esférica para tubo redondo | ![Sapata esférica para tubo redondo](../../../public/products/studio/sapata-esferica-hero.webp) | ![Variações de cor da sapata esférica para tubo redondo](../../../public/products/studio/sapata-esferica-family.webp) | ![Sapata esférica para tubo redondo em pé tubular](../../../public/products/studio/sapata-esferica-uso.webp) | [MP4](../../../public/products/studio/sapata-esferica-instalacao.mp4) |
| Sapata lisa quadrada sem haste | ![Sapata lisa quadrada sem haste](../../../public/products/studio/sapata-lisa-quadrada-sem-haste-hero.webp) | ![Sapatas lisas de base quadrada com e sem haste](../../../public/products/studio/sapata-lisa-quadrada-family.webp) | ![Sapata lisa quadrada sem haste sob pé de madeira](../../../public/products/studio/sapata-lisa-quadrada-sem-haste-uso.webp) | [MP4](../../../public/products/studio/sapata-lisa-quadrada-sem-haste-instalacao.mp4) |
| Sapata lisa quadrada com haste | ![Sapata lisa quadrada com haste](../../../public/products/studio/sapata-lisa-quadrada-haste-hero.webp) | ![Sapatas lisas de base quadrada com e sem haste](../../../public/products/studio/sapata-lisa-quadrada-family.webp) | ![Sapata lisa quadrada com haste sob pé de madeira](../../../public/products/studio/sapata-lisa-quadrada-haste-uso.webp) | [MP4](../../../public/products/studio/sapata-lisa-quadrada-haste-instalacao.mp4) |
| Sapata lisa redonda sem haste | ![Sapata lisa redonda sem haste](../../../public/products/studio/sapata-lisa-redonda-sem-haste-hero.webp) | ![Sapatas lisas de base redonda com e sem haste](../../../public/products/studio/sapata-lisa-redonda-family.webp) | ![Sapata lisa redonda sem haste sob pé de madeira](../../../public/products/studio/sapata-lisa-redonda-sem-haste-uso.webp) | [MP4](../../../public/products/studio/sapata-lisa-redonda-sem-haste-instalacao.mp4) |
| Sapata lisa redonda com haste | ![Sapata lisa redonda com haste](../../../public/products/studio/sapata-lisa-redonda-haste-hero.webp) | ![Sapatas lisas de base redonda com e sem haste](../../../public/products/studio/sapata-lisa-redonda-family.webp) | ![Sapata lisa redonda com haste sob pé de madeira](../../../public/products/studio/sapata-lisa-redonda-haste-uso.webp) | [MP4](../../../public/products/studio/sapata-lisa-redonda-haste-instalacao.mp4) |
| Sapata trenó quadrada com dois pinos | ![Sapata trenó quadrada com dois pinos](../../../public/products/studio/sapata-treno-quadrada-com-pinos-2-hero.webp) | ![Trenó quadrada sem pinos, com um pino e com dois pinos](../../../public/products/studio/sapata-treno-quadrada-family.webp) | ![Sapata trenó quadrada com dois pinos em tubo horizontal](../../../public/products/studio/sapata-treno-quadrada-com-pinos-2-uso.webp) | [MP4](../../../public/products/studio/sapata-treno-quadrada-com-pinos-2-instalacao.mp4) |
| Sapata trenó quadrada com um pino | ![Sapata trenó quadrada com um pino](../../../public/products/studio/sapata-treno-quadrada-com-pinos-1-hero.webp) | ![Trenó quadrada sem pinos, com um pino e com dois pinos](../../../public/products/studio/sapata-treno-quadrada-family.webp) | ![Sapata trenó quadrada com um pino em tubo horizontal](../../../public/products/studio/sapata-treno-quadrada-com-pinos-1-uso.webp) | [MP4](../../../public/products/studio/sapata-treno-quadrada-com-pinos-1-instalacao.mp4) |
| Sapata trenó quadrada sem pinos | ![Sapata trenó quadrada sem pinos](../../../public/products/studio/sapata-treno-quadrada-sem-pinos-hero.webp) | ![Trenó quadrada sem pinos, com um pino e com dois pinos](../../../public/products/studio/sapata-treno-quadrada-family.webp) | ![Sapata trenó quadrada sem pinos em tubo horizontal](../../../public/products/studio/sapata-treno-quadrada-sem-pinos-uso.webp) | [MP4](../../../public/products/studio/sapata-treno-quadrada-sem-pinos-instalacao.mp4) |
| Ponteira para tubo oblongo | ![Ponteira para tubo oblongo](../../../public/products/studio/sapata-tubo-oblongo-hero.webp) | ![Variações de cor da ponteira para tubo oblongo](../../../public/products/studio/sapata-tubo-oblongo-family.webp) | ![Ponteira para tubo oblongo em pé tubular](../../../public/products/studio/sapata-tubo-oblongo-uso.webp) | [MP4](../../../public/products/studio/sapata-tubo-oblongo-instalacao.mp4) |
| Ponteira para tubo quadrado | ![Ponteira para tubo quadrado](../../../public/products/studio/sapata-tubo-quadrado-hero.webp) | ![Variações de cor da ponteira para tubo quadrado](../../../public/products/studio/sapata-tubo-quadrado-family.webp) | ![Ponteira para tubo quadrado em pé tubular](../../../public/products/studio/sapata-tubo-quadrado-uso.webp) | [MP4](../../../public/products/studio/sapata-tubo-quadrado-instalacao.mp4) |
| Ponteira para tubo redondo | ![Ponteira para tubo redondo](../../../public/products/studio/sapata-tubo-redondo-hero.webp) | ![Variações de cor da ponteira para tubo redondo](../../../public/products/studio/sapata-tubo-redondo-family.webp) | ![Ponteira para tubo redondo em pé tubular](../../../public/products/studio/sapata-tubo-redondo-uso.webp) | [MP4](../../../public/products/studio/sapata-tubo-redondo-instalacao.mp4) |
| Sapata U sem haste | ![Sapata U sem haste](../../../public/products/studio/sapata-u-sem-haste-hero.webp) | ![Sapatas U com e sem haste para tubo redondo](../../../public/products/studio/sapata-u-family.webp) | ![Sapata U sem haste em tubo horizontal](../../../public/products/studio/sapata-u-sem-haste-uso.webp) | [MP4](../../../public/products/studio/sapata-u-sem-haste-instalacao.mp4) |
| Sapata U com haste | ![Sapata U com haste](../../../public/products/studio/sapata-u-haste-hero.webp) | ![Sapatas U com e sem haste para tubo redondo](../../../public/products/studio/sapata-u-family.webp) | ![Sapata U com haste em tubo horizontal](../../../public/products/studio/sapata-u-haste-uso.webp) | [MP4](../../../public/products/studio/sapata-u-haste-instalacao.mp4) |

### Origem e limites

- Os [manifestos](../../../catalog/products/) fornecem os produtos ativos, suas variantes públicas, a versão CAD e os controles do modelo. A [tabela de produção](../../../Produtos/datasets/slicer_pricing_dataset.csv) fornece as 15 configurações fatiadas, as dimensões e o volume de referência. A variante `com-pinos` tem dois exemplos distintos. O [índice](index.json) inclui os identificadores das amostras e SHA-256 de cada [definição Grasshopper](../../../Produtos/Scripts-GH/).
- Alguns STL locais anteriores à atualização do dataset omitiam a haste das bases lisas. O lote inteiro foi resolvido novamente no Rhino 7 com as definições do repositório e as funções do [exportador de produção](../../../Produtos/scripts/gh_export_variations.py). Nas lisas com haste, o próprio exportador une a haste de 8 × 12 mm ao sólido quando a saída do componente contém só a base. Na U com haste, o script de estúdio normaliza a capitalização de dois controles apenas na sessão em memória.
- Validação antes de triangular cada sólido fechado no Rhino, em milímetros, com diferença inferior a 0,01 mm em cada dimensão e a 0,1 mm³ no volume em relação à linha do dataset. O Blender verifica se as arestas da malha são compartilhadas por duas faces. Cada peça preserva a escala do CAD.
- **Ponteira redonda — ilustração de montagem.** A amostra `Sapata_Interna_Tubo-Redondo__v01` registra 28 mm. A transformação de +10 mm do contrato produz uma base de 38 mm e um corpo de encaixe de 35 mm, com nervuras de 36 mm. A cena usa tubo de 38 mm e parede de 1,5 mm, compatível com a malha. Não usar a imagem como indicação de compatibilidade com um tubo de 28 mm. O contrato comercial e os desenhos ficaram intactos. Antes de fabricar, confirme o diâmetro do encaixe na saída do Grasshopper com a medida externa e a parede do tubo do pedido. O acréscimo também afeta o colo.
- **Trenó quadrada.** Nos três exemplos de tubo de 20 mm e base de 2 mm, a altura é de 24,3 mm. As laterais passam 2,3 mm acima do tubo.
- Os tubos, pés de madeira e parafusos são elementos ilustrativos de montagem. O parafuso não acompanha a sapata. O movimento mostra a sequência de encaixe. A abertura temporária das abas da U é ilustrativa. A compressão local de nervuras e farpas não foi simulada. As cores de TPU e a textura de camada de 0,2 mm são representações de estúdio.

### Reprodução local

Use a raiz do repositório, Rhino 7 com Grasshopper, Python 3 com Pillow, Blender 5.1 com Cycles/OptiX e FFmpeg com FFprobe. O processo roda fora do Next.js.

1. Execute `python scripts/studio/samples.py` para extrair os parâmetros.
2. Em uma instância nova do Rhino, abra `RunPythonScript` e selecione [export.py](../../../scripts/studio/export.py). Confira o último lote em `tmp/studio/export.log` até a linha `Finished`. O processo não regrava os arquivos GH, o CSV ou os lotes STL/3MF.
3. Execute os comandos abaixo na raiz. Para provas rápidas acrescente `proof` ao final do comando do Blender. As provas ficam em `tmp/studio/proof`. Para renderizar uma peça isolada ou um vídeo, use `solos` ou `motion` seguido da chave em `samples` do índice.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe' -b --factory-startup --python-exit-code 1 -P scripts/studio/render.py -- solos families cover motion
python scripts/studio/pack.py
```

[O renderizador](../../../scripts/studio/render.py) monta as cenas e calcula as coordenadas da capa. [O empacotador](../../../scripts/studio/pack.py) confere as dimensões, codifica os vídeos, conta os quadros decodificados e gera o índice e a prévia animada. As malhas e sequências de quadros ficam em `tmp/studio`. Apenas os arquivos de entrega ficam em [public/products/studio](../../../public/products/studio/).

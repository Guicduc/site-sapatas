# Brandkit Baseforma

## Posicionamento

Baseforma é uma marca técnica para sapatas e ponteiras 3D sob demanda para mobiliário. A percepção desejada é precisa, industrial, adaptável e premium, sem parecer decorativa ou genérica.

## Mood

- **Tecnologia:** interface de cotas, matriz de dados, cálculo de preço e produção conectada.
- **Adaptável:** famílias que recebem variações reais de uso, medida, fixação e cor.
- **Paramétrico:** geometria definida por regras, limites e presets publicáveis.
- **Impressão 3D:** produção sob demanda, séries curtas e prototipagem sem estoque pesado.
- **Borracha:** TPU fosco, toque técnico, aderência e contato mais gentil com o piso.

## Identidade visual

- **Nome:** Baseforma
- **Assinatura:** Componentes técnicos sob medida para mobiliário
- **Tom:** técnico, direto, seguro e de especificação
- **Estética:** produto real em bancada clara, grade paramétrica, TPU fosco, metal preto, terracota técnico e detalhes minerais
- **Forma:** cantos controlados, seções tubulares, cortes cotados, linhas finas e marcadores de medida

## Paleta

- **Borracha grafite:** `#202629`
- **Preto técnico:** `#181c1d`
- **Verde matriz:** `#007a70`
- **Azul cotagem:** `#2c6b9a`
- **Terracota TPU:** `#c76345`
- **Verde mineral:** `#7f9488`
- **Névoa:** `#f5f7f4`
- **Linha técnica:** `#d5ddda`
- **Linha forte:** `#9faca7`

## Uso visual

- Fundo claro com grade fina, sem excesso de efeitos.
- Produto sempre nítido, com textura TPU visível e encaixe compreensível.
- Verde matriz para ação e estado ativo; azul apenas para cotas, dados e leitura técnica.
- Terracota e mineral como sinais de material/acabamento, não como fundo dominante.
- Bordas secas e raio maximo de 8 px na interface.

## Arquivos de marca e produto

- Logo horizontal em `/brand/baseforma-logo-horizontal.svg` e símbolo em `/brand/baseforma-icon.svg`.
- Capa da página inicial em `/brand/traco-base-hero-2.png`. A posição e o texto alternativo ficam em [homeHeroImages](../lib/product-visuals.js).
- A [categoria](../catalog/categories.json) indica o produto de destaque em `cardVisualProductId`. O catálogo usa a imagem `family` do [manifesto do produto](../catalog/products/) na capa do cartão e imagens dos formatos na galeria.
- O compartilhamento usa `/brand/baseforma-og.png` por padrão. Para famílias e configuradores, [gere as imagens específicas](seo/strategy.md#ao-publicar).

## Direção de imagem

Usar imagens com fundo claro, sombras suaves, produto nítido e ausência de texto dentro do render. Evitar imagens muito escuras, genéricas de marcenaria ou mockups que escondam o encaixe real da peça. A composição deve mostrar o componente como peça técnica pequena, não como objeto decorativo.

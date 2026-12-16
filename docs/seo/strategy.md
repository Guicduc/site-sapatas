# SEO da Baseforma

Escolha a página pela peça que o cliente procura e pelo que ele já sabe medir. Quem busca uma ponteira para fechar a ponta de um metalon precisa de outra peça que quem procura um apoio sob o tubo horizontal de uma cadeira, mesmo que ambos escrevam “20x20”.

## Destino de cada busca

| Intenção | Página | Próximo passo |
| --- | --- | --- |
| Identificar o tipo de encaixe | `/catalogo` | Escolher a família pelo guia |
| Conferir se a peça serve | `/familias/[slug]` | Ver instalação, medidas e opções compatíveis |
| Comprar uma medida conhecida | `/medidas/[slug]`, listada em `/medidas` | Conferir o preço de referência da configuração e abrir o configurador preenchido |
| Ajustar dimensões, cor ou quantidade | `/configurar/[categoria]` | Calcular preço e prazo e adicionar ao carrinho |
| Entender o material ou o processo | `/como-funciona#material-tpu` | Voltar ao catálogo ou consultar a FAQ |
| Procurar um fornecedor de ponteiras para lotes recorrentes ou solicitar uma peça fora do catálogo | `/projeto-especial` | Pedir orçamento com medidas, quantidade por modelo e, se houver, frequência dos pedidos |

Use a [pesquisa de palavras-chave](keyword-research.md) para escolher termos e sinônimos. Mantenha os nomes operacionais usados no pedido. Revise o [texto editorial](../../lib/family-content.js) e os [textos de SEO](../../lib/seo-copy.js) quando a aplicação ou o encaixe mudar.

## Ao publicar

1. Siga o [guia de lançamento](../catalog/product-launch-playbook.md). Confira os links do [guia do catálogo](../../lib/catalog-guide.js) e a cobertura do [sitemap](../../app/sitemap.js). Para uma URL substituída, preserve o acesso antigo com um redirecionamento permanente para a página equivalente.
2. Confira se a [página de medida](../../lib/measure-pages.js), a oferta nos dados estruturados e o [feed do Merchant Center](../ops/merchant-center.md) usam a mesma configuração e preço. Abra o configurador pelo link da página e confira o SKU e o valor para uma unidade.
3. Ao criar família ou categoria ou trocar a imagem principal, rode `node scripts/build-og-images.mjs` e revise as imagens de compartilhamento e o manifesto gerado.
4. Rode `node --test test/seo-content.test.js test/seo-internal-links.test.js test/measure-pages.test.js test/structured-data.test.js`.

## Acompanhamento

No Search Console, acompanhe impressões, cliques e consultas por página. Priorize medidas com demanda e encaixe conhecidos. Confira a aprovação das ofertas no Merchant Center separadamente. Compare os pedidos pagos por origem em `/admin/relatorios` com as visitas e compras registradas no [Analytics](../ops/analytics.md), considerando a cobertura parcial pelo consentimento.

# Lançamento de produtos

Mantenha o produto em `draft` durante a preparação. O catálogo público filtra rascunhos. Para testar a experiência completa, ative o produto apenas no ambiente local e valide a versão que será publicada. Se alguma etapa falhar, volte o novo produto para `draft` antes de compartilhar a mudança.

## 1. Cadastrar o produto

1. Copie um [manifesto](../../catalog/products/) da mesma categoria. Defina identidade, formato, rota, parâmetros, dependências, restrições, SKU e variantes. Confira a [categoria](../../catalog/categories.json).
2. Importe o manifesto na ordem desejada em [product-registry.js](../../lib/product-registry.js). O registro é explícito.
3. Reutilize o `drawingType` existente quando a geometria permitir. Siga o [contrato do configurador](configurator-contract.md) para novos desenhos.
4. Confira o arquivo Grasshopper, a saída `EXPORT_3MF`, a versão do modelo, os sliders e as transformações de cada variante segundo o [contrato CAD](contracts.md). Rode `npm run product:check -- <productId>`.

## 2. Gerar e validar amostras

Em uma estação com Rhino, Grasshopper e Orca configurados, siga o [fluxo de fatiamento](../../Produtos/grasshopper_3mf_export_flow.md). O comando `npm run product:prepare-data` agrupa `export:gh`, `slice:dataset` e `pricing:build-data`. Execute essas operações fora do servidor web e da integração contínua.

Verifique o CSV canônico e a cobertura de todas as variantes públicas. Se faltar cobertura, corrija os dados na origem e repita a geração. Veja [como o preço é calculado](pricing.md).

## 3. Preparar conteúdo e imagens

- Registre as imagens `family`, `product`, `manual` e `usage` com textos alternativos no manifesto. Guarde as imagens finais em `public/products/final/`. Peça revisão humana da geometria, montagem, proporções e materiais conforme o [design](../../DESIGN.md).
- Para uma nova família, prepare a página e a medida comercial em `familyPriceReferences` no [conteúdo do site](../../lib/site-data.js). Inclua a família uma única vez em `catalogGuideGroups` no [guia do catálogo](../../lib/catalog-guide.js).
- Cadastre a medida de referência em [measure-pages.js](../../lib/measure-pages.js). Confira a correspondência entre página, configurador e [feed do Merchant Center](../ops/merchant-center.md). Revise os [textos de busca](../../lib/seo-copy.js).

## 4. Validar localmente antes de publicar

1. Com as etapas anteriores completas, teste o novo manifesto como `active` no ambiente local. Ao criar família ou categoria ou trocar a imagem principal, rode `node scripts/build-og-images.mjs` e confira as imagens geradas e o manifesto social.
2. Verifique família, guia, página de medida e configurador no celular e no computador. Teste teclado, mensagens de erro, medidas mínimas, iniciais e máximas, dependências, combinações inválidas e cada variante.
3. Crie um pedido local de teste sem cobrança real. Compare SKU, medidas, cor, quantidade, preço e prazo. Confira os dados do Grasshopper em `/admin/pedidos`. A demonstração sem persistência não permite essa conferência no admin.
4. Rode os comandos abaixo com o produto ativo. Revise as alterações antes de publicar.

```powershell
npm run pricing:model-check
npm run product:validate
```

`product:validate` reúne testes, validação dos manifestos, verificação de preços, auditoria e build. Se a validação falhar, corrija o problema e repita a etapa afetada antes de concluir o lançamento.

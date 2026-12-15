# Google Merchant Center

Feed de produtos para aparecer na aba Shopping e nos blocos de produto do Google, primeiro pelas
listagens gratuitas e, se fizer sentido, depois em campanhas Shopping/Performance Max.

## O que o site publica

- URL do feed: `https://www.baseforma.com.br/feeds/google-merchant.xml` (RSS 2.0, namespace `g:`).
- Gerado no build por `lib/merchant-feed.js` a partir de `lib/measure-pages.js`.
- Um item por página de medida (`/medidas/[slug]`), com preço calculado pelo motor do
  servidor para uma unidade preta com as opções padrão do formato. Cada família inclui a
  medida de referência do catálogo. A parede do tubo só entra no encaixe interno (1,5 mm
  nas ponteiras comuns e 2 mm na ponteira bola). As sapatas lisas, com furo para parafuso
  e para base trenó usam as dimensões do apoio ou do perfil externo.
- A página de destino mostra o mesmo preço e tem JSON-LD `Product` + `Offer` com esse preço.
  O botão "Configurar esta medida" abre o configurador já preenchido, com o mesmo preço.
- `g:id` é o SKU da configuração. Mudar uma medida ou o motor de preço muda o SKU ou o preço; o
  Merchant Center relê o feed na próxima busca programada.
- Imagem principal (`g:image_link`): a foto "product" do formato da oferta, a mesma que o
  configurador mostra primeiro; a foto de família (várias peças e cores) vai como imagem adicional.
- Identificadores: peça sob medida, sem GTIN e sem código de fabricante de catálogo. O feed envia
  `g:brand` e `g:identifier_exists=no` e **não** envia `g:mpn` (o SKU da configuração não é MPN, e
  brand+MPN com `identifier_exists=no` é contraditório). O JSON-LD também não declara `mpn`.
- Só famílias com mais de uma medida recebem `g:item_group_id`. As ofertas do grupo diferem por `g:size` (a medida) e
  repetem `g:color` (preto) e `g:material` (TPU). O build falha se duas ofertas do mesmo grupo
  repetirem esses atributos.
- `g:max_handling_time`: prazo de produção de 1 unidade em dias úteis (hoje 7, o piso de
  `lib/production-lead-time.js`, que já inclui embalagem e postagem).
- Frete não vai no feed (é cotado no checkout) e é configurado na conta; ver "Frete" abaixo.
- O evento `view_item`/`ViewContent` do configurador aberto pelo link da página leva o mesmo preço
  de 1 unidade e o SKU (`item_variant`) da oferta. O `item_id` dos eventos continua
  `categoria/formato`, diferente do `g:id` do feed (ver "Pendências").

## Configuração da Baseforma

Em 15/12/2026, o Merchant Center concluiu o cadastro para o Brasil com listagens
gratuitas em português. A fonte de dados busca o XML diariamente. Antes de cadastrar
uma fonte, confira a existente para evitar duplicação. A importação do arquivo e a
aprovação dos produtos pelo Google são etapas separadas.

## Referência para configurar a conta

Use a conta Google da Baseforma, a mesma do Search Console e do GA4.

1. Criar a conta: https://merchants.google.com/ (país Brasil, moeda BRL, site
   `https://www.baseforma.com.br`). O site já é verificado pelo domínio no Search Console; use
   a opção de verificar e reivindicar pelo Search Console.
2. Informações da empresa: endereço, telefone/e-mail de atendimento e a política de devolução
   (`https://www.baseforma.com.br/trocas`, 7 dias; custo do envio de retorno por conta do cliente,
   sem promessa de devolução gratuita). Se a conta já estiver com "devolução gratuita", corrija.
3. Frete: criar um serviço de frete para o Brasil seguindo a seção "Frete" abaixo. Prazo de
   manuseio: o feed já envia `g:max_handling_time` (7 dias úteis), que prevalece sobre a conta;
   na conta use o mesmo valor.
4. Produtos > Fontes de dados > Adicionar > Arquivo a partir de URL (busca programada):
   `https://www.baseforma.com.br/feeds/google-merchant.xml`, diária, idioma português, país
   Brasil.
5. Ativar as **listagens gratuitas** (Crescimento > Gerenciar programas). Não precisa de
   campanha paga.
6. Vincular o Merchant Center à conta Google Ads **Baseforma 631-316-4054** (nunca à Matéria
   Estúdio) somente quando for criar Shopping.

## Frete

O frete no Merchant Center **nunca pode ficar abaixo do que o checkout cobra** para o mesmo
destino (o Google tolera superestimar, não subestimar). Antes de configurar, descubra qual
provedor está ativo em produção; não presuma o fallback manual.

Como o checkout calcula (`lib/shipping.js` e `lib/commerce-adjustments.js`):

- `SHIPPING_PROVIDER=melhor_envio` com token e CEP de origem: cotação real do Melhor Envio por
  CEP, peso e dimensões da peça; escolhe o serviço preferido (`MELHOR_ENVIO_PREFERRED_SERVICE_IDS`)
  ou o mais barato. Nesse modo **não há frete grátis acima de R$ 250** (só cupom de frete grátis).
  Se o Melhor Envio falhar ou estiver sem credencial, aquele pedido cai na tabela por UF abaixo
  (`source: "manual_fallback"`).
- `SHIPPING_PROVIDER=manual` (ou fallback): tabela por UF de destino, grátis a partir de R$ 250
  em produtos:
  - SP: R$ 18 (5 dias úteis de transporte);
  - RJ, MG, ES, PR: R$ 28 (7 dias); SC, RS: R$ 28 (8 dias);
  - demais UFs: R$ 42 (10 dias).

Em 15/12/2026, cotações do checkout em produção confirmaram `melhor_envio` e
`manual_fallback` em uma amostra de 51 CEPs nas 27 UFs, para uma ponteira 50x50.
O painel não ofereceu cotação por transportadora para o Brasil. Foram configuradas
estimativas por destino, sem limite de frete grátis. Os maiores valores observados
ficaram dentro dos pisos de contingência, por isso as estimativas são R$ 18 para SP,
R$ 28 para o restante do Sul e Sudeste e R$ 42 para as demais UFs.

O manuseio é de 7 dias úteis. O trânsito estimado em dias úteis é de 3 a 10 em SP,
4 a 10 no restante do Sul e Sudeste, 10 a 46 no AM, 10 a 26 em AC, AP, PA, RO e RR
e 5 a 12 nos demais destinos. A amostra não cobre todos os CEPs. Ao revisar a tabela,
confira `commerce.shipping.source`, valor e prazo no checkout, incluindo o interior.

- Se `source` for `melhor_envio`: não use a tabela manual nem o limite de frete grátis. Use
  "frete calculado pela transportadora" se a conta oferecer para o Brasil; senão, crie taxas fixas
  por região (grupos de UF) no **maior** valor cotado para 1 unidade da maior medida do feed
  (hoje metalon 50x50) até a UF mais cara daquele grupo, tirado do painel do Melhor Envio ou dos
  pedidos, e nunca abaixo da tabela por UF (o fallback). Revise quando a cotação mudar.
- Se `source` for `manual`: replique a tabela por UF (regiões por estado) com frete grátis a
  partir de R$ 250 e os prazos de transporte acima.

## Depois de enviar

- Em 1 a 3 dias, conferir Produtos > Diagnóstico. Erros comuns: preço divergente da página
  (o rastreador leu um preço diferente), imagem recusada ou política de frete ausente.
- Se aparecer "preço divergente", confira se o deploy mais recente terminou: o feed e as páginas
  são gerados no mesmo build.
- Para incluir uma medida nova, adicione-a em `lib/measure-pages.js`. Rode
  `node --test test/measure-pages.test.js test/structured-data.test.js` para conferir os preços
  e a correspondência com o catálogo. A medida entra no site, no sitemap e no feed no próximo deploy.

## Pendências que dependem de diagnóstico

- Cor x foto: a oferta é preta (`g:color` = Preto), mas as fotos "product" atuais são renders
  neutros (claros). Se o Diagnóstico acusar imagem que não corresponde ao produto, a saída é uma
  foto/render preto por formato (feita fora do código) ou deixar de declarar a cor; não trocar a
  imagem principal pela de família.
- `item_id` dos eventos (`categoria/formato`) difere do `g:id` (SKU). Só importa para
  remarketing dinâmico/catálogo no Google Ads ou Meta; se forem usados, alinhar os IDs.

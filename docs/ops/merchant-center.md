# Google Merchant Center

Feed de produtos para aparecer na aba Shopping e nos blocos de produto do Google, primeiro pelas
listagens gratuitas e, se fizer sentido, depois em campanhas Shopping/Performance Max.

## O que o site publica

- URL do feed: `https://www.baseforma.com.br/feeds/google-merchant.xml` (RSS 2.0, namespace `g:`).
- Gerado no build por `lib/merchant-feed.js` a partir de `lib/measure-pages.js`.
- Um item por página de medida (`/medidas/[slug]`), com preço fixo calculado pelo motor do
  servidor para aquela medida, cor preta, parede de 1,5 mm e base/encaixe padrão do formato.
- A página de destino mostra o mesmo preço e tem JSON-LD `Product` + `Offer` com esse preço.
  O botão "Configurar esta medida" abre o configurador já preenchido, com o mesmo preço.
- `g:id` é o SKU da configuração. Mudar uma medida ou o motor de preço muda o SKU ou o preço; o
  Merchant Center relê o feed na próxima busca programada.
- Imagem principal (`g:image_link`): a foto "product" do formato da oferta, a mesma que o
  configurador mostra primeiro; a foto de família (várias peças e cores) vai como imagem adicional.
- Identificadores: peça sob medida, sem GTIN e sem código de fabricante de catálogo. O feed envia
  `g:brand` e `g:identifier_exists=no` e **não** envia `g:mpn` (o SKU da configuração não é MPN, e
  brand+MPN com `identifier_exists=no` é contraditório). O JSON-LD também não declara `mpn`.
- Agrupamento: `g:item_group_id` = família; as ofertas do grupo diferem por `g:size` (a medida) e
  repetem `g:color` (preto) e `g:material` (TPU). O build falha se duas ofertas do mesmo grupo
  repetirem esses atributos.
- `g:max_handling_time`: prazo de produção de 1 unidade em dias úteis (hoje 7, o piso de
  `lib/production-lead-time.js`, que já inclui embalagem e postagem).
- Frete não vai no feed (é cotado no checkout) e é configurado na conta; ver "Frete" abaixo.
- O evento `view_item`/`ViewContent` do configurador aberto pelo link da página leva o mesmo preço
  de 1 unidade e o SKU (`item_variant`) da oferta. O `item_id` dos eventos continua
  `categoria/formato`, diferente do `g:id` do feed (ver "Pendências").

## Configuração manual (uma vez)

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

Diagnóstico (no admin de produção, pedidos recentes): veja `commerce.shipping.source`/`provider`
e os valores. Em 2026-12 o admin mostrou fretes variáveis em pedidos recentes, o que indica
cotação Melhor Envio ativa (a tabela manual só varia por UF); confirme pelo campo `source` e por
`SHIPPING_PROVIDER` na Vercel antes de escolher a configuração.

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
- Para incluir uma medida nova, adicione-a em `lib/measure-pages.js`; ela entra no site, no
  sitemap e no feed no próximo deploy.

## Pendências que dependem de diagnóstico

- Cor x foto: a oferta é preta (`g:color` = Preto), mas as fotos "product" atuais são renders
  neutros (claros). Se o Diagnóstico acusar imagem que não corresponde ao produto, a saída é uma
  foto/render preto por formato (feita fora do código) ou deixar de declarar a cor; não trocar a
  imagem principal pela de família.
- `item_id` dos eventos (`categoria/formato`) difere do `g:id` (SKU). Só importa para
  remarketing dinâmico/catálogo no Google Ads ou Meta; se forem usados, alinhar os IDs.

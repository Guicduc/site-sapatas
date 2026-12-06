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
- Frete não vai no feed (é cotado por CEP no checkout) e é configurado na conta.

## Configuração manual (uma vez)

Use a conta Google da Baseforma, a mesma do Search Console e do GA4.

1. Criar a conta: https://merchants.google.com/ (país Brasil, moeda BRL, site
   `https://www.baseforma.com.br`). O site já é verificado pelo domínio no Search Console; use
   a opção de verificar e reivindicar pelo Search Console.
2. Informações da empresa: endereço, telefone/e-mail de atendimento e a política de devolução
   (`https://www.baseforma.com.br/trocas`, 7 dias, devolução gratuita).
3. Frete: criar um serviço de frete para o Brasil. Como o frete real é cotado pelo Melhor Envio,
   use uma tabela por faixa de peso/preço próxima do que o checkout cobra, ou "frete calculado
   pela transportadora" se a opção estiver disponível. Prazo de manuseio: até 7 dias úteis (o
   feed também envia `g:max_handling_time`).
4. Produtos > Fontes de dados > Adicionar > Arquivo a partir de URL (busca programada):
   `https://www.baseforma.com.br/feeds/google-merchant.xml`, diária, idioma português, país
   Brasil.
5. Ativar as **listagens gratuitas** (Crescimento > Gerenciar programas). Não precisa de
   campanha paga.
6. Vincular o Merchant Center à conta Google Ads **Baseforma 631-316-4054** (nunca à Matéria
   Estúdio) somente quando for criar Shopping.

## Depois de enviar

- Em 1 a 3 dias, conferir Produtos > Diagnóstico. Erros comuns: preço divergente da página
  (o rastreador leu um preço diferente), imagem recusada ou política de frete ausente.
- Se aparecer "preço divergente", confira se o deploy mais recente terminou: o feed e as páginas
  são gerados no mesmo build.
- Para incluir uma medida nova, adicione-a em `lib/measure-pages.js`; ela entra no site, no
  sitemap e no feed no próximo deploy.

import Link from "next/link";

import { CookiePreferencesButton } from "@/components/cookie-preferences-button";
import { LegalSupplierIdentity } from "@/components/legal-supplier-identity";
import { ADS_COOKIE_DURATION_LABEL, getConfiguredAdsTags } from "@/lib/ads-config";
import { getCartRecoveryRetentionDays } from "@/lib/cart-recovery";
import { buildMailtoUrl } from "@/lib/format";
import { company } from "@/lib/site-data";
import {
  ANALYTICS_COOKIE_DURATION_LABEL,
  getAnalyticsCookieNames,
  getConfiguredMeasurementId
} from "@/lib/analytics-config";
import { buildPageMetadata } from "@/lib/page-metadata";

export const metadata = buildPageMetadata({
  title: "Privacidade e cookies",
  description:
    "Quais dados pessoais a Baseforma usa para vender e entregar seu pedido, com quem compartilha, seus direitos pela LGPD e os cookies do site.",
  path: "/privacidade"
});

const lastUpdated = { date: "2026-12-07", label: "7 de dezembro de 2026" };

const personalData = [
  {
    data: "Nome, e-mail e telefone no checkout",
    purpose:
      "Identificar quem compra, criar o pedido, enviar atualizações sobre a compra e prestar atendimento."
  },
  {
    data: "CPF ou CNPJ",
    purpose: "Emitir a nota fiscal eletrônica, que exige o documento de quem compra."
  },
  {
    data: "Endereço de entrega",
    purpose: "Calcular o frete, emitir a nota fiscal e entregar o pedido."
  },
  {
    data: "Itens, medidas, cupom, valores e situação do pagamento",
    purpose:
      "Produzir as peças, acompanhar o pedido, mostrar o histórico na sua conta e permitir repetir a compra."
  },
  {
    data: "Conta do cliente",
    purpose:
      "Usamos o e-mail vinculado ao pedido para enviar o código de acesso e mostrar seu histórico de compras. Guardamos registros do acesso e da sessão. Se você criar uma senha, guardamos um hash dela, uma representação usada para verificar a senha."
  },
  {
    data: "Carrinho salvo antes da compra",
    purpose:
      "Quando o carrinho tem itens e você informa um e-mail e telefone válidos, salvamos os itens, dados de contato, endereço preenchido e cupom, se houver. O registro inclui informações do navegador e um hash do IP. Esse recurso ajuda na recuperação do carrinho e funciona sem enviar mensagens automáticas."
  },
  {
    data: "Mensagens de atendimento e de projeto especial",
    purpose: "Responder dúvidas, trocas, devoluções e pedidos de orçamento enviados por e-mail."
  },
  {
    data: "Dados de navegação",
    purpose:
      "Usamos cookies e armazenamento no navegador para manter o carrinho, a sessão e suas preferências. Registramos internamente a origem da visita. Com sua permissão, também usamos identificadores do navegador ou do clique e eventos de navegação e compra para medir visitas e anúncios, como descrito abaixo."
  }
];

const legalBases = [
  "Execução da compra e etapas feitas a seu pedido, como calcular o frete, fazer um orçamento, processar o pagamento, produzir e entregar as peças.",
  "Cumprimento de obrigações legais, como emitir e guardar documentos fiscais e atender às regras do Código de Defesa do Consumidor.",
  "Legítimo interesse para proteger o site, manter registros de carrinhos para recuperação e entender internamente quais canais trazem pedidos.",
  "Consentimento para a medição e a publicidade opcionais. Você pode mudar sua escolha a qualquer momento nas preferências de cookies."
];

const sharedWith = [
  {
    name: "Mercado Pago",
    detail: "Recebe nome, e-mail e dados do pedido para processar o pagamento. Você informa os dados do cartão diretamente ao Mercado Pago. A Baseforma recebe a situação e informações da transação."
  },
  {
    name: "Melhor Envio",
    detail: "Recebe o CEP de destino e informações sobre o pacote, como dimensões, peso e valor, para cotar o frete."
  },
  {
    name: "Correios ou transportadora",
    detail: "Recebem os dados do destinatário e da encomenda necessários para a postagem e a entrega."
  },
  {
    name: "ViaCEP",
    detail: "Recebe o CEP informado para buscar os campos do endereço."
  },
  {
    name: "Emissor de nota fiscal e Secretaria da Fazenda",
    detail:
      "Recebem os dados fiscais do pedido, como nome, CPF/CNPJ, endereço, itens e valores. Nossa equipe faz a emissão no emissor fiscal. O envio automático pelo site via Focus NFe está pausado."
  },
  {
    name: "Hospedagem, banco de dados e envio de e-mails",
    detail:
      "A Vercel hospeda e executa o site, a Neon armazena os registros do site e a Resend envia mensagens como atualizações do pedido e códigos de acesso ou recuperação da conta."
  },
  {
    name: "Google Analytics 4, Google Ads e Meta Pixel",
    detail:
      "Recebem os dados de medição ou publicidade descritos abaixo quando a ferramenta está habilitada e você aceita a finalidade correspondente nas preferências de cookies."
  },
  {
    name: "Autoridades",
    detail: "Podem receber dados quando a lei exigir ou por ordem judicial."
  }
];

const rights = [
  "Confirmar se tratamos seus dados e pedir acesso a eles.",
  "Corrigir dados incompletos, inexatos ou desatualizados.",
  "Pedir anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei.",
  "Pedir a portabilidade dos dados a outro fornecedor, nos termos da LGPD.",
  "Saber com quem compartilhamos seus dados.",
  "Saber se pode recusar o consentimento e quais são as consequências da recusa.",
  "Revogar o consentimento e pedir a eliminação dos dados tratados com base nele, observadas as exceções legais.",
  "Opor-se a um tratamento feito sem consentimento se ele descumprir a LGPD.",
  "Pedir a revisão de uma decisão tomada apenas por tratamento automatizado que afete seus interesses, quando aplicável.",
  "Apresentar uma reclamação à Autoridade Nacional de Proteção de Dados (ANPD)."
];

const storageItems = [
  {
    name: "baseforma-admin",
    type: "Cookie HttpOnly",
    purpose: "Mantém a sessão da área administrativa depois do acesso autorizado.",
    duration: "180 dias, renovados com o uso"
  },
  {
    name: "baseforma-account",
    type: "Cookie HttpOnly",
    purpose: "Mantém a sessão da conta do cliente depois do acesso por código ou senha.",
    duration: "30 dias"
  },
  {
    name: "baseforma-order-access",
    type: "Cookie HttpOnly",
    purpose: "Libera temporariamente o pedido que acabou de ser criado neste navegador.",
    duration: "2 horas"
  },
  {
    name: "baseforma-cart",
    type: "Armazenamento local",
    purpose: "Mantém os itens configurados no carrinho entre visitas.",
    duration: "Até a limpeza do navegador"
  },
  {
    name: "baseforma-cart-recovery",
    type: "Armazenamento local",
    purpose: "Guarda o identificador e o token de um carrinho salvo para retomada.",
    duration: "Até a conversão ou limpeza do navegador"
  },
  {
    name: "baseforma-last-order-id",
    type: "Armazenamento da sessão",
    purpose: "Ajuda a reabrir a confirmação do último pedido nesta aba.",
    duration: "Até fechar a aba"
  },
  {
    name: "baseforma-cookie-consent",
    type: "Armazenamento local",
    purpose: "Registra a escolha de cookies e quando ela deve ser solicitada novamente.",
    duration: "180 dias"
  },
  {
    name: "baseforma-attribution",
    type: "Armazenamento local",
    purpose: "Guarda a campanha (parâmetros UTM), a página de entrada e o site de origem da visita para registrar no pedido.",
    duration: "30 dias"
  }
];

function getOptionalItems(measurementId) {
  if (!measurementId) return [];
  const [clientCookie, sessionCookie] = getAnalyticsCookieNames(measurementId);

  return [
    {
      name: clientCookie,
      type: "Cookie do Google Analytics 4 (Google)",
      purpose: "Distingue visitantes de forma pseudônima para medir visitas e compras agregadas.",
      duration: ANALYTICS_COOKIE_DURATION_LABEL
    },
    {
      name: sessionCookie,
      type: "Cookie do Google Analytics 4 (Google)",
      purpose: "Mantém o estado da sessão de medição do Google Analytics 4.",
      duration: ANALYTICS_COOKIE_DURATION_LABEL
    },
    {
      name: "baseforma-analytics-purchases",
      type: "Armazenamento local",
      purpose: "Guarda os números de pedido já medidos para não contar a mesma compra duas vezes.",
      duration: "Até revogar a escolha ou limpar o navegador"
    }
  ];
}

function getAdsItems(tags) {
  const items = [];

  if (tags.googleAdsId) {
    items.push({
      name: "_gcl_au, _gcl_aw, _gcl_gb",
      type: "Cookie do Google Ads (Google)",
      purpose: "Liga o clique em um anúncio do Google à visita e à compra, para medir o resultado da campanha.",
      duration: ADS_COOKIE_DURATION_LABEL
    });
  }

  if (tags.metaPixelId) {
    items.push(
      {
        name: "_fbp",
        type: "Cookie do Meta Pixel (Meta)",
        purpose: "Identificador pseudônimo do navegador para medir anúncios do Facebook e Instagram e formar públicos de quem visitou o site.",
        duration: ADS_COOKIE_DURATION_LABEL
      },
      {
        name: "_fbc",
        type: "Cookie do Meta Pixel (Meta)",
        purpose: "Guarda o clique em um anúncio do Facebook ou Instagram para atribuir a compra à campanha.",
        duration: ADS_COOKIE_DURATION_LABEL
      }
    );
  }

  if (items.length > 0) {
    items.push({
      name: "baseforma-ad-clicks",
      type: "Armazenamento local",
      purpose: "Guarda identificadores de clique do Google ou da Meta para registrar a origem da compra no pedido, inclusive quando o Pix é aprovado depois.",
      duration: "90 dias ou até revogar a escolha"
    });
    items.push({
      name: "baseforma-ads-purchases",
      type: "Armazenamento local",
      purpose: "Guarda os números de pedido já informados às plataformas de anúncio para não contar a mesma compra duas vezes.",
      duration: "Até revogar a escolha ou limpar o navegador"
    });
  }

  return items;
}

export default function PrivacyPage() {
  const cartRecoveryRetentionDays = getCartRecoveryRetentionDays();
  const measurementId = getConfiguredMeasurementId();
  const adsTags = getConfiguredAdsTags();
  const adsItems = getAdsItems(adsTags);
  const adsVendors = [adsTags.googleAdsId && "Google Ads (Google)", adsTags.metaPixelId && "Meta Pixel (Meta, Facebook e Instagram)"]
    .filter(Boolean)
    .join(" e ");
  const optionalItems = [...getOptionalItems(measurementId), ...adsItems];

  return (
    <div className="privacy-page">
      <section className="page-panel privacy-hero">
        <p className="eyebrow">Privacidade</p>
        <h1>Privacidade, dados pessoais e cookies</h1>
        <p>
          Aqui explicamos quais dados pessoais usamos para vender e entregar seu pedido, com quem
          eles são compartilhados, quais são seus direitos e quais cookies o site usa.
        </p>
        <p className="privacy-hero__updated">
          Atualizado em <time dateTime={lastUpdated.date}>{lastUpdated.label}</time>.
        </p>
        <nav className="privacy-jump" aria-label="Nesta página">
          <a href="#dados-pessoais">Dados pessoais</a>
          <a href="#seus-direitos">Seus direitos</a>
          <a href="#cookies">Cookies</a>
        </nav>
        <CookiePreferencesButton className="button button-secondary privacy-hero__cookies" />
      </section>

      <section
        id="dados-pessoais"
        className="page-panel privacy-section"
        aria-labelledby="controller-title"
      >
        <div>
          <p className="eyebrow">Dados pessoais</p>
          <h2 id="controller-title">Quem cuida dos seus dados</h2>
        </div>
        <div className="privacy-copy">
          <p>
            A empresa abaixo é a controladora. Ela decide como usar os dados pessoais tratados
            neste site, nos termos da Lei Geral de Proteção de Dados (LGPD).
          </p>
          <div className="privacy-identity">
            <LegalSupplierIdentity />
          </div>
          <p>
            Para qualquer assunto sobre seus dados, escreva para{" "}
            <a href={buildMailtoUrl(company.supportEmail, "Privacidade e dados pessoais")}>
              {company.supportEmail}
            </a>
            .
          </p>
        </div>
      </section>

      <section className="page-panel privacy-section" aria-labelledby="data-use-title">
        <div>
          <p className="eyebrow">Dados pessoais</p>
          <h2 id="data-use-title">Quais dados usamos e para quê</h2>
        </div>
        <div className="privacy-copy">
          <dl className="privacy-data-list">
            {personalData.map((item) => (
              <div key={item.data}>
                <dt>{item.data}</dt>
                <dd>{item.purpose}</dd>
              </div>
            ))}
          </dl>
          <p>A LGPD permite o uso desses dados pelas bases legais abaixo.</p>
          <ul className="privacy-list">
            {legalBases.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="page-panel privacy-section" aria-labelledby="sharing-title">
        <div>
          <p className="eyebrow">Dados pessoais</p>
          <h2 id="sharing-title">Com quem compartilhamos</h2>
        </div>
        <div className="privacy-copy">
          <ul className="privacy-list">
            {sharedWith.map((item) => (
              <li key={item.name}>
                <strong>{item.name}.</strong> {item.detail}
              </li>
            ))}
          </ul>
          <p>
            Alguns desses serviços podem processar ou armazenar dados fora do Brasil. Você pode
            pedir informações sobre transferências internacionais pelo nosso e-mail de atendimento.
          </p>
        </div>
      </section>

      <section className="page-panel privacy-section" aria-labelledby="retention-title">
        <div>
          <p className="eyebrow">Dados pessoais</p>
          <h2 id="retention-title">Por quanto tempo guardamos</h2>
        </div>
        <div className="privacy-copy">
          <p>
            Guardamos os dados do pedido e da nota fiscal para cumprir as obrigações fiscais e de
            defesa do consumidor e tratar trocas, garantia e dúvidas sobre a compra.
          </p>
          <p>
            O sistema usa {cartRecoveryRetentionDays} dias desde a última atualização como prazo
            para limpar registros de recuperação de carrinho. O sistema faz essa limpeza quando
            salva um carrinho.
          </p>
          <p>
            A tabela de cookies informa quando a sessão ou a preferência no navegador expira.
            Os registros da conta e do pedido ficam no servidor.
          </p>
        </div>
      </section>

      <section
        id="seus-direitos"
        className="page-panel privacy-section"
        aria-labelledby="rights-title"
      >
        <div>
          <p className="eyebrow">Seus direitos</p>
          <h2 id="rights-title">O que você pode pedir</h2>
        </div>
        <div className="privacy-copy">
          <p>A LGPD permite fazer os pedidos abaixo.</p>
          <ul className="privacy-list">
            {rights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>
            Para fazer qualquer pedido, envie um e-mail para{" "}
            <a href={buildMailtoUrl(company.supportEmail, "Privacidade e dados pessoais")}>
              {company.supportEmail}
            </a>{" "}
            explicando o que você quer. Se o pedido tiver relação com uma compra, informe o e-mail
            usado nela. Podemos confirmar sua identidade antes de fornecer ou alterar dados. A lei
            pode exigir que guardemos alguns dados, como os da nota fiscal, mesmo após um pedido
            de exclusão.
          </p>
          <p>
            As condições da compra estão em <Link href="/termos">condições de venda</Link>.
          </p>
        </div>
      </section>

      <section id="cookies" className="page-panel privacy-section" aria-labelledby="cookies-title">
        <div>
          <p className="eyebrow">Cookies</p>
          <h2 id="cookies-title">Cookies e tecnologias semelhantes</h2>
        </div>
        <div className="privacy-copy">
          <p>
            As próximas seções mostram o que o site guarda no seu navegador, para quê e por quanto
            tempo. Os cookies necessários fazem o carrinho, a conta e o pedido funcionarem; os
            opcionais só são usados se você permitir, em “Preferências de cookies”.
          </p>
        </div>
      </section>

      {adsItems.length > 0 && (
        <section className="page-panel privacy-section" aria-labelledby="ads-use-title">
          <div>
            <p className="eyebrow">Cookies opcionais</p>
            <h2 id="ads-use-title">Publicidade</h2>
          </div>
          <div className="privacy-copy">
            <p>
              A Baseforma anuncia no Google e nas redes da Meta. Com a sua permissão na categoria
              “Publicidade”, usamos {adsVendors} para saber quais anúncios trouxeram visitas e
              compras e para mostrar anúncios a quem já visitou o site. Essas tags só são
              carregadas depois do aceite dessa categoria, separada da medição de audiência.
            </p>
            <p>
              Enviamos às plataformas a página visitada (os identificadores de pagamento do
              retorno do checkout são removidos do endereço antes), os produtos vistos ou
              adicionados ao carrinho e o valor e o número público do pedido quando a compra é
              aprovada. Nome, e-mail, CPF/CNPJ, telefone e endereço não são enviados, e a
              correspondência avançada de dados está desligada. A área do cliente, a área
              administrativa e o modo demonstração não carregam essas tags.
            </p>
            <p>
              Ao revogar a escolha no rodapé, as tags param de enviar dados nesta navegação e os
              cookies de publicidade deste site são apagados. Google e Meta tratam os dados
              recebidos conforme as próprias políticas de privacidade, inclusive com possível
              transferência internacional.
            </p>
          </div>
        </section>
      )}

      {measurementId ? (
        <section className="page-panel privacy-section" aria-labelledby="current-use-title">
          <div>
            <p className="eyebrow">Cookies opcionais</p>
            <h2 id="current-use-title">
              {adsItems.length > 0 ? "Medição de visitas" : "Medição de visitas, sem publicidade"}
            </h2>
          </div>
          <div className="privacy-copy">
            <p>
              Com a sua permissão, usamos o Google Analytics 4, do Google, para entender de
              forma agregada quais páginas são visitadas e como o carrinho e as compras
              evoluem. O script só carrega depois que você aceita a categoria “Medição”.
            </p>
            <p>
              {adsItems.length > 0
                ? "O Google Analytics não usa Google Signals nem compartilha dados para anúncios; a publicidade tem tags e aceite próprios, descritos acima."
                : "Não usamos anúncios, pixels de publicidade, Google Signals nem compartilhamento de dados para anúncios."}{" "}
              Nome, e-mail, CPF/CNPJ, telefone e endereço não são enviados ao Google, e
              parâmetros de endereço das páginas que possam identificar pedidos ou acessos são
              removidos antes do envio. A área administrativa e o modo demonstração não são
              medidos.
            </p>
            <p>
              Ao revogar a escolha no rodapé, a medição é interrompida nesta navegação e os
              cookies do Google Analytics são apagados. O Google trata esses dados conforme a
              própria política de privacidade, inclusive com possível transferência
              internacional.
            </p>
          </div>
        </section>
      ) : adsItems.length === 0 && (
        <section className="page-panel privacy-section" aria-labelledby="current-use-title">
          <div>
            <p className="eyebrow">Cookies opcionais</p>
            <h2 id="current-use-title">Sem publicidade ou medição de visitas</h2>
          </div>
          <div className="privacy-copy">
            <p>
              Hoje o site não usa anúncios, pixels, ferramentas de medição de visitas, vídeos
              incorporados nem mapas de calor. Os dados estruturados para buscadores (JSON-LD) são
              texto fixo e não guardam nada no navegador.
            </p>
            <p>
              Por isso, recusar os opcionais não tira nenhuma função do site, e aceitar também não
              inicia nenhuma coleta extra hoje. Se uma ferramenta opcional for adicionada, ela
              entra nesta lista e o site pede sua escolha de novo antes de carregá-la.
            </p>
          </div>
        </section>
      )}

      <section className="page-panel privacy-section" aria-labelledby="inventory-title">
        <div>
          <p className="eyebrow">Lista completa</p>
          <h2 id="inventory-title">Cookies necessários</h2>
        </div>
        <div className="privacy-table-wrap">
          <table className="privacy-table">
            <caption className="sr-only">Cookies e armazenamentos usados pela Baseforma</caption>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Tipo</th>
                <th scope="col">Finalidade</th>
                <th scope="col">Duração</th>
              </tr>
            </thead>
            <tbody>
              {storageItems.map((item) => (
                <tr key={item.name}>
                  <th scope="row" data-label="Nome"><code>{item.name}</code></th>
                  <td data-label="Tipo">{item.type}</td>
                  <td data-label="Finalidade">{item.purpose}</td>
                  <td data-label="Duração">{item.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {optionalItems.length > 0 && (
        <section className="page-panel privacy-section" aria-labelledby="optional-inventory-title">
          <div>
            <p className="eyebrow">Lista completa</p>
            <h2 id="optional-inventory-title">Cookies opcionais</h2>
          </div>
          <div className="privacy-table-wrap">
            <table className="privacy-table">
              <caption className="sr-only">
                Cookies e armazenamentos opcionais, criados somente após o aceite
              </caption>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Finalidade</th>
                  <th scope="col">Duração</th>
                </tr>
              </thead>
              <tbody>
                {optionalItems.map((item) => (
                  <tr key={item.name}>
                    <th scope="row" data-label="Nome"><code>{item.name}</code></th>
                    <td data-label="Tipo">{item.type}</td>
                    <td data-label="Finalidade">{item.purpose}</td>
                    <td data-label="Duração">{item.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="page-panel privacy-section" aria-labelledby="attribution-title">
        <div>
          <p className="eyebrow">Pedidos</p>
          <h2 id="attribution-title">Origem da visita registrada no pedido</h2>
        </div>
        <div className="privacy-copy">
          <p>
            Para saber quais campanhas e canais trazem vendas, guardamos no navegador os
            parâmetros de campanha do link (UTM), a página de entrada e o site de origem. Isso
            acontece mesmo se você recusar os cookies opcionais. Ao comprar, essas informações
            ficam vinculadas ao pedido para medição interna, com base no legítimo interesse.
          </p>
          <p>
            Com a categoria “Publicidade” aceita, o pedido também guarda o identificador do clique
            no anúncio do Google ou da Meta. Podemos usar o identificador do Google para informar
            ao Google Ads compras aprovadas depois, como as pagas por Pix. Com a “Medição” aceita,
            o pedido também guarda o identificador pseudônimo do Google Analytics. Revogar a
            escolha impede novos registros desse tipo. A revogação não apaga os dados já gravados
            em pedidos anteriores.
          </p>
        </div>
      </section>

      <section className="page-panel privacy-section" aria-labelledby="choices-title">
        <div>
          <p className="eyebrow">Sua escolha</p>
          <h2 id="choices-title">Como mudar sua escolha</h2>
        </div>
        <div className="privacy-copy">
          <p>
            Use “Preferências de cookies” no rodapé a qualquer momento. A opção “Recusar
            opcionais” mantém apenas as tecnologias necessárias listadas acima
            {adsItems.length > 0
              ? "; “Escolher por finalidade” permite aceitar a medição e a publicidade separadamente"
              : ""}
            . A escolha expira em 180 dias para que o site possa apresentá-la novamente.
          </p>
          <p>
            Apagar os dados deste site nas configurações do navegador também remove o carrinho e
            a preferência salva. Cookies HttpOnly de sessão podem ser encerrados pelo logout ou
            pelo fim do prazo indicado.
          </p>
        </div>
      </section>

      <section className="page-panel privacy-section" aria-labelledby="services-title">
        <div>
          <p className="eyebrow">Serviços externos</p>
          <h2 id="services-title">Serviços usados para atender sua compra</h2>
        </div>
        <div className="privacy-copy">
          <p>
            O checkout do Mercado Pago abre quando você escolhe pagar. Na página de pagamento,
            valem as políticas de privacidade e cookies do Mercado Pago.
          </p>
        </div>
      </section>

      <section className="page-panel privacy-section" aria-labelledby="contact-title">
        <div>
          <p className="eyebrow">Contato</p>
          <h2 id="contact-title">Dúvidas sobre seus dados</h2>
        </div>
        <div className="privacy-copy">
          <p>
            Para dúvidas ou pedidos sobre seus dados pessoais (acesso, correção, exclusão e os
            demais direitos listados acima), escreva para o nosso atendimento. A resposta depende
            dos dados envolvidos e das obrigações legais que se aplicam a eles.
          </p>
          <p>
            <a href={buildMailtoUrl(company.supportEmail, "Privacidade e dados pessoais")}>
              {company.supportEmail}
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}

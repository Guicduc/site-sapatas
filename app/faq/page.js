import Link from "next/link";

import { StructuredData } from "@/components/structured-data";
import { getCatalogGuideHref, getFamilyLink } from "@/lib/catalog-guide";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";

const faqSections = [
  {
    id: "medidas",
    eyebrow: "Antes de configurar",
    title: "Medidas e compatibilidade",
    items: [
      {
        question: "Ponteira e sapata são a mesma coisa?",
        answer:
          "No comércio os nomes se misturam. Aqui, ponteira é a peça que encaixa dentro do tubo (redondo, metalon, oblongo ou a ponteira bola) e sapata é o apoio que fica sob um pé plano, colado, com pino ou com parafuso. A sapata U abraça por fora o tubo da base trenó.",
        links: [
          getFamilyLink("sapata-esferica", "Ponteira bola"),
          { href: getCatalogGuideHref("pe-plano"), label: "Sapatas para pé plano" },
          getFamilyLink("sapata-u")
        ]
      },
      {
        question: "Como escolho o produto certo?",
        answer:
          "Comece pelo ponto de instalação: dentro de um tubo de ponta aberta (redondo, quadrado ou oblongo), sob um pé plano ou por fora do tubo que apoia no piso. Depois escolha o formato e informe as medidas reais da peça.",
        links: [
          { href: getCatalogGuideHref(), label: "Escolher por tipo de pé, tubo ou encaixe" }
        ]
      },
      {
        question: "Perdi a ponteira da cadeira. Como descubro a medida?",
        answer:
          "Meça o pé que ficou sem a peça. Se for um tubo aberto, meça o diâmetro externo ou os dois lados por fora. Na borda, meça a espessura de uma só parede com um paquímetro. Se for um pé plano, meça a face que toca o piso e veja como a sapata está presa nos outros pés.",
        links: [
          getFamilyLink("sapata-tubo-redondo"),
          getFamilyLink("sapata-tubo-quadrado"),
          getFamilyLink("sapata-tubo-oblongo"),
          { href: getCatalogGuideHref("pe-plano"), label: "Sapatas para pé plano" }
        ]
      },
      {
        question: "A ponteira fica solta ou não entra. O que devo conferir?",
        answer:
          "Confira a espessura da parede e procure amassados ou rebarbas na abertura. Dois tubos de 20 mm por fora podem ter vãos diferentes. Com parede de 1 mm, o vão é de 18 mm. Com parede de 1,5 mm, cai para 17 mm. No configurador, informe a medida externa e a parede.",
        link: { href: "/medidas#vao-interno", label: "Calcular o vão interno do tubo" }
      },
      {
        question: "Qual a diferença entre ponteira interna e externa?",
        answer:
          "A ponteira interna entra no tubo e a externa veste o tubo por fora. A Baseforma fabrica ponteiras internas, feitas para a medida externa e a parede do seu tubo.",
        links: [
          getFamilyLink("sapata-tubo-redondo", "Tubo redondo"),
          getFamilyLink("sapata-tubo-quadrado", "Metalon"),
          getFamilyLink("sapata-tubo-oblongo", "Tubo oblongo")
        ]
      },
      {
        question: "Qual é o limite de medida?",
        answer:
          "Até 150 mm na maioria dos produtos. A ponteira bola atende tubos de 20 a 75 mm e a sapata U, tubos de 5 a 60 mm. Pedidos fora dessas faixas entram como projeto especial.",
        links: [
          getFamilyLink("sapata-esferica"),
          getFamilyLink("sapata-u"),
          { href: "/projeto-especial", label: "Projeto especial" }
        ]
      },
      {
        question: "Preciso enviar desenho técnico?",
        answer:
          "Não. Na maioria dos casos, as medidas do configurador bastam. Se o encaixe for diferente, precisar ser muito justo ou a peça tiver um formato especial, mande fotos e medidas pelo projeto especial."
      }
    ]
  },
  {
    id: "compra",
    eyebrow: "Pedido e pagamento",
    title: "Compra, preço e pagamento",
    items: [
      {
        question: "Existe quantidade mínima?",
        answer:
          "Não. Você pode comprar a partir de 1 unidade. Em quantidades maiores, o preço por unidade e o prazo podem mudar, e o configurador mostra os dois na hora."
      },
      {
        question: "Como comprar ponteiras em lote para uma fábrica de móveis ou serralheria?",
        answer:
          "Para modelos do catálogo, escolha as medidas e a quantidade no configurador. Ele mostra o preço e o prazo de produção, que pode passar de 7 dias úteis em lotes grandes. Para fornecimento recorrente ou encaixes fora do catálogo, solicite um orçamento com as medidas, a quantidade por modelo e a frequência dos pedidos.",
        link: { href: "/projeto-especial", label: "Pedir orçamento de ponteiras sob medida" }
      },
      {
        question: "Quais formas de pagamento estão disponíveis?",
        answer:
          "Pix, cartão de crédito ou boleto, pelo Mercado Pago. Depois de conferir o carrinho e criar o pedido, você segue para a página segura do Mercado Pago e escolhe a forma de pagamento. A produção começa quando o pagamento é aprovado; no boleto, isso leva o tempo da compensação."
      },
      {
        question: "O pedido já sai com nota fiscal?",
        answer:
          "Sim. A nota fiscal eletrônica é emitida depois que o pagamento é aprovado, com os dados informados no pedido, antes do envio. Por isso pedimos CPF ou CNPJ no carrinho: com dados errados, a nota precisa ser corrigida e o envio atrasa."
      }
    ]
  },
  {
    id: "prazo",
    eyebrow: "Produção e entrega",
    title: "Prazo e entrega",
    items: [
      {
        question: "Qual é o prazo de produção?",
        answer:
          "Até 7 dias úteis após a aprovação do pagamento. Em lotes grandes, o prazo considera o tempo de impressão de todas as peças e pode passar de 7 dias; ele aparece no configurador e no carrinho. Projetos especiais levam mais tempo porque a peça precisa ser avaliada antes."
      },
      {
        question: "Quando a produção começa?",
        answer:
          "O pedido entra em produção logo após a aprovação do pagamento."
      },
      {
        question: "Como o frete é calculado?",
        answer:
          "Informe o CEP no carrinho para ver o valor do frete e a entrega estimada, que soma o prazo de produção e o prazo de transporte em dias úteis. O cálculo considera o destino e os itens configurados antes da criação do pedido."
      }
    ]
  },
  {
    id: "material",
    eyebrow: "Material",
    title: "Material e acabamento",
    items: [
      {
        question: "TPU é plástico ou borracha?",
        answer:
          "Fica entre os dois. O TPU é flexível como borracha, o que ajuda a peça a firmar no tubo e a proteger o piso, mas é moldado com calor como um plástico. É isso que permite imprimir cada ponteira e sapata em 3D na medida exata do pedido."
      },
      {
        question: "A cadeira está riscando o piso. Trocar a ponteira ajuda?",
        answer:
          "Vire a cadeira e confira os pontos de contato com o chão. Remova areia ou pedrinhas presas no apoio. Se o metal estiver exposto ou a peça tiver rachado, substitua a ponteira. Confira a altura dos outros apoios para a cadeira ficar estável."
      },
      {
        question: "Quais cores estão disponíveis?",
        answer: "Preto, branco, cinza e marrom. O preto é a cor padrão."
      },
      {
        question: "O material serve para área interna e externa?",
        answer:
          "Pode, mas depende do peso sobre a peça, do tipo de piso e de quanto ela fica exposta ao tempo. Se o uso for pesado ou ao ar livre, conte o caso no projeto especial."
      },
      {
        question: "Quando devo abrir um projeto especial?",
        answer:
          "Quando a medida passa da faixa do configurador, o formato não existe no catálogo ou a peça vai aguentar muito peso, ficar exposta ao tempo ou precisa de encaixe muito preciso."
      }
    ]
  },
  {
    id: "pos-compra",
    eyebrow: "Depois da compra",
    title: "Cancelamento, devolução e garantia",
    description:
      "Peças sob medida também têm direito de arrependimento. As regras completas estão em Condições de venda e em Trocas e devoluções.",
    items: [
      {
        question: "Posso cancelar o pedido?",
        answer:
          "Sem custo enquanto o pagamento não for aprovado. Depois da aprovação a produção começa e a peça passa a ser feita para o seu pedido, então o cancelamento antes da expedição depende do estágio da produção. Peça por e-mail o quanto antes, com o número do pedido.",
        link: { href: "/trocas", label: "Ver política de cancelamento" }
      },
      {
        question: "Posso devolver se eu desistir da compra?",
        answer:
          "Sim. Por ser compra a distância, você tem 7 dias corridos após o recebimento para desistir sem justificar, inclusive em itens configurados sob medida. Depois que recebemos as peças de volta, o valor dos itens devolvidos é reembolsado pelo mesmo meio de pagamento. As instruções de envio estão em Trocas e devoluções.",
        link: { href: "/trocas", label: "Como solicitar a devolução" }
      },
      {
        question: "E se a peça chegar diferente ou com defeito?",
        answer:
          "Se a peça não corresponder ao pedido, a troca é feita sem custo. Para vício aparente, o prazo de reclamação é de 90 dias após o recebimento e a Baseforma tem até 30 dias para sanar o problema. Peça diferente do esperado por medida informada errada não é defeito, mas ainda cabe no prazo de 7 dias.",
        link: { href: "/trocas", label: "Trocas e devoluções" }
      }
    ]
  }
];

export const metadata = buildPageMetadata(pageSeo.faq);

export default function FaqPage() {
  const mainEntity = faqSections.flatMap((section) =>
    section.items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer
      }
    }))
  );

  return (
    <>
      <StructuredData
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity
        }}
      />

      <section className="faq-hero" aria-labelledby="faq-title">
        <div className="faq-hero__copy">
          <p className="eyebrow">Perguntas frequentes</p>
          <h1 id="faq-title">Perguntas frequentes sobre ponteiras e sapatas</h1>
          <p className="lead">
            Como medir o tubo, a diferença entre ponteira interna e externa, pagamento, prazo,
            frete e material. Se a peça que você precisa não estiver no catálogo, veja quando
            pedir um projeto especial.
          </p>
        </div>

        <nav className="faq-topic-nav" aria-label="Assuntos da FAQ">
          <p className="eyebrow">Encontre por assunto</p>
          <div className="faq-topic-nav__links">
            {faqSections.map((section, index) => (
              <a key={section.id} href={`#${section.id}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{section.title}</strong>
                <span aria-hidden="true">↓</span>
              </a>
            ))}
          </div>
        </nav>
      </section>

      <section className="faq-layout">
        <div className="faq-content">
          {faqSections.map((section, sectionIndex) => (
            <article key={section.title} id={section.id} className="faq-section">
              <div className="faq-section__heading">
                <div className="faq-section__label">
                  <span>{String(sectionIndex + 1).padStart(2, "0")}</span>
                  <p className="eyebrow">{section.eyebrow}</p>
                </div>
                <h2>{section.title}</h2>
                {section.description ? (
                  <p className="faq-section__description">{section.description}</p>
                ) : null}
              </div>
              <div className="faq-stack">
                {section.items.map((item, index) => (
                  <details key={item.question} open={sectionIndex === 0 && index === 0}>
                    <summary>{item.question}</summary>
                    <p>{item.answer}</p>
                    {item.link ? (
                      <Link className="faq-routing__link" href={item.link.href}>
                        {item.link.label}
                      </Link>
                    ) : null}
                    {item.links ? (
                      <ul className="faq-related-links" aria-label="Modelos citados">
                        {item.links.map((link) => (
                          <li key={link.href}>
                            <Link href={link.href}>{link.label}</Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </details>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="cta-banner faq-cta">
        <div>
          <p className="eyebrow">Próximo passo</p>
          <h2>Não encontrou a peça que precisa?</h2>
          <p>
            Configure uma peça do catálogo ou mande as medidas e fotos do que você precisa para
            avaliarmos uma peça especial.
          </p>
        </div>
        <div className="action-row">
          <Link className="button button-primary" href="/catalogo">
            Configurar agora
          </Link>
          <Link className="button button-secondary" href="/projeto-especial">
            Pedir projeto especial
          </Link>
        </div>
      </section>
    </>
  );
}

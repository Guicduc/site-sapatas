import Link from "next/link";

import { LegalSupplierIdentity } from "@/components/legal-supplier-identity";
import { buildMailtoUrl } from "@/lib/format";
import { company } from "@/lib/site-data";
import { buildPageMetadata } from "@/lib/page-metadata";

export const metadata = buildPageMetadata({
  title: "Condições de venda",
  description:
    "Condições gerais de venda da Baseforma: identificação do fornecedor, pedido, pagamento, prazos, nota fiscal, cancelamento e garantia.",
  path: "/termos"
});

const lastUpdated = "20 de agosto de 2026";

export default function TermsPage() {
  return (
    <div className="legal-page">
      <section className="page-panel legal-hero">
        <p className="eyebrow">Condições de venda</p>
        <h1>Como funciona a compra na Baseforma</h1>
        <p>
          Este documento reúne as condições da venda a distância feita neste site: quem vende, o
          que é vendido, como o pedido é formado, como o pagamento é processado, quais prazos se
          aplicam e quais direitos você tem depois da compra.
        </p>
        <p className="legal-hero__updated">Atualizado em {lastUpdated}.</p>
      </section>

      <section className="page-panel legal-section" aria-labelledby="supplier-title">
        <div>
          <p className="eyebrow">Quem vende</p>
          <h2 id="supplier-title">Identificação do fornecedor</h2>
        </div>
        <div className="legal-copy">
          <LegalSupplierIdentity />
          <p>
            O atendimento é feito por e-mail. Use o mesmo endereço para dúvidas antes da compra,
            acompanhamento de pedido, troca, devolução ou reclamação.
          </p>
        </div>
      </section>

      <section className="page-panel legal-section" aria-labelledby="products-title">
        <div>
          <p className="eyebrow">O que é vendido</p>
          <h2 id="products-title">Produtos configurados sob demanda</h2>
        </div>
        <div className="legal-copy">
          <p>
            A Baseforma vende ponteiras e sapatas sob medida para pés de móveis, fabricadas em TPU
            por impressão 3D. As peças são produzidas sob encomenda com as medidas que você informa
            no configurador, dentro das faixas de medida de cada modelo.
          </p>
          <p>
            Não há estoque de peça pronta: cada pedido é fabricado depois da aprovação do
            pagamento. Medidas fora da faixa do configurador, formatos que não estão no catálogo ou
            peças que precisam aguentar muito peso ou ter encaixe muito preciso são tratados como{" "}
            <Link href="/projeto-especial">projeto especial</Link>, com avaliação própria.
          </p>
          <p>
            As medidas informadas no configurador são de sua responsabilidade. O site valida se
            elas estão dentro da faixa aceita, mas não verifica se correspondem ao móvel ou ao tubo
            que receberá a peça. Em caso de dúvida na medição, fale com o atendimento antes de
            fechar o pedido.
          </p>
        </div>
      </section>

      <section className="page-panel legal-section" aria-labelledby="order-title">
        <div>
          <p className="eyebrow">Pedido</p>
          <h2 id="order-title">Formação e confirmação do pedido</h2>
        </div>
        <div className="legal-copy">
          <ol>
            <li>Você configura o item, escolhe a quantidade e adiciona ao carrinho.</li>
            <li>
              No carrinho, você informa nome, e-mail, telefone, CPF ou CNPJ e endereço de entrega. O
              CPF/CNPJ é obrigatório porque a nota fiscal eletrônica exige o documento do
              destinatário.
            </li>
            <li>
              Ao criar o pedido, o site confere de novo os itens, o cupom, o frete e o total. O
              pedido é registrado com esses valores e recebe um número próprio.
            </li>
            <li>
              Só depois disso você segue para o pagamento, que é gerado exatamente para o total
              registrado no pedido.
            </li>
          </ol>
          <p>
            O contrato de compra se completa com a aprovação do pagamento. Até lá, o pedido fica
            aguardando pagamento e pode ser abandonado sem custo.
          </p>
          <p>
            Você acompanha o pedido em <Link href="/conta">Minha conta</Link>, informando o e-mail
            usado na compra e o código enviado para esse endereço.
          </p>
        </div>
      </section>

      <section className="page-panel legal-section" aria-labelledby="prices-title">
        <div>
          <p className="eyebrow">Preço e pagamento</p>
          <h2 id="prices-title">Valores, meios de pagamento e nota fiscal</h2>
        </div>
        <div className="legal-copy">
          <p>
            Os preços são em reais, já incluem os tributos aplicáveis e não incluem o frete, que é
            calculado à parte no carrinho. Preços e prazos podem mudar a qualquer momento, mas a
            alteração não afeta pedidos já pagos.
          </p>
          <p>
            O pagamento é processado pelo Mercado Pago. Os meios disponíveis, o número de parcelas
            e eventuais acréscimos são os oferecidos por aquela plataforma no momento da compra. A
            Baseforma não recebe nem armazena os dados do seu cartão.
          </p>
          <p>
            Cupons de desconto valem conforme as regras informadas no próprio carrinho, incluindo
            valor mínimo e limite de desconto, e não são cumulativos entre si.
          </p>
          <p>
            A nota fiscal eletrônica é emitida após a aprovação do pagamento e antes do envio, com
            os dados informados no pedido. Confira nome, CPF/CNPJ e endereço antes de finalizar:
            dados incorretos atrasam a emissão e podem exigir correção antes do envio.
          </p>
        </div>
      </section>

      <section className="page-panel legal-section" aria-labelledby="delivery-title">
        <div>
          <p className="eyebrow">Prazos</p>
          <h2 id="delivery-title">Produção, frete e entrega</h2>
        </div>
        <div className="legal-copy">
          <p>
            O prazo total é a soma do prazo de produção com o prazo de transporte, ambos em dias
            úteis. A produção começa após a aprovação do pagamento e leva até 7 dias úteis; quando
            a quantidade pedida exige mais tempo de impressão, o prazo aumenta na mesma proporção.
            O prazo de produção aparece no produto configurado e no carrinho, e o prazo total
            fica registrado no pedido.
          </p>
          <p>
            O carrinho calcula ou estima o frete a partir do endereço e dos itens configurados. O
            serviço, o valor, o prazo estimado e eventual frete gratuito aparecem no resumo antes
            da criação do pedido. A Baseforma confere a postagem antes de enviar, e o valor cobrado
            no pagamento é o total registrado no pedido.
          </p>
          <p>
            Quando o pedido é enviado, você recebe um e-mail com os dados do envio e o código de
            rastreio, se houver. Atrasos causados pela transportadora, endereço
            incorreto ou ausência no recebimento não estão sob controle da Baseforma, mas o
            atendimento ajuda a localizar o pacote.
          </p>
        </div>
      </section>

      <section className="page-panel legal-section" aria-labelledby="cancel-title">
        <div>
          <p className="eyebrow">Depois da compra</p>
          <h2 id="cancel-title">Cancelamento, arrependimento e garantia</h2>
        </div>
        <div className="legal-copy">
          <p>
            Você pode cancelar o pedido sem custo enquanto o pagamento não tiver sido aprovado.
            Depois da aprovação, o cancelamento antes do envio depende do estágio da produção,
            já que a peça é fabricada especificamente para o seu pedido; peça o cancelamento por
            e-mail o quanto antes, informando o número do pedido.
          </p>
          <p>
            Como esta é uma compra feita fora de estabelecimento comercial, você tem direito de
            arrependimento em até 7 dias corridos contados do recebimento, conforme o art. 49 do
            Código de Defesa do Consumidor, mesmo em itens configurados sob medida.
          </p>
          <p>
            A garantia legal contra vício do produto é de 90 dias contados do recebimento, conforme
            o art. 26, II do Código de Defesa do Consumidor.
          </p>
          <p>
            Os prazos, os procedimentos e a forma de reembolso estão detalhados na página de{" "}
            <Link href="/trocas">trocas e devoluções</Link>.
          </p>
        </div>
      </section>

      <section className="page-panel legal-section" aria-labelledby="general-title">
        <div>
          <p className="eyebrow">Gerais</p>
          <h2 id="general-title">Dados, legislação e atualizações</h2>
        </div>
        <div className="legal-copy">
          <p>
            O tratamento de dados pessoais e o uso de cookies estão descritos em{" "}
            <Link href="/privacidade">privacidade e cookies</Link>. Os dados informados no checkout
            são usados para produzir, faturar, entregar e dar suporte ao pedido.
          </p>
          <p>
            Estas condições são regidas pela legislação brasileira, em especial a Lei 8.078/1990
            (Código de Defesa do Consumidor) e o Decreto 7.962/2013.
          </p>
          <p>
            A Baseforma pode atualizar este documento para refletir mudanças na operação. A versão
            aplicável a um pedido é a que estava publicada quando ele foi feito, e a data de
            atualização aparece no topo desta página.
          </p>
          <p>
            Dúvidas sobre estas condições:{" "}
            <a href={buildMailtoUrl(company.supportEmail, "Condições de venda")}>
              {company.supportEmail}
            </a>
            .
          </p>
        </div>
      </section>
    </div>
  );
}

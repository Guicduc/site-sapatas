import Link from "next/link";

import { AdminAccessRequired } from "@/components/admin-access-required";
import { CopyValue } from "@/components/admin-copy";
import { AdminTopBar } from "@/components/admin-top-bar";
import { adminHref, getAdminAccess } from "@/lib/admin-session";
import { buildAttributionCoverage, buildCampaignReport } from "@/lib/campaign-report";
import { formatCurrency } from "@/lib/format";
import { buildOrderAnalytics } from "@/lib/order-analytics";
import { listReportOrders } from "@/lib/admin-order-queries";
import { getStoreMode } from "@/lib/order-store";
import { getOrderStatusLabel, getPaymentStatusLabel } from "@/lib/order-status";
import { buildReportWindow, REPORT_TIME_ZONE } from "@/lib/report-window";

import "../admin.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Quantidade de pedidos mais recentes carregados; o historico do fim da pagina e limitado a ela.
const ORDERS_LOAD_LIMIT = 500;

export const metadata = {
  title: "Admin relatorios",
  description: "Relatorios comerciais basicos da operacao Baseforma."
};

export default async function AdminReportsPage() {
  const access = await getAdminAccess();

  if (!access.allowed) {
    return <AdminAccessRequired nextPath="/admin/relatorios" scope="os relatorios" />;
  }

  const orders = await listReportOrders({ limit: ORDERS_LOAD_LIMIT });
  // Uma unica janela (pedidos CRIADOS nos ultimos 30 dias-calendario de Brasilia) para
  // cartoes, status, movimento diario, origem das vendas e cobertura de atribuicao.
  const reportWindow = buildReportWindow({ now: new Date() });
  const analytics = buildOrderAnalytics(orders, { now: reportWindow.endsAt, window: reportWindow });
  const campaigns = buildCampaignReport(orders, { now: reportWindow.endsAt, window: reportWindow });
  const coverage = buildAttributionCoverage(orders, { now: reportWindow.endsAt, window: reportWindow });
  const current = analytics.current;
  const history = analytics.history;
  const windowLabel = `${formatDateKey(reportWindow.startDateKey)} a ${formatDateKey(reportWindow.endDateKey, true)}`;
  const maxDailyRevenue = Math.max(...analytics.daily.map((day) => day.totalBrl), 1);

  return (
    <div className="admin-ws">
      <AdminTopBar current="relatorios" />
    <section className="admin-shell admin-reports aw-reports">
      <div className="aw-head">
        <div className="aw-head__title">
          <h1>Relatórios comerciais</h1>
          <p>
            <span>Últimos {analytics.period.days} dias: pedidos criados de {windowLabel}</span> · {getStoreMode()} · horário de Brasília. Cartões, cobrança, operação, tipo de pedido, movimento diário e origem das vendas usam esta mesma janela; o histórico dos pedidos carregados fica no fim da página.
          </p>
        </div>
      </div>

      {orders.length === 0 ? (
        <article className="empty-cart">
          <h2>Nenhum pedido encontrado.</h2>
          <p>Os indicadores aparecem quando houver pedidos criados pelo configurador ou briefing especial.</p>
        </article>
      ) : (
        <>
          <section className="report-metric-grid" aria-label="Resumo comercial">
            <MetricCard label="Receita dos pedidos pagos" value={formatCurrency(current.summary.approvedRevenueBrl)} detail={`${current.summary.approvedOrdersCount} pagos de ${current.summary.ordersCount} criados · total com frete`} />
            <MetricCard label="Valor dos pedidos criados" value={formatCurrency(current.summary.totalBrl)} detail={`${current.summary.ordersCount} pedidos, incluindo pendentes e recusados`} />
            <MetricCard label="Ticket médio dos pedidos pagos" value={formatCurrency(current.summary.averageApprovedTicketBrl)} detail={`receita paga ÷ ${current.summary.approvedOrdersCount} pagos · ${current.summary.approvedItemsCount} unidades pagas`} />
            <MetricCard label="Frete menos desconto" value={formatCurrency(current.summary.shippingBrl - current.summary.discountBrl)} detail={`${formatCurrency(current.summary.shippingBrl)} frete, ${formatCurrency(current.summary.discountBrl)} desconto · pedidos criados`} />
          </section>

          <section className="report-split">
            <article className="surface-card report-panel">
              <div className="report-panel__heading">
                <div>
                  <p className="eyebrow">Pagamentos · pedidos criados na janela</p>
                  <h2>Status de cobrança</h2>
                </div>
                <span className="chip">{current.summary.pendingPaymentCount} pendentes</span>
              </div>
              <CountList
                items={current.paymentCounts}
                labelForKey={getPaymentStatusLabel}
                total={current.summary.ordersCount}
              />
            </article>

            <article className="surface-card report-panel">
              <div className="report-panel__heading">
                <div>
                  <p className="eyebrow">Operação · pedidos criados na janela</p>
                  <h2>Status de pedidos</h2>
                </div>
                <span className="chip">{current.summary.failedPaymentCount} falhas</span>
              </div>
              <CountList
                items={current.statusCounts}
                labelForKey={getOrderStatusLabel}
                total={current.summary.ordersCount}
              />
            </article>
          </section>

          <section className="report-split report-split--wide">
            <article className="surface-card report-panel">
              <div className="report-panel__heading">
                <div>
                  <p className="eyebrow">Últimos {analytics.period.days} dias · valor dos pedidos criados por dia</p>
                  <h2>Movimento diário</h2>
                </div>
                <strong><CopyValue label="total do período" value={formatCurrency(current.summary.totalBrl)} /></strong>
              </div>
              <div className="daily-report-list">
                {analytics.daily.length > 0 ? (
                  analytics.daily.map((day) => (
                    <div className="daily-report-row" key={day.date}>
                      <span>{formatDateKey(day.date)}</span>
                      <div aria-hidden="true">
                        <span style={{ "--bar-size": `${Math.max(4, (day.totalBrl / maxDailyRevenue) * 100)}%` }} />
                      </div>
                      <strong><CopyValue label={`valor de ${formatDateKey(day.date)}`} value={formatCurrency(day.totalBrl)} /></strong>
                      <small><CopyValue label={`pedidos de ${formatDateKey(day.date)}`} value={day.ordersCount}>{day.ordersCount} ped.</CopyValue></small>
                    </div>
                  ))
                ) : (
                  <p className="admin-note">Sem pedidos criados na janela.</p>
                )}
              </div>
            </article>

            <article className="surface-card report-panel">
              <div className="report-panel__heading">
                <div>
                  <p className="eyebrow">Pedidos criados na janela</p>
                  <h2>Tipo de pedido</h2>
                </div>
              </div>
              <CountList
                items={current.sourceCounts}
                labelForKey={formatSource}
                total={current.summary.ordersCount}
              />
            </article>
          </section>

          <article className="surface-card report-panel">
            <div className="report-panel__heading">
              <div>
                <p className="eyebrow">Últimos {campaigns.days} dias · {windowLabel}</p>
                <h2>Origem das vendas</h2>
              </div>
              <a className="chip" href="/api/admin/google-ads-conversions" download>
                Baixar conversões Google Ads (CSV)
              </a>
            </div>
            <p className="admin-note">
              Mesma janela dos cartões, por data de criação do pedido. A tabela inclui só pedidos
              do configurador e deixa de fora cancelados, recusados e expirados, por isso pode ter
              menos pedidos que os cartões acima. Última origem externa antes do pedido (utm ou
              site de referência). Valor aprovado = produtos menos desconto, sem frete, o mesmo
              enviado às plataformas. Pedidos da tabela com origem: {campaigns.attributedOrders};
              com clique de anúncio guardado (aceite de publicidade): {campaigns.ordersWithClick}.
              O CSV é outra janela: traz os pedidos pagos com gclid dos últimos 90 dias para
              Google Ads &gt; Metas &gt; Conversões &gt; Uploads.
            </p>
            <p className="eyebrow">Cobertura de atribuição · pedidos pagos criados de {windowLabel}</p>
            <section className="report-metric-grid" aria-label="Cobertura de atribuição dos pedidos pagos">
              <MetricCard label="Pedidos pagos" value={String(coverage.paidOrdersCount)} detail="configurador, sem briefing especial" />
              <MetricCard label="Com origem registrada" value={formatCoverage(coverage.withAttribution, coverage.paidOrdersCount)} detail="última origem externa gravada no pedido" />
              <MetricCard label="Com ID GA4 no pedido" value={formatCoverage(coverage.withGaClientId, coverage.paidOrdersCount)} detail="elegível para medição pelo servidor; não indica evento enviado ao GA4" />
              <MetricCard label="Com clique consentido" value={formatCoverage(coverage.withAdClick, coverage.paidOrdersCount)} detail="clique de anúncio guardado com aceite de publicidade" />
            </section>
            <p className="admin-note">
              Pedidos antigos, anteriores à gravação da origem, contam como pagos e sem origem. Só
              contagens: nenhum identificador é exibido.
            </p>
            {campaigns.rows.length > 0 ? (
              <div className="table-wrap">
                <table className="compact-report-table">
                  <thead>
                    <tr>
                      <th>Canal</th>
                      <th>Origem</th>
                      <th>Mídia</th>
                      <th>Campanha</th>
                      <th>Pedidos</th>
                      <th>Pagos</th>
                      <th>Valor aprovado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.rows.map((row) => (
                      <tr key={row.key}>
                        <td><CopyValue label="canal" value={row.channelLabel} fallback="-" /></td>
                        <td><CopyValue label="origem" value={row.source} fallback="-" /></td>
                        <td><CopyValue label="mídia" value={row.medium} fallback="-" /></td>
                        <td><CopyValue label="campanha" value={row.campaign} fallback="-" /></td>
                        <td><CopyValue label="pedidos" value={row.ordersCount} fallback="-" /></td>
                        <td><CopyValue label="pedidos pagos" value={row.approvedOrdersCount} fallback="-" /></td>
                        <td><strong><CopyValue label="valor aprovado" value={formatCurrency(row.approvedValueBrl)} fallback="-" /></strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="admin-note">Sem pedidos do configurador na janela.</p>
            )}
          </article>

          <article className="surface-card report-panel">
            <div className="report-panel__heading">
              <div>
                <p className="eyebrow">Lista compacta · independe da janela</p>
                <h2>Pedidos recentes</h2>
              </div>
              <span className="chip">Top {analytics.recentOrders.length}</span>
            </div>
            <div className="table-wrap">
              <table className="compact-report-table">
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Cliente</th>
                    <th>Data</th>
                    <th>Status</th>
                    <th>Pagamento</th>
                    <th>Produtos</th>
                    <th>Desconto</th>
                    <th>Frete</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <CopyValue label="número do pedido" value={order.orderNumber}>
                          <Link href={`${adminHref("/admin/pedidos")}#order-${encodeURIComponent(order.id)}`}>
                            {order.orderNumber}
                          </Link>
                        </CopyValue>
                      </td>
                      <td><CopyValue label="nome do cliente" value={order.customerName === "Cliente sem nome" ? "" : order.customerName} fallback="Cliente sem nome" /></td>
                      <td>
                        <CopyValue label="data do pedido" value={formatShortDate(order.createdAt)} />
                        {order.inWindow ? null : <small> · fora da janela</small>}
                      </td>
                      <td><CopyValue label="status do pedido" value={getOrderStatusLabel(order.status)} fallback="-" /></td>
                      <td><CopyValue label="status do pagamento" value={getPaymentStatusLabel(order.paymentStatus)} fallback="-" /></td>
                      <td><CopyValue label="valor dos produtos" value={formatCurrency(order.productsBrl)} fallback="-" /></td>
                      <td><CopyValue label="desconto" value={order.discountBrl > 0 ? `-${formatCurrency(order.discountBrl)}` : formatCurrency(0)} fallback="-" /></td>
                      <td><CopyValue label="frete" value={formatCurrency(order.shippingBrl)} fallback="-" /></td>
                      <td><strong><CopyValue label="total do pedido" value={formatCurrency(order.totalBrl)} fallback="-" /></strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="surface-card report-panel">
            <div className="report-panel__heading">
              <div>
                <p className="eyebrow">Histórico · independe da janela</p>
                <h2>Pedidos carregados</h2>
              </div>
              <span className="chip">{history.loadedOrdersCount} pedidos</span>
            </div>
            <p className="admin-note">
              Os {history.loadedOrdersCount} pedidos mais recentes carregados
              {history.oldestOrderAt ? `, criados de ${formatFullDate(history.oldestOrderAt)} a ${formatFullDate(history.newestOrderAt)}` : ""}.
              {history.loadedOrdersCount >= ORDERS_LOAD_LIMIT
                ? ` A página carrega no máximo ${ORDERS_LOAD_LIMIT} pedidos, então pedidos mais antigos podem ficar de fora.`
                : " Inclui todos os pedidos registrados."}
            </p>
            <section className="report-metric-grid" aria-label="Resumo do histórico carregado">
              <MetricCard label="Receita dos pedidos pagos" value={formatCurrency(history.summary.approvedRevenueBrl)} detail={`${history.summary.approvedOrdersCount} pagos de ${history.summary.ordersCount} carregados · total com frete`} />
              <MetricCard label="Valor dos pedidos criados" value={formatCurrency(history.summary.totalBrl)} detail={`${history.summary.ordersCount} pedidos, incluindo pendentes e recusados`} />
              <MetricCard label="Ticket médio dos pedidos pagos" value={formatCurrency(history.summary.averageApprovedTicketBrl)} detail={`receita paga ÷ ${history.summary.approvedOrdersCount} pagos · ${history.summary.approvedItemsCount} unidades pagas`} />
              <MetricCard label="Frete menos desconto" value={formatCurrency(history.summary.shippingBrl - history.summary.discountBrl)} detail={`${formatCurrency(history.summary.shippingBrl)} frete, ${formatCurrency(history.summary.discountBrl)} desconto · pedidos criados`} />
            </section>
            <section className="report-split">
              <div>
                <p className="eyebrow">Status de cobrança</p>
                <CountList
                  items={history.paymentCounts}
                  labelForKey={getPaymentStatusLabel}
                  total={history.summary.ordersCount}
                />
              </div>
              <div>
                <p className="eyebrow">Status de pedidos</p>
                <CountList
                  items={history.statusCounts}
                  labelForKey={getOrderStatusLabel}
                  total={history.summary.ordersCount}
                />
              </div>
            </section>
          </article>
        </>
      )}
    </section>
    </div>
  );
}

function MetricCard({ label, value, detail }) {
  return (
    <article className="report-metric">
      <span>{label}</span>
      <strong><CopyValue label={label} value={value} fallback="-" /></strong>
      <small>{detail}</small>
    </article>
  );
}

function CountList({ items, labelForKey, total }) {
  return (
    <div className="report-count-list">
      {items.map((item) => {
        const percentage = total ? Math.round((item.count / total) * 100) : 0;
        return (
          <div className="report-count-row" key={item.key}>
            <span>{labelForKey(item.key)}</span>
            <div aria-hidden="true">
              <span style={{ "--bar-size": `${Math.max(4, percentage)}%` }} />
            </div>
            <strong><CopyValue label={`quantidade de ${labelForKey(item.key)}`} value={item.count} /></strong>
            <small><CopyValue label={`percentual de ${labelForKey(item.key)}`} value={`${percentage}%`} /></small>
          </div>
        );
      })}
    </div>
  );
}

function formatShortDate(value) {
  if (!value) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: REPORT_TIME_ZONE
  }).format(new Date(value));
}

function formatFullDate(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: REPORT_TIME_ZONE
  }).format(new Date(value));
}

// "AAAA-MM-DD" (dia de Brasilia) -> "DD/MM" ou "DD/MM/AAAA".
function formatDateKey(key, withYear = false) {
  const [year, month, day] = String(key || "").split("-");
  return withYear ? `${day}/${month}/${year}` : `${day}/${month}`;
}

function formatCoverage(count, total) {
  if (!total) {
    return "-";
  }

  return `${count} de ${total} (${Math.round((count / total) * 100)}%)`;
}

function formatSource(source) {
  const labels = {
    configurator: "Configurador",
    special_request: "Briefing especial"
  };

  return labels[source] || source || "Sem origem";
}

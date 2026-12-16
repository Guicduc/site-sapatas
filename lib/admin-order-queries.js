import { query } from "./db.js";
import { ORDER_ARCHIVE_KEY, splitArchivedOrders } from "./order-archive.js";
import { getStoreMode, listOrders } from "./order-store.js";

const ORDERS_PER_GROUP = 200;

// A sincronização de arquivos precisa do pedido completo, inclusive do contrato CAD.
export async function listFullAdminOrders() {
  const [unmarked, marked] = await Promise.all([
    listOrders({ limit: ORDERS_PER_GROUP, archive: "exclude" }),
    listOrders({ limit: ORDERS_PER_GROUP, archive: "only" })
  ]);
  const { active: reactivated, archived } = splitArchivedOrders(marked);
  const active = reactivated.length
    ? [...unmarked, ...reactivated].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    : unmarked;
  return { active, archived };
}

// As duas janelas são independentes. Um arquivado com pagamento alterado
// volta aos ativos mesmo quando a primeira janela já está cheia.
export async function listAdminOrderSummaries() {
  if (getStoreMode() === "local") return listFullAdminOrders();

  const { rows } = await query(
    `with recent as (
       (select * from orders where (metadata->'${ORDER_ARCHIVE_KEY}') is null
        order by created_at desc limit $1)
       union all
       (select * from orders where (metadata->'${ORDER_ARCHIVE_KEY}') is not null
        order by created_at desc limit $1)
     )
     select o.id, o.order_number as "orderNumber", o.source, o.status,
            o.payment_status as "paymentStatus", o.total_brl::double precision as "totalBrl",
            o.created_at as "createdAt", o.updated_at as "updatedAt",
            json_build_object('name', c.name, 'email', c.email, 'contact', c.contact) as customer,
            json_build_object(
              '${ORDER_ARCHIVE_KEY}', o.metadata->'${ORDER_ARCHIVE_KEY}',
              'paymentReview', o.metadata->'paymentReview',
              'paymentAlerts', o.metadata->'paymentAlerts',
              'fulfillment', o.metadata->'fulfillment',
              'pricing', o.metadata->'pricing'
            ) as metadata,
            coalesce((select json_agg(json_build_object(
              'categorySlug', i.category_slug, 'categoryName', i.category_name,
              'formatSlug', i.format_slug, 'formatName', i.format_name,
              'sku', i.sku, 'values', i.values, 'color', i.color, 'quantity', i.quantity,
              'priceBreakdown', json_build_object('printMinutes', i.price_breakdown->'printMinutes',
                                                  'printHours', i.price_breakdown->'printHours')
            ) order by i.created_at) from order_items i where i.order_id = o.id), '[]') as items
     from recent o left join customers c on c.id = o.customer_id
     order by o.created_at desc`,
    [ORDERS_PER_GROUP]
  );
  return splitArchivedOrders(rows);
}

// Os relatórios usam o status consolidado do pedido e os totais dos itens,
// inclusive em pedidos antigos sem o resumo comercial em metadata.
export async function listReportOrders({ limit }) {
  if (getStoreMode() === "local") return listOrders({ limit });

  const { rows } = await query(
    `select o.id, o.order_number as "orderNumber", o.source, o.status,
            o.payment_status as "paymentStatus", o.total_brl::double precision as "totalBrl",
            o.created_at as "createdAt", json_build_object('name', c.name) as customer,
            json_build_object('commerce', o.metadata->'commerce',
                              'attribution', o.metadata->'attribution',
                              'demo', o.metadata->'demo') as metadata,
            coalesce((select json_agg(json_build_object(
              'quantity', i.quantity, 'totalPriceBrl', i.total_price_brl
            ) order by i.created_at) from order_items i where i.order_id = o.id), '[]') as items
     from orders o left join customers c on c.id = o.customer_id
     order by o.created_at desc limit $1`,
    [limit]
  );
  return rows;
}

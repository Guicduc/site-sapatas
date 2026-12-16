create table if not exists customers (
  id text primary key,
  name text not null,
  contact text not null,
  email text,
  document text check (document is null or document ~ '^([0-9]{11}|[0-9]{14})$'),
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id text primary key,
  order_number text not null unique,
  customer_id text references customers(id),
  source text not null default 'configurator',
  status text not null,
  payment_status text not null default 'pending',
  total_brl numeric(12,2) not null default 0,
  lead_time_days integer not null default 0,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists order_invoice_pdfs (
  order_id text not null references orders(id) on delete cascade,
  access_key text not null check (access_key ~ '^[0-9]{44}$'),
  pdf bytea not null check (octet_length(pdf) between 1 and 2097152),
  uploaded_at timestamptz not null default now(),
  primary key (order_id, access_key)
);

create table if not exists order_items (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  category_slug text,
  category_name text,
  format_slug text,
  format_name text,
  sku text,
  values jsonb not null default '{}'::jsonb,
  color text,
  finish text,
  quantity integer not null default 1,
  unit_price_brl numeric(12,2) not null default 0,
  total_price_brl numeric(12,2) not null default 0,
  lead_time_days integer not null default 0,
  status text not null default 'valid',
  validation_issues jsonb not null default '[]'::jsonb,
  price_breakdown jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  provider text not null,
  provider_preference_id text,
  provider_payment_id text,
  status text not null,
  checkout_url text,
  amount_brl numeric(12,2) not null default 0,
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists technical_reviews (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  status text not null default 'open',
  notes text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_status_idx on orders(status);
create index if not exists orders_created_at_idx on orders(created_at desc);
create index if not exists payments_order_id_idx on payments(order_id);
create index if not exists payments_provider_payment_idx on payments(provider_payment_id);
create index if not exists payments_provider_preference_idx
  on payments(provider_preference_id)
  where provider_preference_id is not null;
create index if not exists order_items_order_id_idx on order_items(order_id, created_at);
create index if not exists technical_reviews_order_id_idx on technical_reviews(order_id, created_at desc);
create index if not exists customers_lower_email_idx on customers((lower(email)));
create index if not exists customers_document_idx
  on customers(document)
  where document is not null;
create index if not exists orders_customer_id_idx on orders(customer_id);
create unique index if not exists payments_one_active_mp_preference_idx
  on payments(order_id)
  where provider = 'mercado_pago'
    and status = 'pending'
    and provider_payment_id is null
    and checkout_url is not null;

-- Side effects pós-pagamento são enfileirados na mesma transação que grava o
-- pagamento. O processador usa leases e os provedores recebem chaves estáveis.
create table if not exists post_payment_outbox (
  id text primary key,
  event_type text not null check (
    event_type in ('payment_customer_email', 'payment_review_email', 'focus_nfe_invoice')
  ),
  order_id text not null references orders(id) on delete cascade,
  idempotency_key text not null unique,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (
    status in ('queued', 'processing', 'succeeded', 'failed')
  ),
  attempts integer not null default 0,
  max_attempts integer not null default 8,
  available_at timestamptz not null default now(),
  worker_id text,
  lease_token_hash text,
  leased_until timestamptz,
  last_error jsonb,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);

create index if not exists post_payment_outbox_claim_idx
  on post_payment_outbox(status, available_at, created_at);
create index if not exists post_payment_outbox_order_idx
  on post_payment_outbox(order_id, created_at desc);

-- Fila duravel para gerar arquivos de impressao. Nao referencia orders por FK
-- porque source/source_id tambem aceitam jobs vindos de outras frentes.
create table if not exists print_jobs (
  id text primary key,
  schema_version integer not null default 1,
  idempotency_key text not null unique,
  source text not null,
  source_id text not null,
  source_item_id text,
  source_label text,
  origin jsonb not null default '{}'::jsonb,
  material jsonb not null default '{}'::jsonb,
  contract jsonb not null default '{}'::jsonb,
  status text not null check (status in ('queued','processing','succeeded','failed','cancelled')),
  priority text not null default 'normal' check (priority in ('urgent','high','normal','low')),
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  worker_id text,
  lease_token_hash text,
  leased_until timestamptz,
  available_at timestamptz not null default now(),
  artifacts jsonb not null default '[]'::jsonb,
  error jsonb,
  last_event_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);

create index if not exists print_jobs_claim_idx
  on print_jobs (status, available_at, priority, created_at);

create index if not exists print_jobs_origin_idx
  on print_jobs (source, source_id, source_item_id);

-- Roteamento duravel durante a transicao. Um pedido pertence a ponte legada
-- ou ao sistema externo, nunca aos dois ao mesmo tempo.
create table if not exists production_work_routes (
  order_id text primary key references orders(id) on delete cascade,
  route text not null check (route in ('legacy_print_queue', 'external')),
  reason text,
  decided_at timestamptz not null default now()
);

insert into production_work_routes (order_id, route, reason)
select distinct p.source_id, 'legacy_print_queue', 'bootstrap_existing_print_job'
from print_jobs p
join orders o on o.id = p.source_id
where p.source = 'site_order'
on conflict (order_id) do nothing;

insert into production_work_routes (order_id, route, reason)
select o.id, 'legacy_print_queue', 'bootstrap_existing_manual_production'
from orders o
where o.status in ('in_production', 'cad_pending', 'cad_generated', 'ready_for_print', 'shipped')
   or coalesce(o.metadata->'fulfillment'->'production'->>'status', '') in (
     'in_production', 'quality_check', 'blocked', 'ready_to_ship', 'shipped'
   )
on conflict (order_id) do nothing;

create index if not exists production_work_routes_route_idx
  on production_work_routes(route, decided_at);

-- Snapshot tecnico minimo e imutavel dos itens comprados. available_at nulo
-- significa staging; somente o modo active libera o pull externo.
create table if not exists production_handoffs (
  id text primary key,
  order_id text not null unique references orders(id) on delete cascade,
  schema_version integer not null default 1 check (schema_version = 1),
  snapshot jsonb not null,
  snapshot_sha256 text not null,
  available_at timestamptz,
  delivery_count integer not null default 0,
  first_delivered_at timestamptz,
  last_delivered_at timestamptz,
  acknowledged_at timestamptz,
  acknowledgement_idempotency_key text unique,
  acknowledged_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(snapshot) = 'object'),
  check (delivery_count >= 0)
);

create index if not exists production_handoffs_pull_idx
  on production_handoffs(available_at, created_at, id)
  where available_at is not null and acknowledged_at is null;

create index if not exists production_handoffs_staged_idx
  on production_handoffs(created_at, id)
  where available_at is null and acknowledged_at is null;

create table if not exists production_handoff_rejections (
  order_id text primary key references orders(id) on delete cascade,
  code text not null check (code in ('invalid_snapshot')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function reject_production_handoff_snapshot_update()
returns trigger
language plpgsql
as $$
begin
  if new.order_id is distinct from old.order_id
     or new.schema_version is distinct from old.schema_version
     or new.snapshot is distinct from old.snapshot
     or new.snapshot_sha256 is distinct from old.snapshot_sha256 then
    raise exception 'production_handoff_snapshot_is_immutable';
  end if;
  return new;
end;
$$;

drop trigger if exists production_handoff_snapshot_immutable on production_handoffs;
create trigger production_handoff_snapshot_immutable
before update on production_handoffs
for each row execute function reject_production_handoff_snapshot_update();

-- Auditoria e idempotencia dos marcos comerciais reportados externamente.
create table if not exists production_milestone_events (
  id text primary key,
  external_event_id text not null unique,
  handoff_id text not null references production_handoffs(id) on delete cascade,
  order_id text not null references orders(id) on delete cascade,
  milestone text not null check (milestone in ('accepted', 'produced', 'failed')),
  occurred_at timestamptz not null,
  request_hash text not null,
  failure_reason text check (
    failure_reason is null or failure_reason in (
      'production_error', 'quality_issue', 'material_unavailable',
      'capacity_unavailable', 'unknown'
    )
  ),
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists production_milestone_events_order_idx
  on production_milestone_events(order_id, occurred_at, created_at);

create table if not exists account_access_codes (
  id text primary key,
  email text not null,
  order_id text,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists account_access_codes_email_idx on account_access_codes(email, created_at desc);

-- Identidade de conta separada de customers, que continua sendo uma linha por pedido.
create table if not exists customer_accounts (
  id text primary key,
  email text not null unique,
  password_hash text,
  password_set_at timestamptz,
  password_changed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists customer_account_orders (
  account_id text not null references customer_accounts(id) on delete cascade,
  order_id text not null references orders(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (account_id, order_id)
);
create table if not exists customer_account_sessions (
  id text primary key,
  account_id text not null references customer_accounts(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  recent_auth_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists customer_account_sessions_account_idx on customer_account_sessions(account_id, revoked_at, expires_at);
create table if not exists account_rate_limits (
  key text primary key,
  window_started_at timestamptz not null,
  attempts integer not null default 0
);
create index if not exists account_rate_limits_window_idx on account_rate_limits(window_started_at);

-- Limite duravel para endpoints anonimos, usando somente hash do cliente.
create table if not exists request_rate_limits (
  key text primary key,
  window_started_at timestamptz not null,
  attempts integer not null default 0
);
create index if not exists request_rate_limits_window_idx on request_rate_limits(window_started_at);

-- Fulfillment operacional fica em orders.metadata->'fulfillment'.
-- Estrutura atual:
-- {
--   "schemaVersion": 1,
--   "production": {
--     "status": "waiting_payment|queued|ready_to_ship|blocked|shipped|cancelled",
--     "priority": "normal|high|urgent|low",
--     "scheduledDate": "YYYY-MM-DD",
--     "machine": "P2S-04",
--     "operator": "nome",
--     "notes": "observacoes"
--   },
--   "invoice": {
--     "status": "pending|manual_pending|manual_issued|api_pending|api_issued|api_failed|not_required|cancelled",
--     "mode": "manual|focus_nfe|mercado_pago",
--     "provider": "focus_nfe|mercado_pago",
--     "providerId": "id externo da NF",
--     "number": "000123",
--     "series": "1",
--     "accessKey": "chave NF-e se houver",
--     "documentUrl": "URL do documento/DANFE se houver",
--     "issuedAt": "ISO datetime",
--     "notes": "pendencias ou observacoes fiscais",
--     "updatedAt": "ISO datetime"
--   },
--   "shipment": {
--     "status": "pending|packing|ready_for_pickup|shipped|delivered|cancelled",
--     "carrier": "transportadora/manual/retirada",
--     "trackingCode": "codigo",
--     "shippedAt": "ISO datetime"
--   },
--   "capacity": {
--     "model": "made_to_order_queue",
--     "units": 0,
--     "workUnits": 0,
--     "printMinutes": 0,
--     "dailyCapacityUnits": 120
--   }
-- }
-- Nao ha baixa de estoque tradicional: capacidade e fila por pedido sob demanda.
create index if not exists orders_fulfillment_production_status_idx
  on orders ((metadata->'fulfillment'->'production'->>'status'));

create index if not exists orders_fulfillment_invoice_status_idx
  on orders ((metadata->'fulfillment'->'invoice'->>'status'));

create index if not exists orders_fulfillment_shipment_status_idx
  on orders ((metadata->'fulfillment'->'shipment'->>'status'));

create table if not exists cart_recovery_leads (
  id text primary key,
  token_hash text not null,
  status text not null default 'active',
  customer jsonb not null default '{}'::jsonb,
  shipping_address jsonb not null default '{}'::jsonb,
  coupon_code text,
  items jsonb not null default '[]'::jsonb,
  commerce jsonb not null default '{}'::jsonb,
  cart_hash text not null,
  order_id text,
  source text not null default 'checkout',
  user_agent text,
  ip_hash text,
  first_seen_at timestamptz not null default now(),
  converted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cart_recovery_leads_status_idx
  on cart_recovery_leads(status, updated_at desc);

create index if not exists cart_recovery_leads_email_idx
  on cart_recovery_leads((lower(customer->>'email')), updated_at desc);

create index if not exists cart_recovery_leads_order_id_idx
  on cart_recovery_leads(order_id);

-- Cupons de uso restrito reservam uma identidade pseudonimizada junto com o
-- pedido. A chave nunca armazena CPF/CNPJ ou e-mail em claro nesta tabela.
create table if not exists promotion_redemptions (
  promotion_id text not null,
  identity_hash text not null,
  order_id text not null references orders(id) on delete cascade,
  status text not null default 'reserved' check (status in ('reserved', 'redeemed')),
  redeemed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (promotion_id, identity_hash),
  unique (order_id, promotion_id)
);

create index if not exists promotion_redemptions_order_id_idx
  on promotion_redemptions(order_id);

-- Retencao operacional:
-- a aplicacao remove leads antigos de recuperacao de carrinho usando
-- CART_RECOVERY_RETENTION_DAYS, com padrao de 90 dias e limite maximo de 365 dias.

create table if not exists competitor_product_prices (
  id text primary key,
  supplier text not null,
  competitor_type text not null,
  competitor_model text not null,
  quote_date date,
  unit_price_brl numeric(12,2),
  ipi_percent numeric(5,2),
  final_price_brl numeric(12,2),
  image_ref text,
  competitor_notes text,
  own_comparable_family_slug text,
  own_comparable_family_name text,
  comparison_status text not null check (
    comparison_status in ('comparavel', 'comparavel_parcial', 'sem_comparativo')
  ),
  comparison_criteria text,
  confidence text not null default 'media' check (confidence in ('baixa', 'media', 'alta')),
  source text not null default 'imagem_orcamento_concorrente',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists competitor_product_prices_supplier_idx
  on competitor_product_prices(supplier);

create index if not exists competitor_product_prices_comparison_status_idx
  on competitor_product_prices(comparison_status);

create index if not exists competitor_product_prices_own_family_idx
  on competitor_product_prices(own_comparable_family_slug);

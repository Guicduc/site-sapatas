create table if not exists order_invoice_pdfs (
  order_id text not null references orders(id) on delete cascade,
  access_key text not null check (access_key ~ '^[0-9]{44}$'),
  pdf bytea not null check (octet_length(pdf) between 1 and 2097152),
  uploaded_at timestamptz not null default now(),
  primary key (order_id, access_key)
);

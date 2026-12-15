# Histórico de implantação

Para procedimentos atuais, consulte a [operação](../ops/operational-status.md). Estes registros explicam diferenças entre pedidos ou ambientes antigos.

- **Junho de 2026** — implantação inicial com Postgres no Neon, Vercel, Mercado Pago e Resend. A cotação de lançamento usava tabela manual.
- **16/11/2026** — a conta do Mercado Pago passou de CPF para CNPJ mantendo a mesma conta e as credenciais. Se houver troca de conta, preferências já criadas continuam vinculadas à anterior. Confira as cobranças pendentes antes da transição.
- **16/11/2026** — o Resend recusava mensagens enviadas pelo subdomínio `send`. A equipe corrigiu os remetentes para o domínio verificado e confirmou a entrega de um código de acesso. Esse teste não confirmou a entrega de avisos de expedição anteriores.
- **15/12/2026** — o [registro do Merchant Center](../ops/merchant-center.md) documenta o cadastro da fonte e a amostra de cotações reais e de contingência. O Google analisa as ofertas separadamente.

# Emissão de NF-e pelo agente do T3

O agente de IA emite a nota no Emissor NF-e Sebrae e registra o resultado no pedido. A equipe acompanha [NF a emitir](https://www.baseforma.com.br/admin/pedidos?fila=notafiscal) e intervém se houver pendência. A Baseforma encerrou definitivamente o uso da Focus NFe.

**Mantenha `INVOICE_AUTOMATION_ENABLED=false`.** Essa variável controla a antiga integração por API. O agente usa `INVOICE_AGENT_WEBHOOK_URL`. O nome técnico `manual_pending` indica que falta registrar a nota no site, inclusive quando o agente já está trabalhando.

## Do pagamento ao registro

1. Após a aprovação de um pagamento elegível, a [fila pós-pagamento](post-payment-outbox.md) processa o evento fiscal. Ele mantém o identificador histórico `focus_nfe_invoice`.
2. O [aviso ao agente](../../lib/invoice-agent-webhook.js) envia `invoice.manual_pending`, `orderId`, `orderNumber` e `sentAt` por HTTPS. O agente consulta os dados fiscais no admin.
3. No T3 do DESKTOP-73BRGFA, a tarefa “Pedido pago → thread Codex para emitir NF-e” filtra o evento e evita repetições por `orderId`. A execução depende do navegador da estação e da sessão do emissor. Com a estação desligada, o T3 pode manter o aviso por até 24 horas.
4. O agente confere pedido, destinatário, produtos, regra fiscal por UF, total e possíveis duplicidades. Emite no Sebrae, baixa o DANFE e registra número, série e chave de 44 dígitos em “Nota fiscal”. A gravação retira o pedido da fila.
5. Abra o pedido atualizado e, em “Nota fiscal”, selecione o PDF em “DANFE em PDF” e clique em “Anexar DANFE”. Confira a chave e o total no PDF antes de anexar. A ficha passa a mostrar “Baixar DANFE (PDF)”. O arquivo de até 2 MB requer sessão administrativa e fica vinculado à chave registrada.
6. Antes da expedição, confira o registro e o DANFE no pedido. O resultado `invoiceAgent: notified` confirma apenas que o T3 aceitou o aviso.

## Quando a nota continua pendente

- Consulte `invoiceAgent` em `/api/admin/outbox` com acesso administrativo. Confira no T3 se há execução em andamento ou aviso aguardando a estação. Se necessário, restabeleça a sessão do emissor.
- `invoice_agent_not_configured` indica URL ausente ou inválida. Confira a variável protegida na Vercel. A URL contém o token do gatilho. Nunca a inclua em logs ou documentos. Para trocar o token, recrie o gatilho e atualize a variável.
- Em caso de erro HTTP ou tempo esgotado, verifique se o T3 recebeu a solicitação. O limite padrão é 5 segundos. Uma falha de aviso não faz a fila repetir o evento automaticamente.
- **Antes de assumir manualmente**, coordene a intervenção com a execução do agente. Consulte o emissor por notas autorizadas ou em processamento. Em pedidos antigos com tentativa pela Focus NFe, confira também a referência no painel antigo. Se houver dúvida, aguarde a conciliação.
- Se a nota já existe, registre-a sem emitir outra. Caso contrário, confira os dados em “Copiar dados fiscais (JSON)” e emita no Sebrae. Em “Nota fiscal”, selecione “NF emitida no emissor”, preencha número, série e chave e use “Salvar nota fiscal”. Se a ficha mudou, recarregue e confira os dados.
- Se a nota já está registrada e o PDF ainda falta, abra o pedido em “Todos” ou “Arquivados”, confirme a mesma chave no emissor e anexe o DANFE. O envio do PDF pode ser repetido após falha de rede sem emitir outra nota.

## Cancelamentos e pedidos antigos

Cancelamento de pedido ou reembolso requer conferência fiscal separada. Confirme o cancelamento no emissor antes de registrar “NF cancelada”. A alteração no admin não cancela o documento fiscal. Preserve os estados históricos `api_*` até esclarecer o resultado da tentativa original.

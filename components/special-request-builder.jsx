"use client";

import { useState } from "react";

import { trackGenerateLead } from "@/lib/analytics";

const projectsEmail = "projetos@baseforma.com.br";

export function SpecialRequestBuilder() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [reference, setReference] = useState("");
  const [quantity, setQuantity] = useState("");
  const [deadline, setDeadline] = useState("");
  const [project, setProject] = useState("");
  const [copyStatus, setCopyStatus] = useState("");

  const subject = "Projeto especial de ponteira ou sapata";
  const body = [
    "Olá, quero solicitar uma avaliação para uma peça especial.",
    "",
    `Nome: ${name || "Não informado"}`,
    `E-mail: ${email || "Não informado"}`,
    `Empresa: ${company || "Não informado"}`,
    `Telefone ou WhatsApp: ${phone || "Não informado"}`,
    `Produto ou família de referência: ${reference || "Não informado"}`,
    `Quantidade estimada: ${quantity || "Não informado"}`,
    `Prazo desejado: ${deadline || "Não informado"}`,
    "",
    "Sobre a peça:",
    project || "Não informado"
  ].join("\n");
  const mailtoHref = `mailto:${projectsEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const canSubmit = name.trim() && email.trim() && project.trim();
  const missingFields = [
    !name.trim() && "nome",
    !email.trim() && "e-mail",
    !project.trim() && "o que a peça precisa resolver"
  ].filter(Boolean);

  function handleSubmit(event) {
    event.preventDefault();

    if (!canSubmit) return;

    trackGenerateLead("projeto_especial");
    window.location.href = mailtoHref;
  }

  // Para quem nao tem app de e-mail configurado (comum no computador): copia a mensagem pronta.
  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(`Para: ${projectsEmail}\nAssunto: ${subject}\n\n${body}`);
      setCopyStatus(`Mensagem copiada. Cole no seu e-mail e envie para ${projectsEmail}.`);
    } catch {
      setCopyStatus(`Não foi possível copiar. Escreva para ${projectsEmail} com as informações acima.`);
    }
  }

  return (
    <section className="special-request-workspace" aria-labelledby="special-request-form-title">
      <form className="brief-form" onSubmit={handleSubmit}>
        <div className="brief-form__heading">
          <p className="eyebrow">Pedido de orçamento</p>
          <h2 id="special-request-form-title">Conte o que você precisa</h2>
          <p>
            Não precisa de desenho técnico. Preencha os campos obrigatórios e, se puder, diga as
            medidas, onde a peça vai ser usada, a quantidade e o prazo.
          </p>
        </div>

        <fieldset className="brief-form__section">
          <legend>
            <span>01</span>
            Seus dados
          </legend>

          <div className="field-row">
            <label className="field">
              <span>
                Nome <small className="required-label">obrigatório</small>
              </span>
              <input
                autoComplete="name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>

            <label className="field">
              <span>
                E-mail <small className="required-label">obrigatório</small>
              </span>
              <input
                autoComplete="email"
                inputMode="email"
                required
                type="email"
                value={email}
                placeholder="seuemail@exemplo.com"
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>
                Empresa <small className="optional-label">opcional</small>
              </span>
              <input
                autoComplete="organization"
                value={company}
                placeholder="Se for para uma empresa"
                onChange={(event) => setCompany(event.target.value)}
              />
            </label>

            <label className="field">
              <span>
                Telefone ou WhatsApp <small className="optional-label">opcional</small>
              </span>
              <input
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                placeholder="(11) 00000-0000"
                onChange={(event) => setPhone(event.target.value)}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="brief-form__section">
          <legend>
            <span>02</span>
            Quantidade e prazo
          </legend>

          <label className="field">
            <span>
              Modelo parecido do catálogo <small className="optional-label">opcional</small>
            </span>
            <input
              value={reference}
              placeholder="Ex.: parecida com a sapata lisa redonda, mas com outro encaixe"
              onChange={(event) => setReference(event.target.value)}
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>
                Quantidade estimada <small className="optional-label">opcional</small>
              </span>
              <input
                inputMode="numeric"
                value={quantity}
                placeholder="Ex.: 40 unidades"
                onChange={(event) => setQuantity(event.target.value)}
              />
            </label>

            <label className="field">
              <span>
                Prazo desejado <small className="optional-label">opcional</small>
              </span>
              <input
                value={deadline}
                placeholder="Ex.: até o fim do mês"
                onChange={(event) => setDeadline(event.target.value)}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="brief-form__section">
          <legend>
            <span>03</span>
            Sobre a peça
          </legend>

          <label className="field field-wide">
            <span>
              O que a peça precisa resolver? <small className="required-label">obrigatório</small>
            </span>
            <textarea
              aria-describedby="project-description-help"
              required
              placeholder="Ex.: preciso de 4 ponteiras para uma cadeira antiga com pé inclinado, ou de um lote sob medida para a nossa marcenaria."
              value={project}
              onChange={(event) => setProject(event.target.value)}
            />
            <small className="field-help" id="project-description-help">
              Inclua as medidas, onde a peça vai ser usada e como ela prende no móvel. Fotos você
              pode anexar no e-mail.
            </small>
          </label>
        </fieldset>

        <div className="brief-form__submit">
          <button
            className="button button-primary"
            type="submit"
            disabled={!canSubmit}
            aria-describedby="special-request-submit-help"
          >
            Abrir e-mail com meu pedido
          </button>
          <div className="brief-form__submit-copy" id="special-request-submit-help">
            {missingFields.length > 0 ? (
              <p className="brief-form__missing">Para continuar, preencha: {missingFields.join(", ")}.</p>
            ) : null}
            <p>
              O botão abre o seu aplicativo de e-mail com a mensagem pronta para{" "}
              <strong>{projectsEmail}</strong>. Revise, anexe fotos do pé do móvel se quiser e
              envie. Nada é enviado antes disso.
            </p>
            {canSubmit ? (
              <p>
                O e-mail não abriu?{" "}
                <button className="brief-form__copy" type="button" onClick={copyMessage}>
                  Copiar a mensagem
                </button>
              </p>
            ) : null}
            {copyStatus ? (
              <p className="brief-form__copy-status" role="status">
                {copyStatus}
              </p>
            ) : null}
          </div>
        </div>
      </form>
    </section>
  );
}

import Link from "next/link";

import { CookiePreferencesButton } from "@/components/cookie-preferences-button";
import { SiteFooterGroup } from "@/components/site-footer-group";
import { getInvoiceConfig } from "@/lib/invoice-config";
import { brand, company, families } from "@/lib/site-data";

const helpLinks = [
  { href: "/como-funciona", label: "Como funciona" },
  { href: "/faq", label: "Dúvidas frequentes" },
  { href: "/projeto-especial", label: "Projeto especial" },
  { href: "/conta", label: "Minha conta" }
];

const policyLinks = [
  { href: "/termos", label: "Condições de venda" },
  { href: "/trocas", label: "Trocas e devoluções" },
  { href: "/privacidade", label: "Privacidade e cookies" }
];

export function SiteFooter() {
  const issuerCnpj = formatCnpj(getInvoiceConfig().issuerCnpj);
  const location = [company.city, company.state].filter(Boolean).join(" - ");
  // Endereco em partes curtas que nao quebram no meio (ex.: "CEP 05713-420").
  const addressParts = [...String(company.address || "").split(" - "), location]
    .map((part) => part.trim())
    .filter(Boolean);

  return (
    <footer className="site-footer">
      <div className="site-footer__brand">
        <Link className="site-footer__logo" href="/">
          <img src="/brand/baseforma-logo-horizontal.svg" alt={brand.name} width="160" height="32" />
        </Link>
        <p className="site-footer__tagline">Ponteiras e sapatas sob medida para pés de móveis.</p>
        <a className="site-footer__contact" href={`mailto:${company.supportEmail}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M4 7l8 6 8-6" />
          </svg>
          <span>
            <small>Atendimento por e-mail</small>
            {company.supportEmail}
          </span>
        </a>
        <p className="site-footer__payment">Pagamento pelo Mercado Pago: Pix, cartão ou boleto.</p>
      </div>

      <nav className="site-footer__nav" aria-label="Rodapé">
        <SiteFooterGroup title="Produtos">
          <ul>
            <li>
              <Link href="/catalogo">Ver catálogo completo</Link>
            </li>
            {families.map((family) => (
              <li key={family.slug}>
                <Link href={family.url}>{family.name}</Link>
              </li>
            ))}
            <li>
              <Link href="/medidas">Medidas populares</Link>
            </li>
          </ul>
        </SiteFooterGroup>

        <SiteFooterGroup title="Ajuda">
          <ul>
            {helpLinks.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </SiteFooterGroup>

        <SiteFooterGroup title="Políticas">
          <ul>
            {policyLinks.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
            <li>
              <CookiePreferencesButton />
            </li>
          </ul>
        </SiteFooterGroup>
      </nav>

      <div className="site-footer__legal">
        <p>
          <span>{company.legalName || brand.name}</span>
          <span>CNPJ {issuerCnpj}</span>
        </p>
        {addressParts.length ? (
          <p>
            {addressParts.map((part) => (
              <span key={part}>{part}</span>
            ))}
          </p>
        ) : null}
      </div>
    </footer>
  );
}

function formatCnpj(value) {
  const digits = String(value || "").replace(/\D/g, "");

  if (digits.length !== 14) return "não informado";

  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

import Link from "next/link";

const shortcuts = [
  {
    href: "/catalogo",
    title: "Catálogo",
    text: "Todas as ponteiras e sapatas, com preço e configurador."
  },
  {
    href: "/medidas",
    title: "Medidas populares",
    text: "Tamanhos mais procurados, prontos para configurar."
  },
  {
    href: "/faq",
    title: "Dúvidas frequentes",
    text: "Como medir, prazos, frete e trocas."
  }
];

export default function NotFound() {
  return (
    <section className="hero-panel page-panel narrow-panel not-found" aria-labelledby="not-found-title">
      <p className="eyebrow">Erro 404</p>
      <h1 id="not-found-title">Esta página não existe</h1>
      <p className="lead">
        O link pode estar errado ou a página mudou de endereço. Escolha um dos atalhos abaixo para
        continuar.
      </p>
      <ul className="not-found__shortcuts">
        {shortcuts.map((item) => (
          <li key={item.href}>
            <Link href={item.href}>
              <strong>{item.title}</strong>
              <span>{item.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="action-row">
        <Link className="button button-secondary" href="/">
          Ir para a página inicial
        </Link>
      </div>
    </section>
  );
}

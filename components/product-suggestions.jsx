import Image from "next/image";
import Link from "next/link";

import { Arrow } from "@/components/catalog-icons";
import { getCategoryCardImage } from "@/lib/product-visuals";

export function ProductSuggestions({ title, categories }) {
  return (
    <section className="product-suggestions" aria-labelledby="product-suggestions-title">
      <h2 id="product-suggestions-title">{title}</h2>
      <div className="product-suggestions__grid">
        {categories.map(category => {
          const image = getCategoryCardImage(category.slug, category.image);

          return (
            <Link key={category.slug} href={`/configurar/${category.slug}`}>
              {image && <Image src={image.src} alt="" width={96} height={80} sizes="96px" />}
              <div>
                <h3>{category.publicName || category.name}</h3>
                <span>Configurar <Arrow /></span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

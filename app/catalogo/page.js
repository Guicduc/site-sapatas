import { ProductCatalog } from "@/components/product-catalog";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";

export const metadata = buildPageMetadata(pageSeo.catalogo);

export default function CatalogPage() {
  return <ProductCatalog catalogOnly />;
}

import { measurePages } from "@/lib/measure-pages";
import { buildMerchantFeed } from "@/lib/merchant-feed";
import { brand, siteUrl } from "@/lib/site-data";

// Gerado no build: os precos vem do motor e so mudam com novo deploy.
export const dynamic = "force-static";

export function GET() {
  return new Response(buildMerchantFeed(measurePages, { siteUrl, brand }), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    }
  });
}

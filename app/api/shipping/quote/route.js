import { NextResponse } from "next/server";

import { assertShippingPayloadLimits, parseLimitedJsonRequest } from "@/lib/order-limits";
import { getPostalCodeStateValidationMessage } from "@/lib/postal-code-region";
import { quoteShippingForCheckout } from "@/lib/shipping";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request) {
  try {
    const payload = await parseLimitedJsonRequest(request);
    assertShippingPayloadLimits(payload);
    const regionMessage = getPostalCodeStateValidationMessage(payload.shippingAddress || {});
    if (regionMessage) {
      return NextResponse.json(
        { error: "invalid_shipping_region", message: regionMessage },
        { status: 422 }
      );
    }
    const result = await quoteShippingForCheckout({
      items: payload.items,
      shippingAddress: payload.shippingAddress,
      couponCode: payload.couponCode,
      customer: payload.customer
    });

    return NextResponse.json({
      shippingQuote: result.quote,
      commerce: result.commerce,
      deliveryEstimate: result.deliveryEstimate
    });
  } catch (error) {
    const clientError = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500;
    if (!clientError) {
      console.error("[shipping-quote] falha inesperada na cotacao", error);
    }
    return NextResponse.json(
      {
        error: clientError ? error.code || "shipping_quote_failed" : "shipping_quote_failed",
        message: clientError
          ? error.message || "Não foi possível calcular o frete."
          : "Não foi possível calcular o frete agora. Tente de novo em instantes."
      },
      { status: clientError ? error.status : 500 }
    );
  }
}

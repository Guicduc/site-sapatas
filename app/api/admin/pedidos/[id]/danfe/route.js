import { NextResponse } from "next/server";
import { getAdminAccess, renewAdminSession } from "@/lib/admin-session";
import { getInvoicePdf, readUploadedInvoicePdf, saveInvoicePdf } from "@/lib/order-invoice-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(_request, { params }) {
  if (!(await getAdminAccess()).allowed) {
    return new Response(null, { status: 401, headers: privateHeaders });
  }
  const { id } = await params;
  const document = await getInvoicePdf(id);
  if (!document) return new Response(null, { status: 404, headers: privateHeaders });
  await renewAdminSession();

  return new Response(document.pdf, {
    headers: {
      ...privateHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${document.filename}"`,
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function POST(request, { params }) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return new Response(null, { status: 403, headers: privateHeaders });
  }
  if (!(await getAdminAccess()).allowed) {
    return new Response(null, { status: 401, headers: privateHeaders });
  }
  const { id } = await params;
  const form = await request.formData().catch(() => null);
  const { pdf, error } = await readUploadedInvoicePdf(form?.get("danfe"));
  const failure = error || (!(await saveInvoicePdf(id, form.get("accessKey"), pdf)) && "danfe_stale");
  const target = new URL("/admin/pedidos", request.url);
  target.searchParams.set("fila", String(form?.get("filter") || "todos"));
  target.searchParams.set("pedido", id);
  target.searchParams.set(failure ? "erro" : "salvo", failure || "danfe");
  target.hash = `order-${id}`;
  await renewAdminSession();
  return NextResponse.redirect(target, { status: 303, headers: privateHeaders });
}

import Link from "next/link";
import { visitor } from "@/lib/http";
import { authToken } from "@/lib/auth-http";
import {
  certificateForSession,
  certificateForAdmin,
} from "@/modules/benefits/service";
import { CommerceError } from "@/modules/commerce/service";
import { PrintCertificate } from "@/components/print-certificate";
import { z } from "zod";
export const metadata = {
  title: "Certificado de prueba",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let c;
  try {
    try {
      c = await certificateForSession(await visitor(), id);
    } catch (e) {
      if (!(e instanceof CommerceError)) throw e;
      c = await certificateForAdmin(await authToken(), id);
    }
  } catch (e) {
    if (!(e instanceof CommerceError)) throw e;
    return (
      <main id="contenido" className="container page">
        <h1>Certificado privado</h1>
        <p>
          Inicia sesión con la cuenta titular o abre el certificado desde tus
          pedidos.
        </p>
        <Link href="/pedidos">Ir a mis pedidos</Link>
      </main>
    );
  }
  const products = z
    .array(
      z.object({
        name: z.string(),
        variant: z.string(),
        quantity: z.number(),
        sku: z.string(),
      }),
    )
    .parse(c.products);
  const status =
    c.state === "REVOKED" ||
    c.order.status === "REFUNDED" ||
    c.order.shippingStatus === "RETURNED"
      ? "Anulado por devolución o reembolso"
      : c.order.payment?.refund
        ? "En revisión por solicitud de reembolso"
        : c.expiresAt && c.expiresAt < new Date()
          ? "Vencido en la simulación"
          : "Emitido en pruebas";
  return (
    <main id="contenido" className="container prose page certificate">
      <p className="eyebrow">SJ AURUM · Certificado de ejemplo</p>
      <h1>{c.title}</h1>
      <p className="notice">
        MUESTRA · SIN VALIDEZ COMERCIAL. No acredita materiales ni coberturas
        reales.
      </p>
      <p>
        <strong>{c.number}</strong>
      </p>
      <p>Pedido: {c.order.number}</p>
      <p>Estado: {status}</p>
      <p>
        Fecha del pedido:{" "}
        {c.purchasedAt.toLocaleDateString("es-CO", {
          timeZone: "America/Bogota",
        })}
      </p>
      <p>
        Emitido al registrar la entrega:{" "}
        {c.issuedAt.toLocaleDateString("es-CO", { timeZone: "America/Bogota" })}
      </p>
      <p>
        Vencimiento:{" "}
        {c.expiresAt
          ? c.expiresAt.toLocaleDateString("es-CO", {
              timeZone: "America/Bogota",
            })
          : "No definido en las condiciones de ejemplo"}
      </p>
      <h2>Productos del pedido</h2>
      <ul>
        {products.map((p, i) => (
          <li key={i}>
            {p.name} · {p.variant} · {p.quantity} unidades · SKU {p.sku}
          </li>
        ))}
      </ul>
      <h2>Condiciones registradas</h2>
      <p style={{ whiteSpace: "pre-wrap" }}>{c.terms}</p>
      <PrintCertificate />
      <p className="no-print">
        <Link href="/pedidos">Volver a mis pedidos</Link>
      </p>
    </main>
  );
}

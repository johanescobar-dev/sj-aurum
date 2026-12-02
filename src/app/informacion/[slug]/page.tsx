import { getDb } from "@/lib/db";
import { connection } from "next/server";
import { notFound } from "next/navigation";
const pages: Record<string, { title: string; paragraphs: string[] }> = {
  envios: {
    title: "Envíos",
    paragraphs: [
      "Borrador de ejemplo. La cobertura, tarifas, transportadoras, tiempos estimados y procedimiento de novedades deben ser definidos por SJ AURUM antes de habilitar compras.",
      "Durante las pruebas se consultan tarifas mediante Envíoclick y se generan guías Sandbox ficticias. No se solicitan recogidas ni se realizan despachos reales. Los importes cotizados no constituyen todavía una política comercial de tarifas.",
    ],
  },
  garantias: {
    title: "Garantías y cuidados",
    paragraphs: [
      "Borrador de ejemplo. Las condiciones, duración, productos cubiertos y procedimiento de reclamación están pendientes de definición y revisión.",
      "No se certifica resistencia al agua, ausencia de alérgenos, quilataje ni espesor a partir de las imágenes. Los cuidados deben corresponder a las fichas del proveedor de cada pieza.",
    ],
  },
  privacidad: {
    title: "Privacidad",
    paragraphs: [
      "Borrador de ejemplo, pendiente de revisión. Deben definirse el responsable del tratamiento, datos de contacto, finalidades, derechos, conservación y canales de solicitudes antes de recopilar datos de clientes.",
      "La aplicación permite registrar nombre y correo, una contraseña protegida mediante hash, direcciones y datos de contacto, pedidos, referencias y estados de pago, seguimiento de envíos, certificados y movimientos de fidelización. También conserva sesiones, notas administrativas, auditoría y registros de correo. Utiliza datos ficticios durante las pruebas.",
      "Los favoritos y la selección del carrito pueden conservarse en el navegador. Las sesiones permiten mantener el acceso a la cuenta y asociar pedidos. La configuración de prueba utiliza Wompi para pagos Sandbox, Envíoclick para cotizaciones y guías de ejemplo y Resend para correo cuando está habilitado. Los datos necesarios para esas operaciones pueden transmitirse a esos proveedores.",
      "Los datos se utilizan para operar las funciones solicitadas, gestionar seguridad, pedidos y atención y conservar el historial de operaciones. Falta confirmar el responsable del tratamiento, los canales para ejercer derechos, la conservación, los encargados y sus condiciones antes de publicar una política definitiva.",
    ],
  },
  negocio: {
    title: "Datos del negocio y atención",
    paragraphs: [
      "SJ AURUM es la marca utilizada en este proyecto de joyería y accesorios de oro laminado en Colombia. La identidad legal del vendedor, identificación tributaria cuando corresponda, domicilio y canales definitivos de atención están pendientes de confirmación.",
      "Los datos que se muestren a continuación provienen de la configuración comercial. No se publicarán datos personales de desarrollo ni credenciales como datos del negocio.",
    ],
  },
  cambios: {
    title: "Cambios, devoluciones y retracto",
    paragraphs: [
      "Borrador pendiente de definición. SJ AURUM todavía no ha confirmado una política de cambios voluntarios por talla, referencia o preferencia, sus plazos, estado del producto, costes ni dirección de recepción.",
      "Los cambios voluntarios, las reclamaciones por garantía y el derecho legal de retracto son procedimientos distintos. No se presentan exclusiones ni restricciones de derechos como condiciones aprobadas.",
      "Antes de habilitar ventas se definirán los canales de solicitud, instrucciones de devolución, responsables de los costes y procedimiento de reembolso aplicable a cada caso. No envíes productos a una dirección sin confirmar.",
    ],
  },
  terminos: {
    title: "Términos de compra",
    paragraphs: [
      "Borrador de ejemplo. Esta versión no constituye una tienda habilitada para ventas: los productos, precios, medidas y existencias son ilustrativos.",
      "Antes del lanzamiento deben publicarse los datos empresariales y condiciones aprobadas sobre impuestos, compra, entrega, cambios, devoluciones, retracto y atención al consumidor. Estas notas no sustituyen una revisión jurídica.",
    ],
  },
};
export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return { title: pages[slug]?.title ?? "Información" };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await connection();
  const rules =
    slug === "garantias"
      ? await getDb().benefitSettings.findUnique({ where: { id: "store" } })
      : null;
  const business =
    slug === "negocio"
      ? await getDb().commercialSettings.findUnique({ where: { id: "store" } })
      : null;
  const content = rules
    ? {
        title: "Garantías y cuidados · Ejemplo",
        paragraphs: [
          rules.warrantyTitle,
          rules.warrantyTerms,
          "Los certificados de prueba se consultan desde los pedidos entregados. No acreditan materiales ni una cobertura comercial real.",
        ],
      }
    : pages[slug];
  if (!content) notFound();
  return (
    <main id="contenido" className="container prose page">
      <p className="eyebrow">Información SJ AURUM</p>
      <h1>{content.title}</h1>
      <p className="notice">
        Pendiente de aprobación comercial. No es una política vigente.
      </p>
      {business && (
        <section>
          <h2>Contacto configurado</h2>
          <p>Nombre comercial: {business.storeName}</p>
          <p>Correo: {business.contactEmail || "Pendiente de confirmar"}</p>
          <p>Teléfono: {business.contactPhone || "Pendiente de confirmar"}</p>
        </section>
      )}
      {content.paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </main>
  );
}

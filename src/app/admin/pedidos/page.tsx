import Link from "next/link";
import { authToken } from "@/lib/auth-http";
import { requireAdmin } from "@/modules/auth/service";
import { CommerceError } from "@/modules/commerce/service";
import { OrdersWorkspace } from "@/components/admin/orders-workspace";
export const metadata = { title: "Administración de pedidos" };
export default async function Page() {
  try {
    await requireAdmin(await authToken());
  } catch (e) {
    if (!(e instanceof CommerceError)) throw e;
    return (
      <main id="contenido" className="container page">
        <h1>Acceso restringido</h1>
        <p>Necesitas una cuenta administradora activa y verificada.</p>
        <Link className="button" href="/cuenta">
          Ir a mi cuenta
        </Link>
      </main>
    );
  }
  return (
    <main id="contenido" className="container page">
      <p className="eyebrow">Gestión de SJ AURUM</p>
      <h1>Pedidos</h1>
      <nav className="admin-toolbar" aria-label="Administración">
        <Link href="/admin/beneficios">Garantías y fidelización</Link>
        <Link href="/admin/comercial">Clientes y gestión comercial</Link>
        <Link href="/admin/envios">Envíos y cobertura</Link>
        <Link href="/admin">Catálogo e inventario</Link>
        <Link href="/admin/pedidos" aria-current="page">
          Pedidos
        </Link>
        <Link href="/admin/biblioteca">Fotografías y colecciones</Link>
      </nav>
      <p className="notice">
        {process.env.APP_ENV === "showcase"
          ? "Compras simuladas con datos ficticios. Puedes revisar el pedido y gestionar manualmente su preparación y entrega. Los cambios aparecen en los pedidos del visitante; no hay cobros, correos ni despachos reales."
          : "Pedidos de ejemplo con pagos Sandbox, sin despachos reales. Los eventos de envío se muestran en sus pedidos. Las reservas vencen a los 15 minutos."}
      </p>
      <OrdersWorkspace />
    </main>
  );
}

import type { Metadata } from "next";
import "@fontsource/playfair-display/latin-500.css";
import "@fontsource/playfair-display/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "./globals.css";
import { ShopProvider } from "@/components/shop-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { catalog } from "@/modules/commerce/service";
import { getDb } from "@/lib/db";
import { connection } from "next/server";
import { publicSnapshot } from "@/lib/public-cache";

export const metadata: Metadata = {
  metadataBase: new URL(
    "https://sj-aurum.arangoescobarjohansammir.workers.dev",
  ),
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "SJ AURUM · Demo de comercio electrónico",
    description:
      "Explora el catálogo, prueba una compra simulada y descubre una experiencia de joyería con administración privada.",
    type: "website",
    locale: "es_CO",
    images: [
      { url: "/images/hero.jpg", alt: "SJ AURUM, joyería y accesorios" },
    ],
  },
  twitter: { card: "summary_large_image" },
  title: {
    default: "SJ AURUM · El brillo que te distingue",
    template: "%s | SJ AURUM",
  },
  description: "SJ AURUM. Joyería y accesorios de oro laminado en Colombia.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await connection();
  const [products, settings] = await Promise.all([
    catalog(),
    publicSnapshot("store-header", () =>
      getDb().commercialSettings.findUnique({
        where: { id: "store" },
        select: {
          announcement: true,
          storeName: true,
          contactEmail: true,
          contactPhone: true,
        },
      }),
    ),
  ]);
  return (
    <html lang="es-CO">
      <body>
        <a className="skip-link" href="#contenido">
          Saltar al contenido
        </a>
        <ShopProvider
          initialProducts={products}
          showcase={process.env.APP_ENV === "showcase"}
          sandboxPayments={process.env.SHOWCASE_PAYMENT_PROVIDER === "wompi"}
        >
          <Header />
          {settings?.announcement && (
            <aside
              className="container notice"
              aria-label="Anuncio de la tienda"
            >
              {settings.announcement}
            </aside>
          )}
          {children}
          <Footer />
          {settings && (settings.contactEmail || settings.contactPhone) && (
            <section className="container" aria-label="Contacto comercial">
              <p>
                {settings.storeName} · {settings.contactEmail} ·{" "}
                {settings.contactPhone}
              </p>
            </section>
          )}
        </ShopProvider>
      </body>
    </html>
  );
}

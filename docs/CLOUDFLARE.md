# Cloudflare: preparación y validación

Estado al 3 de diciembre de 2026: **demo publicada con compra simulada; sin operaciones reales**.
[Abrir la demo](https://sj-aurum.arangoescobarjohansammir.workers.dev).
La tienda conserva sus comandos habituales de Next.js. La compilación de Workers
es una alternativa en evaluación; compilar no demuestra que todas las funciones
puedan ejecutarse dentro del plan gratuito.

## Ejecutar la comprobación local

El CLI `cf` requiere Node 22.23.0 o una versión admitida más reciente.
Con Node 22.23.0 instalado:

```powershell
npm ci
npm run build:vinext
npm run start:vinext -- --host 127.0.0.1 --port 4173
```

Para comprobarlo sin sustituir la instalación de Node del equipo:

```powershell
npx --yes --package=node@22.23.0 node node_modules/vite/bin/vite.js build
npx --yes --package=node@22.23.0 node --env-file=.env.showcase.local node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173
```

`vite.config.ts` desactiva la lectura del `.env` de desarrollo. Las claves de
Envíoclick y Resend locales no se trasladan a la demo pública. Wompi se habilita
exclusivamente en Sandbox mediante cuatro secretos del Worker; véase
[Wompi público](WOMPI_PUBLICO.md).
`.cloudflare/`, `.dev.vars` y sus variantes quedan fuera de Git. No se ha
añadido un comando de publicación mientras la adaptación está incompleta.

## Comprobaciones y trabajo pendiente

- Compilación de Workers: comprobada con Node 22.23.0.
- Arranque del emulador y consultas a Neon: comprobados. Prisma genera un
  cliente adicional con runtime `cloudflare`; cada petición cierra su cliente
  después de terminar la respuesta, sin compartir conexiones entre peticiones.
- Fotografías: el adaptador de Workers usa el binding Images y conserva los
  límites de tamaño y dimensiones. Falta probar una subida autenticada en
  Cloudflare. El servidor Node conserva Sharp.
- Autenticación: la demo verifica los JWT de Access (firma RS256, emisor,
  audiencia, fechas y correo del propietario). Las API administrativas
  rechazan peticiones sin identidad válida. Las pruebas de firmas y claims
  pasan. El propietario confirmó que entra y consulta productos y pedidos
  desde internet. Las cuentas habituales de desarrollo conservan scrypt.
- Persistencia: Neon conectado mediante TLS, 13 migraciones aplicadas, datos
  ficticios y propietario preparados. No se copiaron clientes de desarrollo.
- Demo pública: checkout habilitado en modo `showcase` con destinatario ficticio
  obligatorio, total calculado por el servidor, pago simulado e historial por
  visitante. Los reintentos son idempotentes. No consume inventario ni cupones,
  solo contacta a Wompi Sandbox y no encola correos. Límite de 20 pedidos por sesión.
  El registro público queda sustituido por un espacio de visitante sin datos
  personales. La prueba de integración verifica también aislamiento, rechazo
  de datos alterados y ausencia de movimientos y correos.
- Rendimiento: copia pública incluida en el despliegue para la primera visita,
  con actualización en segundo plano y caché de 30 segundos, sin registros de
  clientes ni sesiones. En el emulador, portada y API de catálogo repetidas
  tardaron unos 30 ms; primeras peticiones tardaron entre 6 y 13 segundos.
  Estos resultados no representan mediciones del hosting. Falta mejorar la
  primera visita y medir navegación y CPU pública. El plan gratuito limita
  CPU a 10 ms por petición; el emulador no certifica ese límite.
- Despliegue: publicado después de ampliar los permisos OAuth de Workers.
  Versión de validación: `3e8bbbd2-2c4e-49db-bd72-51047c51056d`.
- Comprobaciones públicas: portada, catálogo y fotografías responden 200;
  `/admin` redirige a Access; `/api/admin/orders` responde 401 tanto sin
  identidad como con un JWT falsificado. El propietario confirmó acceso real.
  Chrome cargó la portada sin errores de JavaScript.
- Medición pública puntual desde el equipo de desarrollo: respuesta completa
  de portada 2,59 s inicial y 0,17 s repetida; catálogo 0,68 s. En otra visita
  de Chrome, DOM disponible a 3,51 s y carga a 4,36 s. No son percentiles de
  usuarios reales ni certifican rendimiento móvil o el presupuesto de CPU.
- Compra pública móvil: verificada a 390 px, desde catálogo y bolsa hasta
  confirmación con cupón y consulta del pedido. Otro contexto de navegador no
  puede ver el pedido. Sin errores JavaScript ni infracciones graves/críticas
  de accesibilidad en la pantalla de pedidos.
- Medición posterior: LCP 2,56 s en móvil y 3,47 s en escritorio, sin emulación
  de red lenta; sin desbordamiento horizontal. Son muestras puntuales.
- Optimización publicada: LCP de 1,77 s en móvil y 1,56 s en escritorio en
  muestras sin red limitada; carga completa de 2,05 s y 2,17 s. No equivale a
  una garantía para todos los dispositivos. Compra pública completa verificada
  de nuevo después del cambio, con aislamiento y accesibilidad.
- Operación: comprobación programada de disponibilidad cada 30 minutos y copia
  cifrada diaria con restauración en PostgreSQL temporal. Ver `OPERACION.md`
  para consultar los resultados y recuperar copias.

## Configuración privada

`.env.showcase.local` contiene la conexión Neon y la configuración de Access.
`.dev.vars` contiene los bindings secretos para el despliegue; ambos archivos
están excluidos de Git. No copiar el `.env` de desarrollo ni sus proveedores.
Mantener `APP_ENV=showcase`. `DEMO_CHECKOUT_ENABLED=true` habilita únicamente
la simulación; cambiarlo a `false` cierra la confirmación de pedidos. Nunca
habilitar desarrollo en el sitio público.

Para consultar el estado de migraciones sin mostrar la contraseña:

```powershell
node scripts/showcase-db.mjs status
```

## Actualizar la copia pública antes de publicar

```powershell
node --import tsx scripts/showcase-snapshot.ts
npx --yes --package=node@22.23.0 node node_modules/vite/bin/vite.js build
```

Solo incluye catálogo, colecciones y contacto comercial público. En un Worker
nuevo se muestra esa copia mientras se consulta Neon en segundo plano. Los
precios y existencias de cada compra siempre se validan en la base actual.

## Pruebas de compra

```powershell
node --import tsx scripts/showcase-checkout-test.ts
$env:SHOWCASE_URL="https://sj-aurum.arangoescobarjohansammir.workers.dev"
node scripts/showcase-browser.mjs
```

La prueba de integración elimina solo sus propias fixtures. La prueba de
navegador deja un pedido ficticio visible en administración para comprobarlo.

## Referencias

- [Next.js en Cloudflare y vinext](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)
- [Límites de Workers](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare Access para Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
- [Precios y límites de Images](https://developers.cloudflare.com/images/pricing/)

Vinext está en beta. Mantener la compilación original de Next.js y verificar
ambas rutas antes de elegir la plataforma definitiva.

<p align="center">
  <img src="public/brand/sj-aurum.png" alt="SJ AURUM" width="180" />
</p>

<h1 align="center">SJ AURUM</h1>
<p align="center">Plataforma e-commerce full-stack de joyería y accesorios de oro laminado para Colombia.</p>
<p align="center"><strong>El brillo que te distingue.</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-20232A?logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma" alt="Prisma" />
</p>

> **Estado: desarrollo (v0.1.0).** Comercio real deshabilitado. No se realizan cobros ni despachos reales. Los productos, tarifas y condiciones son ejemplos; las cuentas están limitadas a desarrollo.

## Descripción

SJ AURUM reúne una tienda responsive y un panel administrativo en una aplicación full-stack. Su objetivo es centralizar el catálogo, inventario, pedidos y experiencia de compra, con importes en COP y preparación para integraciones comerciales en Colombia. El desarrollo es incremental y parte de referencias de diseño de Stitch y la identidad visual de la marca.

## Funcionalidades

| Módulo | Alcance actual |
| --- | --- |
| Tienda | Inicio, catálogo con búsqueda, filtros y orden, detalle con galería y variantes, favoritos locales y bolsa persistida. |
| Checkout | Cotización del servidor, cupones, tarifas por destino, pedidos de prueba y reservas de inventario de 15 minutos. |
| Cuentas | Registro, acceso, perfil, direcciones, verificación, recuperación y asociación de bolsa e historial. |
| Administración | Roles, catálogo, variantes, precios, colecciones, biblioteca de imágenes, ajustes de stock y auditoría. |
| Pedidos | Búsqueda, filtros, notas internas, cancelación y seguimiento manual. |
| Pagos | Widget Wompi Sandbox, verificación de eventos, sincronización, conciliación y solicitud de reembolso total. |
| Logística | Cobertura y tarifas manuales; integración de prueba con Envia.com y Envíoclick. |
| Correo | Bandeja local, Resend y cola persistente con worker y reintentos. |

## Stack tecnológico

| Capa | Tecnologías |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19.2, TypeScript 5.9, CSS, Fontsource |
| Backend | Node.js >= 22.12, Next.js Route Handlers, Zod 4 |
| Persistencia | PostgreSQL 17 local, Prisma 7.10.1, pg |
| Imágenes | Sharp 0.35.5 |
| Integraciones | Wompi, Envia.com, Envíoclick, Resend, ngrok para pruebas de webhooks |
| Desarrollo y calidad | npm, Webpack en desarrollo, TSX, Node.js Test Runner, Prettier, Git |

## Arquitectura

La aplicación organiza las rutas HTTP y las interfaces en `src/app`, separa las reglas de negocio en módulos y utiliza Prisma para acceder a PostgreSQL. El worker de correo se ejecuta por separado. El siguiente diagrama es una vista lógica simplificada de la estructura del repositorio.

```mermaid
flowchart TD
    A[Cliente / Administración] --> B[Next.js App Router]
    B --> C[Route Handlers]
    C --> D[Módulos de dominio]
    D --> E[Prisma ORM]
    E --> F[(PostgreSQL)]
    D --> G[Wompi Sandbox]
    G -->|Eventos| C
    D --> H[Proveedores logísticos de prueba]
    F --> I[Worker de correo]
    I --> J[Resend / Bandeja local]
```

### Estructura del repositorio

```text
sj-aurum/
├── docs/                 # Guías técnicas y estado
├── prisma/               # Esquema, migraciones y seed
├── public/               # Marca y recursos visuales
├── scripts/              # Desarrollo, workers y pruebas de integración
├── src/
│   ├── app/              # Páginas, administración y API
│   ├── components/       # Componentes de interfaz
│   ├── lib/              # Utilidades HTTP, datos y moneda
│   └── modules/          # admin, auth, cart, catalog, commerce,
│                         # mail, payments y shipping
├── tests/                # Pruebas unitarias
├── .env.example          # Plantilla de configuración
└── package.json          # Dependencias y comandos
```

### Persistencia y reglas de negocio

El esquema Prisma contiene entidades para productos, variantes, colecciones, imágenes, clientes, sesiones, direcciones, bolsa, cupones, pedidos, pagos, reembolsos, movimientos de inventario, envíos, auditoría y cola de correo. Las reservas y liberaciones de stock utilizan transacciones serializables y restricciones SQL; los intentos de pedido incorporan claves de idempotencia. Los importes se recalculan en el servidor.

## Desarrollo local

Requisitos: Node.js >= 22.12 y npm. El lanzador de PostgreSQL local está documentado como verificado en Windows.

```bash
npm ci
npm run db:local
```

Mantener la primera terminal abierta. El lanzador crea las bases `aurum_dev` y `aurum_test` en `127.0.0.1:55432`, y un `.env` privado si no existe. En otra terminal:

```bash
npm run db:deploy
npm run db:seed
npm run dev
```

Abrir <http://127.0.0.1:3000>. El seed conserva precios e inventario existentes y solo crea ejemplos ausentes. El lanzador no sobrescribe un `.env` existente. Los datos locales persisten en `.local/`.

### Configuración

Consultar [`.env.example`](.env.example). No publicar valores reales ni credenciales. `APP_URL` debe coincidir con el origen visitado, incluido el puerto.

| Variables | Finalidad |
| --- | --- |
| `DATABASE_URL`, `APP_URL`, `APP_ENV` | Base de datos y entorno |
| `DEMO_CHECKOUT_ENABLED`, `COMMERCE_ENABLED` | Control de checkout de prueba y estado comercial |
| `AUTH_SECRET` | Configuración de autenticación |
| `WOMPI_*` | Configuración de pagos Sandbox |
| `ENVIOCLICK_*` | Proveedores logísticos |
| `MAIL_PROVIDER`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_ALLOWED_RECIPIENTS`, `MAIL_APP_URL`, `LOCAL_MAIL_DIRECTORY` | Correo y bandeja local |

El checkout de prueba requiere `APP_ENV=development` y `DEMO_CHECKOUT_ENABLED=true`; el lanzador local los configura. Mantener `COMMERCE_ENABLED=false`. No usar credenciales de producción. La plantilla incluye otras variables: consultar las guías de cada módulo antes de configurarlas.

### Administración y correo

- `/admin`: catálogo e inventario; requiere rol ADMIN. No hay credenciales predeterminadas. Consultar [Administración](docs/ADMINISTRACION.md).
- `/admin/pedidos`: gestión de pedidos de prueba.
- `/admin/biblioteca`: fotografías y colecciones.
- `/admin/envios`: cobertura y tarifas.
- `/cuenta`: registro y gestión de cuentas de desarrollo.
- `npm run mail:local -- cliente@example.invalid`: consulta de mensajes locales.
- `npm run mail:watch`: worker de correo; consultar la guía antes de habilitar Resend.

## Pruebas y calidad

```bash
npm run typecheck
npm test
npm run build
npm audit
```

| Área | Comandos |
| --- | --- |
| Comercio | `npm run test:integration`, `npm run test:http` |
| Cuentas | `npm run test:auth`, `npm run test:auth-http` |
| Administración | `npm run test:admin`, `npm run test:admin-http` |
| Pedidos | `npm run test:admin-orders`, `npm run test:admin-orders-http` |
| Catálogo y medios | `npm run test:catalog-media`, `npm run test:catalog-media-http` |
| Pagos | `npm run test:payments`, `npm run test:payments-http` |
| Envíos | `npm run test:shipping`, `npm run test:shipping-http`, `npm run test:envioclick` |
| Correo | `npm run test:mail`, `npm run test:mail-auth` |

Las pruebas de integración requieren PostgreSQL local; las HTTP requieren además el servidor correspondiente activo. Usar exclusivamente la base de pruebas `aurum_test` para integración, nunca producción. Las pruebas de pagos HTTP requieren configuración Sandbox. Los resultados históricos están registrados en [Estado](docs/ESTADO.md); no representan una certificación de producción.

## Seguridad y decisiones técnicas

- Sesiones con cookies HttpOnly y SameSite, tokens almacenados como hash y controles de origen.
- Validación Zod, límites de cuerpo y frecuencia de solicitudes.
- Autorización por roles y comprobación de propiedad de recursos privados.
- Idempotencia, auditoría y protección transaccional de inventario y cupones.
- Credenciales locales excluidas mediante `.gitignore`; integraciones comerciales productivas bloqueadas.

Estas medidas no sustituyen una auditoría integral de seguridad. La expiración de reservas se procesa bajo demanda o con `npm run reservations:expire`; falta un proceso periódico monitorizado para producción.

## Estado de integraciones y próximos pasos

| Integración | Estado documentado |
| --- | --- |
| Wompi | Widget Sandbox abierto correctamente; pago completo y entrega externa del webhook pendientes de verificación. |
| Envia.com | Integración Sandbox implementada; cotización y guía externas aún sin verificar satisfactoriamente. |
| Envíoclick | Cotización y guía ficticia Sandbox aceptadas según el registro del 27/11/2026; no prueba despacho real. |
| Resend | Primer correo de prueba recibido según la documentación; destinatario restringido y dominio propio pendiente. |

Antes de publicar: completar catálogo y políticas comerciales, validar pagos y logística de extremo a extremo, endurecer autenticación y retención de datos, programar vencimientos, ampliar pruebas de accesibilidad y rendimiento, configurar almacenamiento, hosting, HTTPS, copias de seguridad y monitoreo.

## Documentación técnica

- [Estado y alcance](docs/ESTADO.md) · [Auditoría](docs/AUDITORIA.md)
- [Cuentas](docs/CUENTAS.md) · [Administración](docs/ADMINISTRACION.md)
- [Pedidos](docs/PEDIDOS-ADMIN.md) · [Catálogo y medios](docs/CATALOGO-MEDIA.md)
- [Pagos Wompi](docs/PAGOS-WOMPI.md) · [Envíos](docs/ENVIOS.md)
- [Envia.com Sandbox](docs/ENVIA-SANDBOX.md) · [Envíoclick](ENVIOCLICK.md)
- [Correos](docs/CORREOS.md) · [Procedencia de imágenes](docs/asset-sources.json)

## Autor

[Johan Escobar](https://github.com/johanescobar-dev) — proyecto de desarrollo de software para SJ AURUM.

No se incluye una licencia de distribución en esta versión del repositorio.

### Administración comercial

En /admin/comercial se gestionan clientes, cupones, promociones automáticas y ajustes comerciales de prueba. Consulta [la guía de administración comercial](docs/ADMINISTRACION-COMERCIAL.md). Validación: npm run test:commercial y npm run test:commercial-http.

### Garantías y fidelización

Certificados privados de ejemplo para pedidos nuevos pagados y entregados; AURUM PRIVILEGE con reglas configurables, saldo, historial y canjes. Administración en /admin/beneficios y clientes en /privilege. [Guía del módulo](docs/GARANTIAS-FIDELIZACION.md).

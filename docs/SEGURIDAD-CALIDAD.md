# Seguridad y calidad — revisión del 2 de diciembre de 2026

## Cambios realizados

- Dependencia indirecta cross-spawn actualizada para corregir GHSA-ghv9-86vm-4v8m (inyección de comandos en Windows). npm audit final: cero vulnerabilidades conocidas; esto no equivale a certificar que el sitio no tenga vulnerabilidades.
- Administradores: sesión absoluta de una hora, comprobada en servidor incluso para sesiones antiguas con vencimiento más largo. Un nuevo inicio de sesión revoca las sesiones anteriores de esa cuenta. Las cuentas de clientes mantienen su duración previa. Pruebas de revocación, rol, verificación y sesión antigua incluidas en test:admin.
- CSP con nonce aleatorio por respuesta y strict-dynamic. Sin unsafe-eval en la compilación de producción; desarrollo lo requiere para depuración. Zod usa validación sin JIT en el navegador. Scripts inline sin nonce bloqueados mediante una prueba de inyección en la respuesta HTML.
- Marcos externos restringidos a checkout.wompi.co; objetos y base URI bloqueados. Se mantienen las cabeceras contra sniffing, enmarcado y permisos innecesarios. Las páginas dinámicas se sirven sin caché compartida; recursos estáticos e imágenes conservan su tratamiento propio.
- Contraste del dorado ajustado a #76551d tras detectar fallos con axe. Se conservaron foco visible, enlace de salto y movimiento reducido.
- Tamaño responsive del logotipo; consultas independientes de layout en paralelo; consulta del catálogo deduplicada dentro de cada render con React.cache, sin mantener existencias en caché entre solicitudes.

## Verificaciones ejecutadas

- TypeScript y compilación optimizada correctos.
- Pruebas unitarias: 14 aprobadas.
- Integración: comercio (última unidad, reintento, cancelación, precios y cupones), cuentas, administración, pedidos, catálogo multimedia, envíos, pagos, gestión comercial, beneficios y correo. Base aurum_test; proveedores simulados.
- HTTP: sesión, origen, validación, tamaño de cuerpo, permisos, privacidad, conflictos y revocación en comercio y todos los módulos administrativos, incluidos pagos y certificados.
- Navegador Chrome: inicio, catálogo, acceso a cuenta, bolsa, acceso restringido y garantías a 390 y 1440 px. Cero infracciones detectadas por axe para WCAG 2 A/AA y 2.1 AA en esas vistas; sin desbordamiento horizontal y con enlace de salto accesible por teclado.
- Panel autenticado: catálogo, pedidos, biblioteca, envíos, gestión comercial y beneficios, esperando a que carguen sus datos antes de analizar accesibilidad. Cuenta temporal desactivada y sesiones revocadas al terminar.
- Recorrido móvil: producto → agregar a bolsa → destinatario y tarifa → resumen → reserva → apertura de widget simulado → cancelación. La reserva se libera también si falla la prueba. El widget se sustituye por una fixture; no se realiza un pago externo.
- Pagos a nivel de servicio: aprobación concurrente, rechazo, pago tardío, firma, consulta al proveedor simulado, reembolso y timeout. Envíos, certificados y puntos se verifican en sus pruebas de integración; no se genera una guía real.
- Comparación de 201 archivos versionados con los secretos locales del .env: sin coincidencias. No es un análisis completo del historial de Git.

## Rendimiento local

Medición con npm run start, Chrome sin limitación de CPU/red, inicio público y contexto nuevo para cada anchura. Una muestra por tamaño; no es Lighthouse ni Core Web Vitals de usuarios reales ni una comparación estadística antes/después.

| Anchura | Primer byte | DOM listo | LCP | CLS | Recursos transferidos |
| --- | --- | --- | --- | --- | --- |
| 390 px | 28 ms | 842 ms | 916 ms | 0,0083 | 261 KB |
| 1440 px | 24 ms | 135 ms | 172 ms | 0,0008 | 284 KB |

## Repetir las comprobaciones

Con dependencias instaladas y Google Chrome disponible:

1. Iniciar PostgreSQL local con npm run db:local.
2. Aplicar migraciones con npm run db:deploy y compilar con npm run build.
3. Iniciar la compilación con npm run start en 127.0.0.1:3000. APP_ENV continúa en development: compilar no habilita ventas reales.
4. En otra terminal ejecutar npm run test:browser y npm run test:performance.
5. Ejecutar las suites test, test:integration, test:auth, test:admin, test:admin-orders, test:catalog-media, test:shipping, test:payments, test:commercial, test:benefits, test:mail y test:mail-auth. Las suites HTTP requieren el servidor local activo.

Las pruebas de navegador crean datos ficticios en aurum_dev; las suites de integración usan aurum_test. No ejecutar sobre una tienda pública. Los informes de navegador se ignoran en Git. Para volver a editar con recarga automática, detener npm run start e iniciar npm run dev.

## Límites y pendientes antes de ventas reales

Esta revisión no es una auditoría independiente ni una certificación WCAG. Quedan pruebas manuales con lectores de pantalla, navegadores adicionales, red móvil limitada, carga de tráfico y el alojamiento final. La protección administrativa añadida no es segundo factor: MFA o passkeys queda pendiente para la puesta en producción.

Se mantienen cerradas las ventas reales. Deben verificarse HTTPS y cabeceras del alojamiento, copias de seguridad y restauración, supervisión, recepción real de eventos y un recorrido Sandbox externo de Wompi/Envíoclick. Las pruebas automatizadas de proveedores descritas aquí usan simulaciones y no acreditan disponibilidad externa. No se envían correos comerciales ni despachos reales durante esta revisión.

Referencias: [sesiones OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [CSP Next.js](https://nextjs.org/docs/app/guides/content-security-policy), [aviso cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m). La implementación de Next.js se contrastó también con la documentación instalada de esta versión.

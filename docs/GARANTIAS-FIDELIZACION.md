# Garantías y AURUM PRIVILEGE

## Acceso
- Administración: /admin/beneficios.
- Clientes: /privilege, enlazado desde Mi cuenta. Requiere cuenta activa y correo verificado.
- Certificados: enlace privado desde /pedidos; administración también puede abrirlos desde la ficha del cliente en /admin/comercial.

Todo el módulo es de ejemplo: no acredita materiales, no promete garantías reales, no concede dinero ni genera entregas de recompensas.

## Condiciones y certificados
La configuración permite definir título, texto y duración opcional desde la entrega. Los valores iniciales indican que las condiciones están pendientes de aprobación, sin duración definida.
Cada pedido nuevo conserva una copia de esas condiciones y de la regla de puntos. El checkout permite consultarlas antes de confirmar. Los cambios de reglas invalidan resúmenes anteriores; no modifican pedidos ya creados.
El certificado se emite una sola vez al registrar un pedido pagado, con pago aprobado, sin solicitud de reembolso y entregado. Contiene número único, pedido, fecha del pedido, emisión, productos, condiciones y vencimiento si aplica. Puede imprimirse o guardarse como PDF mediante el navegador.
Una devolución o reembolso anula el certificado. Mientras hay solicitud de reembolso se muestra en revisión. La consulta exige la sesión propietaria o una cuenta administradora verificada.
Los pedidos anteriores a esta función no reciben certificados ni puntos retroactivos.

## Acumulación
Regla inicial de ejemplo: 1 punto por cada $10.000 COP en productos después de descuentos, sin incluir envío. Se redondea hacia abajo.
Se acumula al entregar el pedido pagado de una cuenta; no se asignan puntos por coincidencia de correo de pedidos de invitados.
La regla se conserva al crear el pedido. Pausar el programa impide canjes nuevos y acumulación para pedidos nuevos; los pedidos anteriores conservan sus condiciones.
Los puntos de ejemplo no vencen. Un evento único por pedido evita duplicados. Las devoluciones y reembolsos revierten una vez los puntos originales.
Si el cliente ya gastó esos puntos, el saldo contable puede quedar negativo: no podrá seguir canjeando, las siguientes acumulaciones compensarán el saldo y un administrador no podrá completar canjes pendientes con saldo negativo.

## Recompensas y canjes
El administrador crea el catálogo con nombre, descripción, coste, existencias disponibles y estado. No se cargan beneficios comerciales inventados. El límite del catálogo de prueba es 100 recompensas.
El cliente confirma el coste y solicita el canje. El servidor verifica identidad, saldo, versión y existencias; descuenta puntos y reserva una unidad en la misma transacción. No admite cantidades ni saldos enviados por el cliente.
La referencia del intento se conserva en la pestaña para reintentar sin duplicar el canje. La confirmación aparece en pantalla y en el historial; no se envía un correo específico de canje ni se genera un cupón.
Administración marca el canje como completado en pruebas o cancelado. Cancelar devuelve puntos y existencias una sola vez. Las resoluciones finales no se vuelven a editar. La nota de resolución se muestra al cliente.
No se generan recogidas, envíos ni QR sin una función adicional definida.

## Historial y seguridad
La ficha administrativa del cliente muestra su saldo y los últimos 20 certificados. El cliente ve los últimos 50 movimientos y canjes; el saldo incluye todos sus movimientos.
Las reglas, recompensas y resoluciones guardan auditoría y control de versión. No hay endpoint de modificación libre de puntos por el cliente.
Los ganchos de entrega, devolución y reembolso comparten transacción con los cambios de estado del pedido.

## Verificación
npm run db:deploy
npm run db:generate
Reiniciar npm run dev después de regenerar Prisma.

Pruebas:
- npm run test:benefits
- npm run test:benefits-http
- npm run test:payments
- npm run test:shipping
- npm run test:integration
- npm run build

Las pruebas de servicio usan aurum_test y restauran las reglas. Las pruebas HTTP crean una cuenta local y revocan sus permisos al terminar.

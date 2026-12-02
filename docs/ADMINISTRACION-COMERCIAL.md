# Administración comercial

Acceso: /admin/comercial o el enlace «Clientes y gestión comercial» en el panel. Requiere una cuenta administradora activa con correo verificado. Continúa siendo un entorno de pruebas.

## Clientes
Búsqueda por nombre o correo, resultados de 20 en 20 y ficha con estado de verificación, nota interna y los últimos 20 pedidos asociados a la cuenta. No se asignan pedidos de invitados por coincidencia de correo.
Suspender una cuenta revoca sus sesiones y enlaces de verificación o recuperación. Reactivarla requiere un nuevo inicio de sesión. Las cuentas administradoras están protegidas. No se modifica correo, contraseña ni rol desde este panel.

## Cupones
Crear, editar, activar y desactivar. Código único sin cambios posteriores, descuento porcentual entre 1 y 90, mínimo de productos, límite de usos y fechas de inicio y fin.
El cupón se reserva al crear el pedido y libera su uso si se cancela o vence la reserva, según el comportamiento existente. No se puede reducir el límite por debajo de los usos actuales. No se eliminan cupones referenciados por pedidos.

## Promociones
Descuento automático general sobre el subtotal de productos, condicionado al mínimo y a las fechas. Si coinciden varias, se aplica la de mayor porcentaje; el identificador resuelve empates de forma estable.
Un cupón introducido y válido sustituye la promoción automática, aunque su porcentaje sea menor. No se acumulan descuentos. Un cupón inválido produce un error, no se ignora silenciosamente.
La selección, porcentaje y nombre de promoción se reflejan en la cotización; el pedido conserva descuento y nombre aplicado. Cambiar una promoción o cupón invalida el resumen anterior antes de confirmar la compra.
Las fechas del formulario se introducen en la hora local del equipo y se guardan en UTC.

## Configuración
Nombre comercial, correo y teléfono de contacto, anuncio público y mínimo de compra en productos antes de descuentos. El anuncio aparece bajo la cabecera; el contacto aparece al pie. El nombre se usa en ese bloque de contacto; no sustituye el logotipo ni los metadatos de marca.
No modifica claves, proveedores, moneda, impuestos, políticas legales ni habilita producción. Las variables técnicas permanecen en .env.

## Auditoría y concurrencia
Cada modificación guarda autor, motivo y valores anteriores y posteriores. Las versiones evitan sobrescribir ediciones concurrentes. Los datos de clientes y notas no se incluyen en respuestas públicas. Las API comprueban permisos, origen, tamaño de cuerpo y límite de solicitudes.

## Comprobación
- npm run db:deploy
- npm run db:generate (reiniciar npm run dev después de regenerar el cliente)
- npm run test:commercial
- npm run test:commercial-http (requiere servidor local en el puerto 3000)
- npm run test:integration
- npm test
- npm run build

Las pruebas comerciales usan aurum_test; las HTTP crean una cuenta de prueba en aurum_dev y revocan su rol al finalizar.

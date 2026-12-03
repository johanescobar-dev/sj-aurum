# Wompi Sandbox en el portafolio

La demo usa exclusivamente `https://sandbox.wompi.co/v1/` y claves con prefijos
de prueba. `APP_ENV=showcase`, `SHOWCASE_PAYMENT_PROVIDER=wompi` y
`WOMPI_ENVIRONMENT=sandbox` habilitan esta integración. Las cuatro claves se
guardan como secretos del Worker, nunca en Git. Solo la llave pública se entrega
al Widget; la llave privada y los secretos de integridad/eventos no llegan al navegador.

## Experiencia del visitante

1. Agregar productos, elegir ciudad y revisar el total.
2. Crear la reserva de prueba. Todavía **no está pagada**.
3. En Pedidos, seleccionar **Probar pago con Wompi**.
4. Usar los datos ficticios y una tarjeta oficial de Sandbox:
   `4242 4242 4242 4242` aprueba y `4111 1111 1111 1111` rechaza.
   Fecha futura y CVC de tres dígitos. No usar una tarjeta real.
5. Consultar el resultado en Pedidos. Si el pago falla se puede crear una
   nueva reserva. Las reservas vencen a los 15 minutos.

El formulario pertenece a Wompi. La aplicación no recibe ni almacena números
de tarjeta o CVC. El destinatario almacenado sigue siendo ficticio; no salen
correos ni despachos. El inventario de demostración no se consume.

## Confirmación y protección

URL de eventos configurada en el panel Sandbox:

`https://sj-aurum.arangoescobarjohansammir.workers.dev/api/payments/wompi/events`

Esta URL recibe POST de Wompi, no es una página para abrir en el navegador.
Cada evento se valida mediante su firma y el servidor consulta la transacción
a Wompi antes de cambiar el pedido. También se comprueban referencia, importe,
moneda y propietario cuando la consulta procede del visitante. Volver del
formulario o recibir un callback no equivale por sí solo a una aprobación.
Eventos repetidos no duplican el procesamiento; un pago aprobado después del
vencimiento queda en revisión. Nunca se aceptan claves o eventos de producción.

Los pedidos antiguos `DEMO-...` conservan su simulación interna. Los nuevos
`DEMO-WOMPI-...` requieren respuesta de Wompi y muestran ese proveedor en el
panel. La generación de guías con transportadoras permanece deshabilitada.

## Verificación

```powershell
npm test
node --import tsx scripts/showcase-wompi-test.ts
$env:SHOWCASE_URL="https://sj-aurum.arangoescobarjohansammir.workers.dev"
$env:SHOWCASE_WOMPI="true"
node scripts/showcase-browser.mjs
node scripts/showcase-wompi-browser.mjs
# Para aislar la entrega del webhook, crear antes otra reserva con showcase-browser.
$env:WOMPI_WEBHOOK_ONLY="true"
node scripts/showcase-wompi-browser.mjs
```

La integración de base de datos usa respuestas ficticias controladas y retira
sus propios registros. La prueba de navegador crea una reserva y comprueba
que el botón de Wompi esté disponible; completar el formulario y verificar el
evento es una comprobación adicional con el Sandbox real.

Referencias: [Widget](https://docs.wompi.co/docs/colombia/widget-checkout-web/),
[eventos](https://docs.wompi.co/docs/colombia/eventos/),
[tarjetas de prueba](https://docs.wompi.co/docs/colombia/datos-de-prueba-en-sandbox/).

El transporte usa `redirect: "manual"` y rechaza respuestas no exitosas,
incluidas redirecciones, para ser compatible con Workers sin reenviar credenciales.

## Estado de validación — 3 de diciembre de 2026

- Compilaciones de Next y Workers, tipos y 21 pruebas unitarias correctos.
- Aprobación, rechazo, vencimiento, idempotencia y protección del inventario
  verificados en integración de base de datos con respuestas controladas.
- Wompi Sandbox aprobó la tarjeta oficial en el formulario público.
- El flujo completo al pulsar «Volver al comercio» dejó el pedido PAID y
  el pago APPROVED, verificados mediante consulta del servidor a Wompi.
- El endpoint público respondió 200 a un evento firmado de comprobación y
  consultó la transacción real de Sandbox antes de actualizar el pedido.
- Entrega automática de Wompi confirmada después de guardar la URL de eventos
  en Sandbox. La prueba bloqueó `/api/payments/sync` y no pulsó «Volver al
  comercio»: el pedido pasó a PAID con pago APPROVED exclusivamente por el webhook.
  Pedido de comprobación: `DEMO-WOMPI-7CD05951-5558-49AE-AEDC-32D443E5429C`.
  Esta verificación usó el Sandbox real, sin enviar un evento firmado manualmente.

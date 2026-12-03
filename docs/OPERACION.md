# Operación de la demo de portafolio

Sitio: https://sj-aurum.arangoescobarjohansammir.workers.dev

Para presentarlo en el portafolio, usar un enlace o botón «Ver demo» que abra
una pestaña nueva. La aplicación bloquea su inserción en iframes como protección
contra clickjacking. La administración permanece privada en `/admin`.

## Disponibilidad

GitHub Actions → **Showcase availability** comprueba la portada, catálogo y
rechazo del acceso administrativo anónimo a los minutos 7 y 37 de cada hora.
Se puede ejecutar manualmente con **Run workflow**. Un fallo deja la ejecución
en rojo; las notificaciones dependen de las preferencias de GitHub del usuario.
Los cron de GitHub pueden retrasarse y no son un servicio con SLA. Revisar que
las ejecuciones programadas sigan activas cuando el repositorio esté inactivo.

## Copias verificadas

GitHub Actions → **Encrypted showcase backup** se ejecuta diariamente a las
08:17 UTC (03:17 en Bogotá) y permite ejecución manual. Exporta el esquema
`public` completo con PostgreSQL 18, incluidos catálogo, pedidos y fotografías
almacenadas en base de datos. Cifra el dump con AES-256-GCM, descifra una copia
temporal y verifica que coincide. Restaura esa copia en un contenedor aislado,
comprueba las tablas principales y conserva únicamente el archivo cifrado.
El sitio y Neon no se modifican durante la comprobación.

Los artefactos `aurum-encrypted-<run_id>` duran 14 días. Descargar el artefacto
de la última ejecución verde. La clave está en `.local/backup-key.txt` del
equipo de desarrollo y en el secreto `BACKUP_ENCRYPTION_KEY` de GitHub; la URL
de Neon está en `SHOWCASE_DATABASE_URL`. Ninguna está en Git. Guardar una copia
de la clave en un gestor de contraseñas: sin ella el respaldo no es recuperable.

Verificado el 3 de diciembre de 2026:

- [Respaldo y restauración correctos](https://github.com/johanescobar-dev/sj-aurum/actions/runs/47186999811).
- [Comprobación de disponibilidad correcta](https://github.com/johanescobar-dev/sj-aurum/actions/runs/47186189040).
- Copia cifrada descargada a `.local/backups/verified-47186999811/` y descifrada
  en memoria con la clave local; se comprobó su formato PostgreSQL sin dejar
  un dump en texto claro en el equipo.

## Recuperación

1. Descargar y extraer `database.aurum` dentro de `.local/backups/`.
2. En la raíz del proyecto, cargar la clave y descifrar a un archivo nuevo:

```powershell
$env:BACKUP_ENCRYPTION_KEY = (Get-Content -Raw .local/backup-key.txt).Trim()
node scripts/backup-crypto.mjs decrypt .local/backups/database.aurum .local/backups/restore.dump
Remove-Item Env:BACKUP_ENCRYPTION_KEY
```

3. Crear una base PostgreSQL 18 **nueva y vacía**, separada de Neon activo.
   La tarea de GitHub contiene los comandos exactos usados en su base temporal.
   El dump recrea el esquema `public`; retirar solo ese esquema vacío del destino.
4. Restaurar con `pg_restore --no-owner --no-acl --exit-on-error` y comprobar
   catálogo, pedidos, medios y acceso antes de cambiar `DATABASE_URL` del Worker.
   No usar `--clean` contra la base activa.
5. Retirar el dump descifrado después de comprobar la recuperación.

El código y las migraciones se recuperan desde GitHub. La configuración de
Cloudflare Access y sus secretos se conserva por separado; no está incluida
en el dump de PostgreSQL.

## Alcance de la presentación

Es una demo interactiva, no un comercio habilitado para ventas reales. Los
visitantes usan destinatarios ficticios, pago simulado y pedidos de su sesión.
Los nuevos pedidos utilizan Wompi Sandbox con tarjetas de prueba; no se envían
correos ni se contacta a Envíoclick. Véase [Wompi público](WOMPI_PUBLICO.md). El administrador puede
gestionar catálogo, tarifas y seguimiento manual. Los límites gratuitos de
Cloudflare, Neon y GitHub siguen aplicando; no se contrató un plan de pago.

# asistencia-odoo

Worker de Cloudflare que pasa los fichajes del reloj Anviz (CrossChex Cloud) a Asistencias de Odoo.

## Como funciona

1. CrossChex avisa cada fichaje a `POST /webhook/crosschex`.
2. El Worker guarda la marca cruda en la D1 (`marks`).
3. Espera 10 segundos a que termine la rafaga de avisos y rehace en Odoo las asistencias del dia de ese empleado.

Reglas de armado de los tramos (`src/attendance`):

- Las marcas del dia se toman en orden: una marca comun abre un tramo y la siguiente lo cierra.
- El boton OUT del reloj siempre es salida: cierra el tramo abierto; si no hay ninguno abierto corrige la salida anterior, y si es la primera marca del dia queda un tramo de 0 horas (salida sin entrada).
- Los toques seguidos (cada uno a menos de 5 minutos del anterior) cuentan como una sola marca: la del boton OUT si alguien lo apreto, si no la primera.
- Si falta la ultima salida, el tramo queda abierto durante el dia y despues se cierra a la hora de fin del horario del empleado.
- Si alguien corrige un dia a mano en Odoo, el Worker no lo vuelve a tocar.

## Comandos

```txt
pnpm install
pnpm dev
pnpm test
pnpm typecheck
pnpm deploy
pnpm logs
```

El Worker desplegado y la base D1 se siguen llamando `telegram-employer-notifier`: renombrarlos cambia la URL del webhook cargada en CrossChex.

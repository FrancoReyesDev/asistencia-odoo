# asistencia-odoo

Worker de Cloudflare que pasa los fichajes del reloj Anviz (CrossChex Cloud) a Asistencias de Odoo.

## Como funciona

1. CrossChex avisa cada fichaje a `POST /webhook/crosschex`.
2. El Worker guarda la marca cruda en la D1 (`marks`).
3. Espera 10 segundos a que termine la rafaga de avisos y rehace en Odoo las asistencias del dia de ese empleado.

Reglas de armado de los tramos (`src/attendance`):

- Cada marca es entrada o salida segun el boton del reloj (sin apretar nada, el reloj manda entrada).
- Un tramo va de la primera entrada a la ultima salida antes de la entrada siguiente: las entradas repetidas no cuentan y de varias salidas seguidas vale la ultima.
- Una salida sin entrada antes no cuenta.
- Si falta la ultima salida, el tramo queda abierto durante el dia y despues se cierra a la hora de fin del horario del empleado.
- Si alguien corrige un dia a mano en Odoo, el Worker no lo vuelve a tocar.

## Comandos

```txt
pnpm install
pnpm dev
pnpm test
pnpm typecheck
pnpm run deploy
pnpm logs
```

El Worker desplegado y la base D1 se siguen llamando `telegram-employer-notifier`: renombrarlos cambia la URL del webhook cargada en CrossChex.

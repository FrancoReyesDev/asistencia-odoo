// Una marca es cada vez que alguien pone la cara en el reloj, con el boton de entrada o de salida.
// Cada dia arranca de cero: un tramo va de la primera entrada a la ultima salida antes de la entrada siguiente.

type Mark = {
  uuid: string
  checktime: string // ISO en UTC, tal como lo manda CrossChex
  checktype: number
}

// Si falta la salida, checkOut queda en null: no ficho
type Interval<T extends Mark> = { checkIn: T; checkOut: T | null }

// El reloj manda 1 o 129 con el boton de salida; con el de entrada (o sin apretar nada) manda 0 o 128
const OUT_TYPES = [1, 129]

const localDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Argentina/Buenos_Aires",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

export const localDate = (checktime: string): string => localDateFormat.format(new Date(checktime))

const localTimeFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

// Para los logs: "13:47"
export const localTime = (checktime: string): string => localTimeFormat.format(new Date(checktime))

export const isOut = (mark: Mark): boolean => OUT_TYPES.includes(mark.checktype)

// Una entrada abre un tramo si no hay uno abierto (si lo hay, vale la primera). Una salida cierra el
// ultimo tramo, pisando la salida anterior si no hubo otra entrada. Una salida sin entrada no cuenta.
const addMark = <T extends Mark>(intervals: Interval<T>[], mark: T): Interval<T>[] => {
  const last = intervals[intervals.length - 1]
  if (isOut(mark)) return last ? [...intervals.slice(0, -1), { ...last, checkOut: mark }] : intervals
  return last && last.checkOut === null ? intervals : [...intervals, { checkIn: mark, checkOut: null }]
}

// Tramos del dia a partir de sus marcas en orden
export const pairMarks = <T extends Mark>(dayMarks: T[]): Interval<T>[] => dayMarks.reduce<Interval<T>[]>(addMark, [])

type OdooAttendanceValues = { check_in: string; check_out: string | false; out_mode?: "auto_check_out" }

// Linea del horario de trabajo en Odoo: dia (lunes = "0"), hora de fin y si es el descanso
type ScheduleLine = { dayofweek: string; hour_to: number; day_period: string }

// Odoo guarda las fechas en UTC con formato "YYYY-MM-DD HH:MM:SS"
export const toOdooDatetime = (iso: string): string => new Date(iso).toISOString().slice(0, 19).replace("T", " ")

export const fromOdooDatetime = (value: string): string => `${value.replace(" ", "T")}Z`

// Argentina no tiene horario de verano: el dia local va de las 03:00 UTC a las 03:00 UTC del dia siguiente
export const dayRangeUtc = (date: string): [string, string] => {
  const start = new Date(`${date}T00:00:00-03:00`)
  const end = new Date(start.getTime() + 24 * 3600_000)
  return [toOdooDatetime(start.toISOString()), toOdooDatetime(end.toISOString())]
}

// Hora de cierre del horario ese dia (en hora de Buenos Aires), o null si ese dia no se trabaja
export const scheduledEnd = (lines: ScheduleLine[], date: string): string | null => {
  const dayStart = Date.parse(`${date}T00:00:00-03:00`)
  const weekday = String((new Date(dayStart + 12 * 3600_000).getUTCDay() + 6) % 7)
  const ends = lines
    .filter((line) => line.dayofweek === weekday && line.day_period !== "lunch")
    .map((line) => line.hour_to)
  if (!ends.length) return null
  return toOdooDatetime(new Date(dayStart + Math.max(...ends) * 3600_000).toISOString())
}

// Salida olvidada: se cierra a la hora de cierre del horario; si no hay horario o ya habia pasado, en 0 horas
export const closeForgotten = (checkIn: string, scheduleEnd: string | null): string =>
  scheduleEnd && scheduleEnd > checkIn ? scheduleEnd : checkIn

export const attendancesForDay = (
  dayMarks: Mark[],
  dayIsOver: boolean,
  scheduleEnd: string | null,
): OdooAttendanceValues[] =>
  pairMarks(dayMarks).map(({ checkIn, checkOut }) => {
    const checkInTime = toOdooDatetime(checkIn.checktime)
    if (checkOut) return { check_in: checkInTime, check_out: toOdooDatetime(checkOut.checktime) }
    if (!dayIsOver) return { check_in: checkInTime, check_out: false }
    return { check_in: checkInTime, check_out: closeForgotten(checkInTime, scheduleEnd), out_mode: "auto_check_out" }
  })

export type { Mark, Interval, OdooAttendanceValues, ScheduleLine }

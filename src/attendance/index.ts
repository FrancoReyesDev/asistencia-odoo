// Una marca es cada vez que alguien pone la cara en el reloj. Cada dia arranca de cero:
// las marcas del dia, en orden, abren y cierran tramos; el boton de salida del reloj siempre cierra.

type Mark = {
  uuid: string
  checktime: string // ISO en UTC, tal como lo manda CrossChex
  checktype: number
}

// Si falta la ultima salida, checkOut queda en null: no ficho
type Interval<T extends Mark> = { checkIn: T; checkOut: T | null }

// Si alguien vuelve a poner la cara porque no sabe si marco, esos toques son una sola fichada
const REPEAT_WINDOW_MS = 5 * 60_000

// El reloj manda 1 o 129 si se apreto el boton de salida; sin apretar nada manda 0 o 128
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

export const isExplicitOut = (mark: Mark): boolean => OUT_TYPES.includes(mark.checktype)

// Recibe las marcas del dia en orden y junta en una rafaga las que llegan a menos de 5 minutos de la anterior
export const groupBursts = <T extends Mark>(dayMarks: T[]): T[][] =>
  dayMarks.reduce<T[][]>((bursts, mark, index) => {
    const repeated =
      index > 0 && Date.parse(mark.checktime) - Date.parse(dayMarks[index - 1].checktime) < REPEAT_WINDOW_MS
    return repeated ? [...bursts.slice(0, -1), [...bursts[bursts.length - 1], mark]] : [...bursts, [mark]]
  }, [])

// De cada rafaga cuenta una sola marca: la del boton de salida si alguien lo apreto, si no la primera
export const dropRepeated = <T extends Mark>(dayMarks: T[]): T[] =>
  groupBursts(dayMarks).map((burst) => burst.find(isExplicitOut) ?? burst[0])

// Sin tramo abierto, una marca comun abre uno. La que sigue lo cierra. Una salida con boton cierra
// siempre: si no hay tramo abierto corrige la salida anterior, y si es la primera del dia queda en 0 horas.
const addMark = <T extends Mark>(intervals: Interval<T>[], mark: T): Interval<T>[] => {
  const last = intervals[intervals.length - 1]
  const isOpen = last !== undefined && last.checkOut === null
  if (last && (isOpen || isExplicitOut(mark))) return [...intervals.slice(0, -1), { ...last, checkOut: mark }]
  return [...intervals, { checkIn: mark, checkOut: isExplicitOut(mark) ? mark : null }]
}

// Tramos del dia
export const pairMarks = <T extends Mark>(dayMarks: T[]): Interval<T>[] =>
  dropRepeated(dayMarks).reduce<Interval<T>[]>(addMark, [])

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

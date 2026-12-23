// שדרוג או שנמוך: כל הדירות שהיזם פתח לבחירה, מדורגות מול הדירה שלנו. הזמינות מהמצגת, האיכות מהמודל, והמחיר הנחה.
import raw from '../../data/upgrade.json' with { type: 'json' }
import { type Building, centroid, floorZ, lots, towers, unitFaces } from './site.ts'
import { heightMapFor } from './analysis.ts'
import { unitSun } from './shade.ts'
import { KEY_DAYS } from './sun.ts'
import { AREA_MORE, rooms } from './claim.ts'

export const plan = raw as unknown as {
  source: string; read: string; note: string
  dates: { open: string; request: string; sign: string }
  terms: { deposit: number; atSigning: number; vat: number; replyDays: number; index: string }
  owners: Record<string, Record<string, number[]>>; plansBlocked: Record<string, Record<string, number[]>>; plansPartial: Record<string, Record<string, number[]>>; partialNote: string; pages: Record<string, { grid: number; floors: Record<string, number> }>; rule: string; notes: string[]; doubt: { lot: string; type: string; why: string }[]; absent: Record<string, string[]>
  unclear: { lot: string; type: string; floor: number; why: string }[]; areaGuess: Record<string, number>
}
/** הדירה שלנו: בניין 103, קומה 5, טיפוס A4-2T. */
export const MINE = { lot: '103', floor: 5, type: 'A4-2T' }

export type Track = 'same' | 'bigger' | 'smaller'
export const TRACKS: Record<Track, string> = { same: 'אותו גודל, מקום אחר', bigger: 'שדרוג: דירה גדולה יותר', smaller: 'שנמוך: דירה קטנה יותר' }
export interface Option {
  key: string; id: number; unit: string; face: string; lot: string; type: string; floor: number; top: number; rooms: number
  area: number; areaKnown: boolean; kind: 'flat' | 'garden' | 'pent'
  faces: string; park: boolean; winter: number; summer: number; units: number
}
/** הנחות המחיר. כולן ניתנות לשינוי במסך, ואף אחת מהן אינה המחירון של היזם. */
export interface Price { base: number; perFloor: number; small: number; pent: number; garden: number }
export const PRICE: Price = { base: 26000, perFloor: 0.5, small: 10, pent: 20, garden: 10 }
/** משקלות האיכות, בנקודות, ומחיר של 100 אלף ש"ח בנקודות. */
export const WEIGHTS = { sun: 35, height: 30, park: 20, quiet: 15, per100k: 4 }
/** כמה שווה לנו מ"ר נוסף, ביחס למחיר השוק שלו. */
export const TASTE = { space: { name: 'מרחב', worth: 1.15 }, even: { name: 'איזון', worth: 1 }, cash: { name: 'כסף ביד', worth: 0.85 } }
export type Taste = keyof typeof TASTE

/** חסומה בטבלת הבניין שבמצגת: צבועה כדירת בעלי קרקע. */
export const inGrid = (lot: string, type: string, floor: number) => !!plan.owners[lot]?.[type]?.includes(floor)
/** חסומה בתוכנית הקומה שבמצגת: מסומנת "לא ניתן לבחירה". */
export const inPlan = (lot: string, type: string, floor: number) => !!plan.plansBlocked[lot]?.[type]?.includes(floor)
/** דירה מוצעת רק אם שני המקורות במצגת מסכימים שהיא פתוחה, והטיפוס מופיע במצגת. */
/** בתוכנית הקומה יש על הדירה סימון חסימה שמוגבל לקומות אחרות. לא מוצעת, עד אישור מהיזם. */
export const inPartial = (lot: string, type: string, floor: number) => !!plan.plansPartial[lot]?.[type]?.includes(floor)
export const isOpen = (lot: string, type: string, floor: number) => !(inGrid(lot, type, floor) || inPlan(lot, type, floor) || inPartial(lot, type, floor) || plan.absent[lot]?.includes(type))
/** איפה במצגת רואים את הדירה: עמוד טבלת הבניין ועמוד תוכנית הקומה. */
export const pagesOf = (lot: string, floor: number) => ({ grid: plan.pages[lot].grid, floor: plan.pages[lot].floors[String(floor)] })
/** כל דירות הבניין לפי קומה, מהגבוהה לנמוכה, עם המצב של כל אחת במצגת. לטבלת האימות. */
export function gridOf(lot: string) {
  const b = towers.find((t) => t.lot === lot)!
  return [...b.real!.floors].sort((x, y) => y.floor - x.floor).map((f) => ({
    floor: f.floor,
    cells: f.apts.filter((u) => !plan.absent[lot]?.includes(u.type)).map((u) => ({ type: u.type, mine: lot === MINE.lot && f.floor === MINE.floor && u.type === MINE.type, open: isOpen(lot, u.type, f.floor), partial: inPartial(lot, u.type, f.floor) })),
  }))
}
const kindOf = (type: string, floor: number): Option['kind'] => (/PH/.test(type) ? 'pent' : floor === 0 || /-G$/.test(type) ? 'garden' : 'flat')
const areaOf = (type: string, area: number | null) => AREA_MORE[type] ?? area ?? plan.areaGuess[type] ?? 0

const park = centroid(lots.find((l) => l.num === '501')!.rings[0])
function describe(b: Building, floor: number, u: { key: string; type: string; at: [number, number]; area: number | null }): Option {
  const hm = heightMapFor('future'), faces = unitFaces(b, u.at), z = floorZ(b, floor)
  const d = Math.hypot(park[0] - u.at[0], park[1] - u.at[1]), px = (park[0] - u.at[0]) / d, py = (park[1] - u.at[1]) / d
  return {
    key: `${b.lot}|${u.type}|${floor}|${u.key}`, id: b.id, unit: u.key, face: faces[0]?.key ?? 'ne', lot: b.lot!, type: u.type, floor, top: b.real!.top, rooms: rooms(u.type),
    area: areaOf(u.type, u.area), areaKnown: (AREA_MORE[u.type] ?? u.area) != null, kind: kindOf(u.type, floor),
    faces: faces.map((x) => x.name).join(' ו'), park: faces.some((x) => x.nx * px + x.ny * py > 0.5),
    winter: unitSun(hm, faces, z, KEY_DAYS[0].day, b.id).hours, summer: unitSun(hm, faces, z, KEY_DAYS[2].day, b.id).hours,
    units: lots.find((l) => l.num === b.lot)!.rights!.units,
  }
}

let cache: { mine: Option; open: Option[] } | null = null
/** הדירה שלנו וכל הדירות הפתוחות לבחירה, עם נתוני המודל לכל אחת. */
export function options() {
  if (cache) return cache
  let mine: Option | null = null
  const open: Option[] = []
  for (const b of towers) for (const f of b.real?.floors ?? []) for (const u of f.apts) {
    if (b.lot === MINE.lot && f.floor === MINE.floor && u.type === MINE.type) { mine = describe(b, f.floor, u); continue }
    if (isOpen(b.lot!, u.type, f.floor) && areaOf(u.type, u.area) > 0) open.push(describe(b, f.floor, u))
  }
  return (cache = { mine: mine!, open })
}

/** אומדן מחיר לדירה: שטח כפול מחיר בסיס, עם תוספת לקומה, לדירה קטנה, לפנטהאוז ולדירת גן. */
export const priceOf = (o: Pick<Option, 'area' | 'floor' | 'kind'>, p: Price = PRICE) =>
  o.area * p.base * (1 + (p.perFloor * (o.floor - 5)) / 100) * (o.area <= 85 ? 1 + p.small / 100 : 1) * (o.kind === 'pent' ? 1 + p.pent / 100 : o.kind === 'garden' ? 1 + p.garden / 100 : 1)
/** איכות מגורים, 0 עד 100: שמש בחורף, גובה, פנייה לפארק, ובניין עם מעט שכנים. */
export const quality = (o: Pick<Option, 'winter' | 'floor' | 'park' | 'units'>, maxSun: number) =>
  (WEIGHTS.sun * o.winter) / (maxSun || 1) + (WEIGHTS.height * o.floor) / 27 + (o.park ? WEIGHTS.park : 0) + WEIGHTS.quiet * (1 - o.units / 133)
export const trackOf = (o: Option, mine: Option): Track => (o.area - mine.area > 6 ? 'bigger' : o.area - mine.area < -6 ? 'smaller' : 'same')

export interface Ranked { o: Option; track: Track; cost: number; quoted: boolean; gain: number; score: number; floors: number[]; why: string[] }
/**
 * הדירוג: לכל טיפוס בכל בניין נבחרת הקומה הטובה ביותר, והטיפוסים מדורגים מהטוב לפחות טוב.
 * הציון = תוספת האיכות, פחות מה שמשלמים מעבר לשווי השטח שמקבלים (4 נקודות לכל 100 אלף ש"ח).
 */
/** דירות שהוסרו מהדירוג כברירת מחדל: הקריאה שלהן במצגת שנויה בספק. מפתח: מגרש|טיפוס. */
export function rank(p: Price, taste: Taste, quotes: Record<string, number> = {}, closed: string[] = []): { mine: Option; rows: Ranked[] } {
  const all = options(), mine = all.mine, open = all.open.filter((o) => !closed.includes(`${o.lot}|${o.type}`))
  const maxSun = Math.max(mine.winter, ...open.map((o) => o.winter)), q0 = quality(mine, maxSun), v0 = priceOf(mine, p)
  const one = (o: Option): Ranked => {
    const quote = quotes[`${o.lot}|${o.type}|${o.floor}`], quoted = Number.isFinite(quote)
    const cost = quoted ? quote : priceOf(o, p) - v0, gain = quality(o, maxSun) - q0
    const extra = cost - (o.area - mine.area) * p.base * TASTE[taste].worth
    const why: string[] = []
    if (o.floor !== mine.floor) why.push(`${o.floor > mine.floor ? '+' : '−'}${Math.abs(o.floor - mine.floor)} קומות`)
    if (Math.abs(o.winter - mine.winter) >= 0.5) why.push(`${o.winter > mine.winter ? '+' : '−'}${Math.abs(o.winter - mine.winter).toFixed(1)} שעות שמש בחורף`)
    if (o.park !== mine.park) why.push(o.park ? 'פונה לפארק' : 'בלי פנייה לפארק')
    if (o.units !== mine.units) why.push(`בניין של ${o.units} דירות`)
    if (Math.abs(o.area - mine.area) >= 1) why.push(`${o.area > mine.area ? '+' : '−'}${Math.abs(o.area - mine.area).toFixed(0)} מ"ר`)
    return { o, track: trackOf(o, mine), cost, quoted, gain, score: gain - (WEIGHTS.per100k * extra) / 1e5, floors: [], why }
  }
  const groups = new Map<string, Ranked[]>()
  for (const o of open) { const k = `${o.lot}|${o.type}`; groups.set(k, [...(groups.get(k) ?? []), one(o)]) }
  const rows = [...groups.values()].map((g) => {
    const best = g.reduce((m, x) => (x.score > m.score ? x : m))
    return { ...best, floors: [...new Set(g.map((x) => x.o.floor))].sort((a, b) => a - b) }
  })
  return { mine, rows: rows.sort((a, b) => b.score - a.score) }
}
/** טווחי קומות לקריאה: 1 עד 3, 21 עד 26. */
export function spans(f: number[]): string {
  const out: string[] = []
  for (let i = 0; i < f.length; i++) { let j = i; while (j + 1 < f.length && f[j + 1] === f[j] + 1) j++; out.push(i === j ? `${f[i]}` : `${f[i]} עד ${f[j]}`); i = j }
  return out.join(', ')
}

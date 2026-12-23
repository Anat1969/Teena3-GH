// בדיקות לחישוב השמש והצל, מול ערכים אסטרונומיים ידועים לקו רוחב 31.9.
import assert from 'node:assert/strict'
import { sunAt, dayOfYear, instant } from '../src/lib/sun.ts'
import { buildHeightMap, blocker, facadeSun } from '../src/lib/shade.ts'
import { towers, oldBuildings, context, facadesOf } from '../src/lib/site.ts'

const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} מול ${b}`)

// צהרי היום: 21 בדצמבר 34.7 מעלות, 21 ביוני 81.5 מעלות
let best = 0
for (let h = 10; h < 14; h += 0.05) best = Math.max(best, sunAt(dayOfYear(12, 21), h).altitude)
near(best, 34.7, 0.4, 'גובה שמש בצהרי החורף')
best = 0
for (let h = 10; h < 14; h += 0.05) best = Math.max(best, sunAt(dayOfYear(6, 21), h).altitude)
near(best, 81.5, 0.4, 'גובה שמש בצהרי הקיץ')
// שעון קיץ: 12:00 ביוני הוא 09:00 UTC, ובדצמבר 10:00 UTC
assert.equal(instant(dayOfYear(6, 21), 12).getUTCHours(), 9)
assert.equal(instant(dayOfYear(12, 21), 12).getUTCHours(), 10)
// בבוקר השמש במזרח, אחר הצהריים במערב
assert.ok(sunAt(dayOfYear(3, 21), 8).ex > 0 && sunAt(dayOfYear(3, 21), 16).ex < 0)

assert.equal(towers.length, 5)
assert.deepEqual(towers.map((t) => t.h), [69.05, 94.09, 94.09, 33.36, 17])
assert.ok(oldBuildings.filter((b) => b.h > 8).length >= 6)

// צל: נקודה 100 מטר מצפון למגדל 103 מוצלת בצהרי החורף (צל של 143 מטר), ו-200 מטר מצפון כבר לא
const hm = buildHeightMap([...towers, ...context])
const t103 = towers.find((t) => t.lot === '103')!
const cx = t103.pts.reduce((s, p) => s + p[0], 0) / t103.pts.length, cy = t103.pts.reduce((s, p) => s + p[1], 0) / t103.pts.length
let noon = 11.6, alt = 0
for (let h = 11; h < 12.5; h += 0.02) { const a = sunAt(dayOfYear(12, 21), h).altitude; if (a > alt) { alt = a; noon = h } }
const s = sunAt(dayOfYear(12, 21), noon)
assert.equal(blocker(hm, cx, cy + 100, 0.5, s), t103.id, 'נקודה במרחק 100 מטר מצפון מוצלת')
assert.notEqual(blocker(hm, cx, cy + 200, 0.5, s), t103.id, 'נקודה במרחק 200 מטר מצפון אינה בצל המגדל')

// חזית דרום־מערבית מקבלת יותר שמש מחזית צפון־מזרחית בחורף
const f = facadesOf(t103)
assert.equal(f.length, 4)
const sw = f.find((x) => x.key === 'sw')!, ne = f.find((x) => x.key === 'ne')!
const hSw = facadeSun(hm, sw.at, sw.nx, sw.ny, 60, dayOfYear(12, 21), t103.id).hours
const hNe = facadeSun(hm, ne.at, ne.nx, ne.ny, 60, dayOfYear(12, 21), t103.id).hours
assert.ok(hSw > hNe, `דרום־מערב ${hSw} מול צפון־מזרח ${hNe}`)
import { floorZ } from '../src/lib/site.ts'
assert.equal(floorZ(t103, 5), 20.1 + 1.5) // קומה 5 במפלס 20.10 לפי החתך
console.log('כל הבדיקות עברו. צהרי החורף בשעה', noon.toFixed(2), '| שמש בחורף, קומה גבוהה במגדל 103: דרום־מערב', hSw, 'שעות, צפון־מזרח', hNe, 'שעות')

// שדרוג או שנמוך: הזמינות לפי מצגת היזם, והדירוג עקבי
{
  const { isOpen, inGrid, inPlan, options, rank, PRICE, priceOf, spans, plan: up } = await import('../src/lib/upgrade.ts')
  assert.equal(isOpen('103', 'A4-2T', 5), false) // הדירה שלנו
  assert.equal(isOpen('102', 'A4-2T', 5), true) // אותו טיפוס בבניין 102 פתוח
  assert.equal(isOpen('103', 'A4-4T', 6), true)
  assert.equal(isOpen('102', 'A3', 23), false)
  assert.equal(isOpen('102', 'A3', 24), false) // סימון חסימה חלקי בתוכנית: לא מוצעת
  assert.equal(isOpen('104', 'C3', 5), false)
  assert.equal(isOpen('104', 'C3', 1), false) // חסומה בתוכנית הקומה, גם אם אפורה בטבלה
  assert.equal(isOpen('102', 'A4', 4), false)
  assert.equal(isOpen('102', 'A4', 26), false) // סימון חסימה חלקי בתוכנית: לא מוצעת
  assert.equal(isOpen('103', 'A4', 26), false)
  assert.equal(isOpen('102', 'A3', 26), false)
  assert.equal(isOpen('102', 'A4-1', 26), true)
  // אף חלופה מוצעת אינה חסומה באחד משני המקורות שבמצגת
  for (const o of options().open) assert.ok(!inGrid(o.lot, o.type, o.floor) && !inPlan(o.lot, o.type, o.floor), `חלופה חסומה: ${o.key}`)
  // שני המקורות מסכימים, חוץ מהמקרים שרשומים כלא ברורים
  const blocked = (m: Record<string, Record<string, number[]>>) => new Set(Object.entries(m).flatMap(([l, t]) => Object.entries(t).flatMap(([k, fl]) => fl.map((f) => `${l}|${k}|${f}`))))
  const g = blocked(up.owners), pl = blocked(up.plansBlocked)
  const diff = [...g].filter((k) => !pl.has(k)).concat([...pl].filter((k) => !g.has(k))).sort()
  assert.deepEqual(diff, up.unclear.map((u) => `${u.lot}|${u.type}|${u.floor}`).sort())
  const { mine, open } = options()
  assert.equal(mine.area, 102.2)
  assert.ok(open.every((o) => o.area > 0) && !open.some((o) => o.key === mine.key))
  // דירה שסומנה כלא ניתנת לבחירה יורדת מהדירוג
  assert.ok(rank(PRICE, 'even').rows.some((r) => r.o.lot === '101' && r.o.type === 'B4'))
  assert.ok(!rank(PRICE, 'even', {}, ['101|B4']).rows.some((r) => r.o.lot === '101' && r.o.type === 'B4'))
  assert.ok(!rank(PRICE, 'even').rows.some((r) => ['102', '103'].includes(r.o.lot) && ['A3', 'A4'].includes(r.o.type)))
  const { rows } = rank(PRICE, 'even')
  assert.ok(rows.every((r, i) => i === 0 || rows[i - 1].score >= r.score), 'הדירוג יורד')
  const twin = rows.find((r) => r.o.lot === '102' && r.o.type === 'A4-2T')!
  near(twin.cost, 0, 1, 'דירה זהה באותה קומה, בלי הפרש')
  assert.ok(priceOf({ area: 100, floor: 20, kind: 'flat' }) > priceOf({ area: 100, floor: 5, kind: 'flat' }))
  assert.equal(spans([1, 2, 3, 21, 22, 26]), '1 עד 3, 21 עד 22, 26')
  // מחיר שהוזן מהמחירון מחליף את ההערכה
  assert.equal(rank(PRICE, 'even', { '102|A4-2T|5': 50000 }).rows.find((r) => r.o.lot === '102' && r.o.type === 'A4-2T')!.cost, 50000)
}

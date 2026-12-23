// שדרוג או שנמוך: החלופות שהיזם פתח, מדורגות מהטובה לפחות טובה מול הדירה שלנו. הזמינות עובדה, האיכות מהמודל, המחיר הנחה.
import { useMemo, useState } from 'react'
import { useStore } from '../store.ts'
import { PRICE, type Price, type Ranked, TASTE, type Taste, type Track, WEIGHTS, gridOf, options, pagesOf, plan, rank, spans, trackOf } from '../lib/upgrade.ts'

const nis = (x: number) => Math.round(x).toLocaleString('he')
const dmy = (d: string) => d.split('-').reverse().join('.')
const daysTo = (d: string) => Math.ceil((new Date(`${d}T23:59:59+02:00`).getTime() - Date.now()) / 864e5)
const title = (r: Ranked) => `${r.o.type}, בניין ${r.o.lot}, ${r.o.floor === 0 ? 'קומת קרקע' : `קומה ${r.o.floor}`}`
const kind = (r: Ranked) => (r.o.kind === 'pent' ? 'פנטהאוז' : r.o.kind === 'garden' ? 'דירת גן' : `${r.o.rooms} חדרים`)

const Num = ({ id, label, value, set, step = 1, unit }: { id: string; label: string; value: number; set: (v: number) => void; step?: number; unit: string }) => (
  <label htmlFor={id} className="num"><span>{label}</span><input id={id} type="number" step={step} value={value} onChange={(e) => set(Number(e.target.value))} /><em>{unit}</em></label>
)

const VERB: Record<Track, string> = { bigger: 'שדרוג', smaller: 'שנמוך', same: 'מעבר באותו גודל' }
const HEAD: Record<Track, string> = { bigger: 'שדרוג: דירה גדולה יותר', smaller: 'שנמוך: דירה קטנה יותר', same: 'אותו גודל, מקום אחר' }
const ORDER: Track[] = ['bigger', 'smaller', 'same']
/** חץ כיוון: למעלה שדרוג, למטה שנמוך, לצדדים אותו גודל. */
const Arrow = ({ t }: { t: Track | 'stay' }) => (
  <svg className="arr" viewBox="0 0 24 24" aria-hidden="true">
    {t === 'bigger' ? <path d="M12 3 4 12h5v9h6v-9h5z" /> : t === 'smaller' ? <path d="M12 21 4 12h5V3h6v9h5z" /> : t === 'same' ? <path d="M2 12l6-6v4h8V6l6 6-6 6v-4H8v4z" /> : <rect x="5" y="5" width="14" height="14" />}
  </svg>
)
/** ההמלצה נגזרת מהציון: כמה איכות מקבלים מול מה שמשלמים מעבר לשווי השטח. */
const verdict = (r: Ranked, top: Ranked | null) => (r === top ? { k: 'best', t: 'המומלץ ביותר' } : r.score >= 10 ? { k: 'yes', t: 'מומלץ' } : r.score >= 0 ? { k: 'maybe', t: 'אפשרי' } : { k: 'no', t: 'לא מומלץ' })
const Pay = ({ r }: { r: Ranked }) => (Math.abs(r.cost) < 500
  ? <span className="pay zero"><em>בלי הפרש</em></span>
  : <span className={`pay ${r.cost > 0 ? 'add' : 'back'}`}><em>{r.cost > 0 ? 'תוספת' : 'החזר'}</em><b>{nis(Math.abs(r.cost) / 1000)}</b> אלף ש"ח{r.quoted ? '' : <i> הנחה</i>}</span>)

export default function Upgrade() {
  const s = useStore()
  const [p, setP] = useState<Price>(PRICE), [taste, setTaste] = useState<Taste>('even'), [cap, setCap] = useState(600000)
  const [open, setOpen] = useState<string | null>(null), [all, setAll] = useState(false), [copied, setCopied] = useState(false)
  const { mine, rows } = useMemo(() => rank(p, taste, s.quotes, s.closed), [p, taste, s.quotes, s.closed])
  const within = rows.filter((r) => r.cost <= cap), hidden = rows.length - within.length
  const top = within[0] ?? null
  const best = (t: Track) => within.find((r) => r.track === t) ?? null
  const picks = new Set((['same', 'bigger', 'smaller'] as Track[]).map(best).filter(Boolean).map((r) => `${r!.o.lot}|${r!.o.type}|${r!.o.floor}`))
  const left = daysTo(plan.dates.request), leftSign = daysTo(plan.dates.sign)
  const quote = (r: Ranked, v: string) => { const q = { ...s.quotes }, k = `${r.o.lot}|${r.o.type}|${r.o.floor}`; if (v === '') delete q[k]; else q[k] = Number(v) * 1000; s.set({ quotes: q }) }
  const shut = (k: string, on: boolean) => s.set({ closed: on ? [...s.closed, k] : s.closed.filter((x) => x !== k) })
  const show = (r: Ranked) => { s.set({ mode: 'future', tab: 'home', apt: { ...s.apt, future: { id: r.o.id, floor: r.o.floor, facade: r.o.face, unit: r.o.unit } } }); s.look('bird') }
  const ask = [
    `שאלות לפגישה עם מחלקת השיווק של היזם, לפני הגשת בקשה (עד ${dmy(plan.dates.request)}):`,
    `1. מה מחיר המחירון של ${top ? title(top) : 'הדירה המבוקשת'}, ובאיזה סכום מזוכה דירת התמורה שלנו (A4-2T, בניין 103, קומה 5)? מבקשים את שני המספרים, לא רק את ההפרש.`,
    '2. מה התוספת לכל קומה באותו טיפוס דירה, ומה התוספת לכיוון ולפנייה לפארק?',
    '3. בשנמוך: איך מחושב ההפרש לפי סעיף 20 להסכם, מתי הוא משולם, והאם הוא צמוד למדד?',
    '4. האם החלפה לדירה זהה בבניין אחר או בקומה אחרת נחשבת שדרוג, ומה מחירה?',
    '5. מה ההצמדות בדירה החלופית: כמה חניות, איזה מחסן, ובאיזה מפלס?',
    '6. האם דמי השכירות, הערבויות, לוח הזמנים והמפרט נשארים כמו בדירת התמורה המקורית?',
    '7. מי נושא במס הרכישה על התוספת, ומה המיסוי על החזר בשנמוך?',
    '8. אם הבקשה מאושרת ולא נחתם הסכם עד המועד: האם שיק המקדמה מוחזר, והאם אפשר לחזור לדירת התמורה המקורית בלי פגיעה?',
    '9. הבקשה מנוסחת כהצעה בלתי חוזרת מצדנו, בלי התחייבות של החברה. האם אפשר לקבל את נוסח הסכם השדרוג לעיון לפני החתימה על הבקשה?',
  ].join('\n')
  const copy = async () => { try { await navigator.clipboard.writeText(ask); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { /* אין גישה ללוח: הטקסט מוצג לסימון ידני */ } }

  const live = s.closed.filter((k) => !rows.some((r) => `${r.o.lot}|${r.o.type}` === k) && options().open.some((o) => `${o.lot}|${o.type}` === k))
  const maxCost = Math.max(1, ...within.map((r) => Math.abs(r.cost)))
  const group = (t: Track) => within.filter((r) => r.track === t)
  const range = (g: Ranked[]) => { if (!g.length) return ''; const c = g.map((r) => r.cost), lo = Math.min(...c), hi = Math.max(...c); const one = (v: number) => (Math.abs(v) < 500 ? 'בלי הפרש' : `${v > 0 ? 'תוספת' : 'החזר'} ${nis(Math.abs(v) / 1000)}`); return lo === hi ? `${one(lo)} אלף` : `מ${one(lo)} עד ${one(hi)} אלף` }
  const tracks = useMemo(() => { const m: Record<string, Track> = {}; for (const o of options().open) m[`${o.lot}|${o.type}|${o.floor}`] = trackOf(o, mine); return m }, [mine])

  return (
    <div className="value upgrade">
      <header>
        <div>
          <div className="eyebrow">שדרוג או שנמוך · הדירה שלנו: A4-2T, בניין 103, קומה 5, {mine.area} מ"ר · מוצגות רק דירות שניתן לבחור</div>
          <h1>{top ? <>השורה התחתונה: <b>{VERB[top.track]} ל־{title(top)}</b></> : <>השורה התחתונה: <b>להישאר</b> בדירת התמורה</>}</h1>
        </div>
        <p className="lede">{top ? <><mark><Pay r={top} /></mark><br />{kind(top)}, {top.o.area} מ"ר, {top.o.faces}.<br />{top.why.join(' · ')}.</> : <>אין חלופה פתוחה שעומדת בתקרת התוספת שנבחרה.</>}</p>
      </header>

      <section className="paths" aria-label="הסיכום: ארבע האפשרויות">
        {ORDER.map((t) => { const r = best(t), v = r ? verdict(r, top) : null, g = group(t); return (
          <article key={t} className={`p-${t}${r === top ? ' lead' : ''}`}>
            <h3><Arrow t={t} />{HEAD[t]}<small>{g.length} חלופות</small></h3>
            {r && v ? <>
              <span className={`chip ${v.k}`}>{v.t}</span>
              <p className="big">{title(r)}</p>
              <p className="money"><Pay r={r} /></p>
              <p className="sub">{r.o.area} מ"ר ({Math.abs(r.o.area - mine.area) < 0.5 ? 'אותו שטח' : `${r.o.area > mine.area ? '+' : '−'}${Math.abs(r.o.area - mine.area).toFixed(0)}`}) · {kind(r)}</p>
              <button type="button" className="act" onClick={() => show(r)}>הצג במודל</button>
            </> : <><span className="chip no">אין חלופה</span><p className="sub">אין דירה פתוחה במסלול הזה בתוך התקרה.</p></>}
          </article>
        ) })}
        <article className="p-stay">
          <h3><Arrow t="stay" />להישאר בדירת התמורה</h3>
          <span className={`chip ${top && top.score >= 10 ? 'maybe' : 'yes'}`}>{top && top.score >= 10 ? 'יש חלופה טובה יותר' : 'מומלץ'}</span>
          <p className="big">A4-2T, בניין 103, קומה 5</p>
          <p className="money"><span className="pay zero"><em>בלי תשלום ובלי החזר</em></span></p>
          <p className="sub">{mine.area} מ"ר · {mine.winter.toFixed(1)} שעות שמש בחורף · {mine.faces}</p>
        </article>
      </section>

      <section className="steps" aria-label="לוח הזמנים">
        <div className="done"><b>{dmy(plan.dates.open)}</b><span>החלון נפתח</span><em>פגישה במחלקת השיווק, ושם מוצג המחירון</em></div>
        <div className={left <= 7 ? 'hot' : ''}><b>{dmy(plan.dates.request)}</b><span>בקשה חתומה ושיק מקדמה</span><em>{nis(plan.terms.deposit)} ש"ח ועוד מע"מ · {left >= 0 ? `נותרו ${left} ימים` : 'המועד עבר'}</em></div>
        <div><b>{dmy(plan.dates.sign)}</b><span>חתימה על הסכם השדרוג או השנמוך</span><em>{plan.terms.atSigning}% מהתוספת בחתימה · {leftSign >= 0 ? `נותרו ${leftSign} ימים` : 'המועד עבר'}</em></div>
        <div className="rule"><b>כל הקודם זוכה</b><span>הסדר נקבע לפי מועד הגשת הבקשה עם השיק</span><em>רק בעלי הדירות עצמם, בלי שינוי בנוסח הבקשה</em></div>
      </section>

      <section className="lanes">
        {ORDER.map((t) => { const g = group(t), more = all || g.length <= 5; return (
          <div key={t} className={`lane p-${t}`}>
            <h2><Arrow t={t} />{HEAD[t]}</h2>
            <p className="sum">{g.length ? <><b>{g.length} חלופות</b> · {range(g)} ש"ח · {g.filter((r) => r.score >= 10).length} מומלצות, {g.filter((r) => r.score < 0).length} לא מומלצות</> : 'אין חלופה פתוחה בתוך התקרה.'}</p>
            <ol>
              {(more ? g : g.slice(0, 5)).map((r) => { const v = verdict(r, top), on = open === r.o.key; return (
                <li key={r.o.key} className={on ? 'on' : ''}>
                  <button type="button" className="rowb" aria-expanded={on} onClick={() => setOpen(on ? null : r.o.key)}>
                    <span className="n">{within.indexOf(r) + 1}</span>
                    <span className="nm"><b>{r.o.type}</b> · בניין {r.o.lot} · {r.o.floor === 0 ? 'קרקע' : `קומה ${r.o.floor}`}<small>{kind(r)} · {r.o.area} מ"ר</small></span>
                    <span className={`chip ${v.k}`}>{v.t}</span>
                    <span className="bar"><i className={r.cost > 0 ? 'add' : 'back'} style={{ width: `${Math.max(2, (Math.abs(r.cost) / maxCost) * 100)}%` }} /></span>
                    <Pay r={r} />
                  </button>
                  {on && <div className="more">
                    <p>{r.why.join(' · ')}.</p>
                    <p>שמש בחורף: <b>{r.o.winter.toFixed(1)} שעות</b> · כיוונים: <b>{r.o.faces}</b> · פארק: <b>{r.o.park ? 'כן' : 'לא'}</b> · ציון: <b>{r.score.toFixed(0)}</b></p>
                    <p>קומות פנויות בטיפוס הזה: {r.floors.length === 1 && r.floors[0] === 0 ? 'קרקע' : spans(r.floors)} · במצגת: עמודים {pagesOf(r.o.lot, r.o.floor).grid} ו־{pagesOf(r.o.lot, r.o.floor).floor}{r.o.areaKnown ? '' : ' · השטח הוא הערכה'}</p>
                    <label className="q">ההפרש לפי המחירון, באלפי ש"ח (תוספת חיובית, החזר שלילי)<input type="number" step={10} placeholder="להזנה" value={r.quoted ? r.cost / 1000 : ''} onChange={(e) => quote(r, e.target.value)} /></label>
                    <p className="btns"><button type="button" className="act" onClick={() => show(r)}>הצג במודל</button><button type="button" className="act shutb" onClick={() => shut(`${r.o.lot}|${r.o.type}`, true)}>לא ניתן לבחירה, להסיר</button></p>
                  </div>}
                </li>) })}
            </ol>
            {g.length > 5 && <button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'רק חמש הראשונות' : `כל ${g.length} החלופות`}</button>}
          </div>
        ) })}
      </section>
      <p className="note">כל שורה היא הקומה הטובה ביותר בטיפוס הזה, והמספר הוא המקום בדירוג הכולל. אורך הפס: גודל הסכום. <b className="k-add">סגול: תוספת שמשלמים.</b> <b className="k-back">ירוק: החזר שמקבלים.</b> לחיצה על שורה פותחת את הפירוט. {hidden > 0 ? <>{hidden} חלופות מעל תקרת התוספת אינן מוצגות.</> : null}</p>
      {live.length > 0 && <p className="note">הסרת ידנית: {live.map((k) => <button key={k} type="button" className="link" onClick={() => shut(k, false)}>{k.split('|')[1]} בבניין {k.split('|')[0]} (החזרה) </button>)}</p>}

      <details className="fold">
        <summary><b>מה חשוב לנו, והנחות המחיר</b><span>תקרת התוספת: {nis(cap / 1000)} אלף ש"ח · {nis(p.base)} ש"ח למ"ר · העדפה: {TASTE[taste].name}</span></summary>
        <div className="calc">
          <div className="seg wide" role="group" aria-label="העדפה">
            {(Object.keys(TASTE) as Taste[]).map((t) => <button key={t} type="button" aria-pressed={taste === t} onClick={() => setTaste(t)}>{TASTE[t].name}</button>)}
          </div>
          <p className="note"><b>מרחב:</b> מ"ר נוסף שווה לנו יותר ממחירו. <b>איזון:</b> שווה כמחירו. <b>כסף ביד:</b> שווה פחות ממחירו.</p>
          <Num id="u-cap" label="תקרת התוספת שאנחנו מוכנים לשלם" value={cap} set={setCap} step={50000} unit='ש"ח' />
          <Num id="u-base" label='מחיר למ"ר בקומה 5' value={p.base} set={(v) => setP({ ...p, base: v })} step={500} unit='ש"ח' />
          <Num id="u-floor" label="תוספת לכל קומה" value={p.perFloor} set={(v) => setP({ ...p, perFloor: v })} step={0.1} unit="%" />
          <Num id="u-small" label='תוספת למ"ר בדירה עד 85 מ"ר' value={p.small} set={(v) => setP({ ...p, small: v })} unit="%" />
          <Num id="u-pent" label="תוספת לפנטהאוז" value={p.pent} set={(v) => setP({ ...p, pent: v })} unit="%" />
          <Num id="u-garden" label="תוספת לדירת גן" value={p.garden} set={(v) => setP({ ...p, garden: v })} unit="%" />
          <p className="res"><b>הציון</b> = תוספת האיכות, פחות {WEIGHTS.per100k} נקודות לכל 100 אלף ש"ח שמשלמים מעבר לשווי השטח שמקבלים. <b>מומלץ:</b> ציון 10 ומעלה. <b>לא מומלץ:</b> ציון שלילי.<br /><b>איכות, עד 100 נקודות:</b> שמש בחורף {WEIGHTS.sun}, גובה הקומה {WEIGHTS.height}, פנייה לפארק {WEIGHTS.park}, בניין עם מעט דירות {WEIGHTS.quiet}.</p>
        </div>
      </details>

      <details className="fold">
        <summary><b>שאלות לפגישה, מוכן להעתקה</b><span>תשע שאלות, והראשונה על המחיר של החלופה המובילה</span></summary>
        <pre id="ask-text" className="ask">{ask}</pre>
        <button type="button" className="act" onClick={copy}>{copied ? 'הועתק' : 'העתקת השאלות'}</button>
      </details>

      <details className="fold">
        <summary><b>מה לבדוק לפני שחותמים</b><span>ארבע בדיקות, והראשונה: שני מספרים ולא אחד</span></summary>
        <ol className="verdict">
          <li><b>שני מספרים, לא אחד:</b> מחיר הדירה החלופית ומחיר הזיכוי על דירת התמורה. ההפרש לבדו מסתיר את שניהם.</li>
          <li><b>הבקשה מחייבת רק אותנו:</b> לפי הנוסח היא הצעה בלתי חוזרת, ורק חתימת החברה על ההסכם מחייבת אותה.</li>
          <li><b>הצמדה:</b> התוספת צמודה ל{plan.terms.index}, ולא תפחת מהמחיר הנקוב.</li>
          <li><b>הטענה שבדף ההסכם:</b> לשאול את עורך הדין אם בקשת שדרוג בתשלום משפיעה על הטענה בעניין מיקום הדירות המורחבות.</li>
        </ol>
      </details>

      <details className="fold proof">
        <summary><b>איפה הדירות הפתוחות, בניין אחר בניין</b><span>רק דירות שניתן לבחור, בצבע המסלול שלהן</span></summary>
        <p className="legend">{ORDER.map((t) => <span key={t}><i className={`sq c-${t}`} />{HEAD[t]}</span>)}<span><i className="sq me" />הדירה שלנו</span><span><i className="sq lead" />החלופה המובילה בכל מסלול</span></p>
        <div className="grids">
          {['103', '102', '101', '104'].map((lot) => (
            <div key={lot}>
              <h3>בניין {lot} · עמוד {plan.pages[lot].grid} במצגת</h3>
              <table className="avail"><tbody>
                {gridOf(lot).map((f) => (
                  <tr key={f.floor}><th>{f.floor === 0 ? 'קרקע' : f.floor}</th>{f.cells.map((c, i) => { const k = `${lot}|${c.type}|${f.floor}`, ok = c.open && !s.closed.includes(`${lot}|${c.type}`); return (
                    <td key={i} className={c.mine ? 'me' : ok ? `c-${tracks[k] ?? 'same'}${picks.has(k) ? ' lead' : ''}` : 'none'}>{c.mine || ok ? c.type : ''}</td>) })}</tr>
                ))}
              </tbody></table>
            </div>
          ))}
        </div>
        <p className="note"><b>{plan.rule}</b> משבצת ריקה: דירה שלא ניתן לבחור.</p>
      </details>

      <section className="trust">
        <div className="fact"><h3>עובדה</h3>
          <p>אילו דירות פתוחות לבחירה ואילו חסומות: טבלאות הבניינים ותוכניות הקומה במצגת היזם, שני מקורות שהוצלבו. המועדים, שיק המקדמה, 7% בחתימה וכלל "כל הקודם זוכה": מכתב היזם.</p>
          <p>שטחים, קומות וכיוונים: תוכניות הבניינים וטבלת הדירות. התוכניות אינן סופיות, לפני היתר בנייה.</p></div>
        <div className="est"><h3>הערכה</h3>
          <p>שעות השמש והפנייה לפארק מחושבות מהמודל התלת־ממדי. משקלות האיכות הם שיקול דעת, והם כתובים בצד.</p>
          <p>בספק, דירה אינה מוצגת: סימון חסימה בטבלת הבניין או בתוכנית הקומה, גם חלקי, מוריד אותה מהדף.</p></div>
        <div className="asm"><h3>הנחה ומגבלה</h3>
          <p><b>המצגת אינה כוללת מחירים.</b> כל הפרש כספי כאן הוא הנחה, עד שמוזן מחיר מהמחירון. נוסחת ההחזר בשנמוך, לפי סעיף 20 להסכם, לא נבדקה.</p>
          <p>לא נבדקו חניה, מחסן, מיסוי ומימון. הדף אינו שומה ואינו ייעוץ משפטי.</p></div>
      </section>
    </div>
  )
}

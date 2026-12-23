// שדרוג או שנמוך: החלופות שהיזם פתח, מדורגות מהטובה לפחות טובה מול הדירה שלנו. הזמינות עובדה, האיכות מהמודל, המחיר הנחה.
import { useMemo, useState } from 'react'
import { useStore } from '../store.ts'
import { PRICE, type Price, type Ranked, TASTE, type Taste, TRACKS, type Track, WEIGHTS, gridOf, pagesOf, plan, rank, spans } from '../lib/upgrade.ts'

const nis = (x: number) => Math.round(x).toLocaleString('he')
const dmy = (d: string) => d.split('-').reverse().join('.')
const money = (x: number) => (Math.abs(x) < 500 ? 'בלי הפרש' : `${x > 0 ? 'תוספת' : 'החזר'} ${nis(Math.abs(x) / 1000)} אלף`)
const daysTo = (d: string) => Math.ceil((new Date(`${d}T23:59:59+02:00`).getTime() - Date.now()) / 864e5)
const COLOR: Record<Track, string> = { same: '#2F6FA8', bigger: '#7A4FB5', smaller: '#B7791F' }
const title = (r: Ranked) => `${r.o.type}, בניין ${r.o.lot}, ${r.o.floor === 0 ? 'קומת קרקע' : `קומה ${r.o.floor}`}`
const kind = (r: Ranked) => (r.o.kind === 'pent' ? 'פנטהאוז' : r.o.kind === 'garden' ? 'דירת גן' : `${r.o.rooms} חדרים`)

const Num = ({ id, label, value, set, step = 1, unit }: { id: string; label: string; value: number; set: (v: number) => void; step?: number; unit: string }) => (
  <label htmlFor={id} className="num"><span>{label}</span><input id={id} type="number" step={step} value={value} onChange={(e) => set(Number(e.target.value))} /><em>{unit}</em></label>
)

/** מפת החלופות: כמה משלמים מול כמה איכות מקבלים. הדירה שלנו בראשית הצירים. */
function Map({ rows, top, pick }: { rows: Ranked[]; top: Ranked | null; pick: (r: Ranked) => void }) {
  const W = 640, H = 300, L = 46, R = 14, T = 14, B = 34
  const xs = rows.map((r) => r.cost), ys = rows.map((r) => r.gain)
  const x0 = Math.min(0, ...xs), x1 = Math.max(1, ...xs), y0 = Math.min(0, ...ys), y1 = Math.max(1, ...ys)
  // בעברית הציר נקרא מימין לשמאל: החזר בימין, תוספת גדולה בשמאל
  const X = (v: number) => W - R - ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v: number) => H - B - ((v - y0) / (y1 - y0)) * (H - T - B)
  return (
    <svg className="umap" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="מפת החלופות: הפרש כספי מול תוספת איכות">
      <line x1={L} x2={W - R} y1={Y(0)} y2={Y(0)} className="ax" /><line x1={X(0)} x2={X(0)} y1={T} y2={H - B} className="ax" />
      <text x={W - R} y={H - 8} textAnchor="start" className="lab">החזר כספי</text><text x={L} y={H - 8} textAnchor="end" className="lab">תוספת תשלום גדולה</text>
      <text x={X(0) - 6} y={T + 10} textAnchor="start" className="lab">איכות מגורים גבוהה יותר</text>
      {rows.map((r) => <circle key={r.o.key} cx={X(r.cost)} cy={Y(r.gain)} r={r === top ? 8 : 5} fill={COLOR[r.track]} opacity={r === top ? 1 : 0.72} onClick={() => pick(r)}><title>{`${title(r)}: ${money(r.cost)}, ${r.gain >= 0 ? '+' : ''}${r.gain.toFixed(0)} נקודות איכות`}</title></circle>)}
      <rect x={X(0) - 6} y={Y(0) - 6} width={12} height={12} className="me" /><text x={X(0) + 12} y={Y(0) + 16} textAnchor="end" className="lab on">הדירה שלנו</text>
      {top ? <text x={X(top.cost) - 12} y={Y(top.gain) + 4} textAnchor="start" className="lab on">{top.o.type}, קומה {top.o.floor}</text> : null}
    </svg>
  )
}

export default function Upgrade() {
  const s = useStore()
  const [p, setP] = useState<Price>(PRICE), [taste, setTaste] = useState<Taste>('even'), [cap, setCap] = useState(600000)
  const [track, setTrack] = useState<Track | 'all'>('all'), [all, setAll] = useState(false), [copied, setCopied] = useState(false)
  const { mine, rows } = useMemo(() => rank(p, taste, s.quotes, s.closed), [p, taste, s.quotes, s.closed])
  const within = rows.filter((r) => r.cost <= cap), hidden = rows.length - within.length
  const shown = within.filter((r) => track === 'all' || r.track === track)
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

  return (
    <div className="value upgrade">
      <header>
        <div>
          <div className="eyebrow">שדרוג או שנמוך · הדירה שלנו: A4-2T, בניין 103, קומה 5, {mine.area} מ"ר · לפי {plan.source}</div>
          <h1>{top ? <>המהלך המוביל: <b>{title(top)}</b></> : <>בתקרה הזו <b>עדיף להישאר</b> בדירת התמורה</>}</h1>
        </div>
        <p className="lede">{top ? <>{kind(top)}, {top.o.area} מ"ר, {top.o.faces}. <mark>{money(top.cost)} ש"ח, לפי הנחת מחיר ולא לפי המחירון.</mark><br />{top.why.join(' · ')}.</> : <>אין חלופה פתוחה שעומדת בתקרת התוספת שנבחרה.</>}<br />הדירוג מחושב מהמודל ומההנחות שבצד, והוא משתנה איתן.</p>
      </header>

      <section className="steps" aria-label="לוח הזמנים">
        <div className="done"><b>{dmy(plan.dates.open)}</b><span>החלון נפתח</span><em>פגישה במחלקת השיווק, ושם מוצג המחירון</em></div>
        <div className={left <= 7 ? 'hot' : ''}><b>{dmy(plan.dates.request)}</b><span>בקשה חתומה ושיק מקדמה</span><em>{nis(plan.terms.deposit)} ש"ח ועוד מע"מ · {left >= 0 ? `נותרו ${left} ימים` : 'המועד עבר'}</em></div>
        <div><b>{dmy(plan.dates.sign)}</b><span>חתימה על הסכם השדרוג או השנמוך</span><em>{plan.terms.atSigning}% מהתוספת בחתימה · {leftSign >= 0 ? `נותרו ${leftSign} ימים` : 'המועד עבר'}</em></div>
        <div className="rule"><b>כל הקודם זוכה</b><span>הסדר נקבע לפי מועד הגשת הבקשה עם השיק</span><em>רק בעלי הדירות עצמם, בלי שינוי בנוסח הבקשה</em></div>
      </section>

      <section className="picks">
        {(['same', 'bigger', 'smaller'] as Track[]).map((t) => { const r = best(t); return (
          <article key={t} style={{ borderColor: COLOR[t] }} className={r === top ? 'lead' : ''}>
            <h3 style={{ color: COLOR[t] }}>{TRACKS[t]}</h3>
            {r ? <>
              <p className="big">{title(r)}</p>
              <p>{kind(r)} · {r.o.area} מ"ר · {r.o.faces}</p>
              <p><b>{money(r.cost)} ש"ח</b> · {r.why.join(' · ')}</p>
              <button type="button" className="act" onClick={() => show(r)}>הצג במודל</button>
            </> : <p className="hint">אין חלופה במסלול הזה בתוך התקרה.</p>}
          </article>
        ) })}
      </section>

      <section className="cols">
        <div>
          <h2>1. מפת החלופות: כמה משלמים, וכמה איכות מקבלים</h2>
          <Map rows={within} top={top} pick={show} />
          <p className="legend">{(Object.keys(TRACKS) as Track[]).map((t) => <span key={t}><i style={{ background: COLOR[t] }} />{TRACKS[t]}</span>)}<span><i className="sq" />הדירה שלנו</span></p>

          <h2>2. הדירוג, מהטובה לפחות טובה</h2>
          <div className="seg" role="group" aria-label="מסלול">
            <button type="button" aria-pressed={track === 'all'} onClick={() => setTrack('all')}>הכול</button>
            {(Object.keys(TRACKS) as Track[]).map((t) => <button key={t} type="button" aria-pressed={track === t} onClick={() => setTrack(t)}>{TRACKS[t]}</button>)}
          </div>
          {s.closed.length > 0 && <div className="closed"><b>הוסרו מהדירוג, כי סומנו "לא ניתן לבחירה":</b>
            {s.closed.map((k) => { const [lot, type] = k.split('|'), d = plan.doubt.find((x) => x.lot === lot && x.type === type); return (
              <p key={k}><b>{type}, בניין {lot}.</b> {d ? d.why : 'סומנה כאן ידנית.'} <button type="button" className="act" onClick={() => shut(k, false)}>החזרה לדירוג</button></p>) })}
          </div>}
          <div className="tw"><table className="mini rank">
            <thead><tr><th>מקום</th><th>חלופה</th><th>קומות פנויות</th><th>במצגת</th><th>מ"ר</th><th>שמש בחורף</th><th>כיוונים</th><th>פארק</th><th>הפרש מוערך</th><th>מהמחירון, אלפי ש"ח</th><th>ציון</th><th>זמינות</th></tr></thead>
            <tbody>
              {(all ? shown : shown.slice(0, 12)).map((r) => (
                <tr key={r.o.key} className={r === top ? 'on' : 'row'} onClick={() => show(r)} title="לחיצה מציגה את הדירה במודל">
                  <td>{within.indexOf(r) + 1}</td>
                  <td><i className="dot" style={{ background: COLOR[r.track] }} /><b>{r.o.type}</b>, בניין {r.o.lot}, {r.o.floor === 0 ? 'קרקע' : `קומה ${r.o.floor}`}<br /><small>{kind(r)}</small></td>
                  <td>{r.floors.length === 1 && r.floors[0] === 0 ? 'קרקע' : spans(r.floors)}</td>
                  <td>עמ' {pagesOf(r.o.lot, r.o.floor).grid} ו־{pagesOf(r.o.lot, r.o.floor).floor}</td>
                  <td>{r.o.area}{r.o.areaKnown ? '' : ' (הערכה)'}</td>
                  <td>{r.o.winter.toFixed(1)} שעות</td>
                  <td>{r.o.faces}</td>
                  <td className={r.o.park ? 'hi' : ''}>{r.o.park ? 'כן' : 'לא'}</td>
                  <td className={r.cost > 0 ? '' : 'hi'}>{money(r.cost)}{r.quoted ? ' (הוזן)' : ''}</td>
                  <td onClick={(e) => e.stopPropagation()}><input type="number" step={10} aria-label={`הפרש לפי המחירון, ${title(r)}`} placeholder="להזנה" value={r.quoted ? r.cost / 1000 : ''} onChange={(e) => quote(r, e.target.value)} /></td>
                  <td><b>{r.score.toFixed(0)}</b></td>
                  <td onClick={(e) => e.stopPropagation()}><button type="button" className="act shutb" onClick={() => shut(`${r.o.lot}|${r.o.type}`, true)}>לא ניתן לבחירה</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
          <p className="note">הקומה שבשורה היא הטובה ביותר בטיפוס הזה. {shown.length > 12 ? <button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'הצג רק את 12 הראשונות' : `הצג את כל ${shown.length} החלופות`}</button> : null} {hidden > 0 ? <>{hidden} חלופות מעל תקרת התוספת אינן מוצגות.</> : null} מחיר שמוזן מהמחירון נשמר בדפדפן הזה בלבד, ומחליף את ההערכה.</p>
        </div>

        <div className="calc">
          <h2>3. מה חשוב לנו</h2>
          <div className="seg wide" role="group" aria-label="העדפה">
            {(Object.keys(TASTE) as Taste[]).map((t) => <button key={t} type="button" aria-pressed={taste === t} onClick={() => setTaste(t)}>{TASTE[t].name}</button>)}
          </div>
          <p className="note"><b>מרחב:</b> מ"ר נוסף שווה לנו יותר ממחירו. <b>איזון:</b> שווה כמחירו. <b>כסף ביד:</b> שווה פחות ממחירו.</p>
          <Num id="u-cap" label="תקרת התוספת שאנחנו מוכנים לשלם" value={cap} set={setCap} step={50000} unit='ש"ח' />
          <h3>הנחות המחיר</h3>
          <Num id="u-base" label='מחיר למ"ר בקומה 5' value={p.base} set={(v) => setP({ ...p, base: v })} step={500} unit='ש"ח' />
          <Num id="u-floor" label="תוספת לכל קומה" value={p.perFloor} set={(v) => setP({ ...p, perFloor: v })} step={0.1} unit="%" />
          <Num id="u-small" label='תוספת למ"ר בדירה עד 85 מ"ר' value={p.small} set={(v) => setP({ ...p, small: v })} unit="%" />
          <Num id="u-pent" label="תוספת לפנטהאוז" value={p.pent} set={(v) => setP({ ...p, pent: v })} unit="%" />
          <Num id="u-garden" label="תוספת לדירת גן" value={p.garden} set={(v) => setP({ ...p, garden: v })} unit="%" />
          <p className="res"><b>הציון</b> = תוספת האיכות, פחות {WEIGHTS.per100k} נקודות לכל 100 אלף ש"ח שמשלמים מעבר לשווי השטח שמקבלים.<br /><b>איכות, עד 100 נקודות:</b> שמש בחורף {WEIGHTS.sun}, גובה הקומה {WEIGHTS.height}, פנייה לפארק {WEIGHTS.park}, בניין עם מעט דירות {WEIGHTS.quiet}.</p>

          <h2>4. שאלות לפגישה, מוכן להעתקה</h2>
          <pre id="ask-text" className="ask">{ask}</pre>
          <button type="button" className="act" onClick={copy}>{copied ? 'הועתק' : 'העתקת השאלות'}</button>

          <h2>5. מה לבדוק לפני שחותמים</h2>
          <ol className="verdict">
            <li><b>שני מספרים, לא אחד:</b> מחיר הדירה החלופית ומחיר הזיכוי על דירת התמורה. ההפרש לבדו מסתיר את שניהם.</li>
            <li><b>הבקשה מחייבת רק אותנו:</b> לפי הנוסח היא הצעה בלתי חוזרת, ורק חתימת החברה על ההסכם מחייבת אותה.</li>
            <li><b>הצמדה:</b> התוספת צמודה ל{plan.terms.index}, ולא תפחת מהמחיר הנקוב.</li>
            <li><b>הטענה שבדף ההסכם:</b> לשאול את עורך הדין אם בקשת שדרוג בתשלום משפיעה על הטענה בעניין מיקום הדירות המורחבות.</li>
          </ol>
        </div>
      </section>

      <section className="proof">
        <h2>6. אימות מול המצגת: מה פתוח לבחירה ומה חסום</h2>
        <p className="note"><b>{plan.rule}</b> כל חלופה בדירוג מפנה לשני העמודים במצגת שבהם אפשר לבדוק אותה.</p>
        <p className="note">{plan.partialNote}</p>
        <p className="legend"><span><i className="sq open" />פתוחה לבחירה</span><span><i className="sq shut" />לא ניתן לבחירה: דירת בעלים</span><span><i className="sq doubt" />לא מוצעת: סימון חסימה חלקי בתוכנית, או סומנה ידנית</span><span><i className="sq me" />הדירה שלנו</span><span><i className="sq lead" />החלופות המובילות</span></p>
        <div className="grids">
          {['103', '102', '101', '104'].map((lot) => (
            <div key={lot}>
              <h3>בניין {lot} · עמוד {plan.pages[lot].grid} במצגת</h3>
              <table className="avail"><tbody>
                {gridOf(lot).map((f) => (
                  <tr key={f.floor}><th>{f.floor === 0 ? 'קרקע' : f.floor}</th>{f.cells.map((c, i) => (
                    <td key={i} className={`${c.mine ? 'me' : c.partial || (c.open && s.closed.includes(`${lot}|${c.type}`)) ? 'doubt' : c.open ? 'open' : 'shut'}${picks.has(`${lot}|${c.type}|${f.floor}`) ? ' lead' : ''}`}>{c.type}</td>
                  ))}</tr>
                ))}
              </tbody></table>
            </div>
          ))}
        </div>
      </section>

      <section className="trust">
        <div className="fact"><h3>עובדה</h3>
          <p>אילו דירות פתוחות לבחירה ואילו חסומות: טבלאות הבניינים ותוכניות הקומה במצגת היזם, שני מקורות שהוצלבו. המועדים, שיק המקדמה, 7% בחתימה וכלל "כל הקודם זוכה": מכתב היזם.</p>
          <p>שטחים, קומות וכיוונים: תוכניות הבניינים וטבלת הדירות. התוכניות אינן סופיות, לפני היתר בנייה.</p></div>
        <div className="est"><h3>הערכה</h3>
          <p>שעות השמש והפנייה לפארק מחושבות מהמודל התלת־ממדי. משקלות האיכות הם שיקול דעת, והם כתובים בצד.</p>
          <p>{plan.unclear.map((u) => `${u.type}, בניין ${u.lot}, קומה ${u.floor}: ${u.why}`).join(' ')} {plan.notes.join(' ')}</p></div>
        <div className="asm"><h3>הנחה ומגבלה</h3>
          <p><b>המצגת אינה כוללת מחירים.</b> כל הפרש כספי כאן הוא הנחה, עד שמוזן מחיר מהמחירון. נוסחת ההחזר בשנמוך, לפי סעיף 20 להסכם, לא נבדקה.</p>
          <p>לא נבדקו חניה, מחסן, מיסוי ומימון. הדף אינו שומה ואינו ייעוץ משפטי.</p></div>
      </section>
    </div>
  )
}

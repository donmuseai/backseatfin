import { Delete, Search } from 'lucide-react'

/** Arabic (101) on-screen keyboard for the car, where the built-in keyboard has no Arabic.
 * Rows follow the standard Arabic 101 layout. */
const ROWS: string[][] = [
  ['ذ', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '٠', '-', '='],
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
  ['ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ'],
]
const DIACRITICS = ['َ', 'ً', 'ُ', 'ٌ', 'ِ', 'ٍ', 'ّ', 'ْ', 'ٰ', 'ٱ', 'إ', 'أ', 'آ', '،', '؟']

export function ArabicKeyboard({ onKey, onBackspace, onSubmit }: {
  onKey: (ch: string) => void
  onBackspace: () => void
  onSubmit: () => void
}) {
  const keyCls =
    'flex h-14 min-w-0 flex-1 items-center justify-center rounded-xl bg-muted text-2xl outline-none active:bg-foreground active:text-background focus-visible:ring-3 focus-visible:ring-ring/50'
  return (
    <div dir="rtl" className="flex flex-col gap-2 px-1 pt-2" aria-label="Arabic keyboard">
      {ROWS.map((row, i) => (
        <div key={i} className="flex gap-2">
          {row.map((ch) => (
            <button key={ch} type="button" className={keyCls} onClick={() => onKey(ch)}>
              {ch}
            </button>
          ))}
          {i === 0 && (
            <button type="button" aria-label="Backspace" className={keyCls + ' flex-[1.6]'} onClick={onBackspace}>
              <Delete aria-hidden className="size-7" />
            </button>
          )}
        </div>
      ))}
      <div className="flex gap-2">
        {DIACRITICS.map((ch) => (
          <button key={ch} type="button" className={keyCls + ' text-xl'} onClick={() => onKey(ch)}>
            {ch}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button type="button" className={keyCls + ' flex-[5] text-lg'} onClick={() => onKey(' ')}>
          مسافة
        </button>
        <button
          type="button"
          aria-label="Search"
          className="flex h-14 flex-[2] items-center justify-center gap-2 rounded-xl bg-foreground text-lg text-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          onClick={onSubmit}
        >
          <Search aria-hidden className="size-6" /> بحث
        </button>
      </div>
    </div>
  )
}

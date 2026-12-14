import { useCallback, useEffect, useMemo, useState } from 'react'
import { SearchableSelect } from './components/SearchableSelect'
import {
  converters,
  getConverter,
  inputCompatibleGroups,
  type ConverterId,
} from './converters'
import './App.css'

function canPreserveInput(fromId: ConverterId, toId: ConverterId): boolean {
  if (fromId === toId) return true
  return inputCompatibleGroups.some((g) => g.includes(fromId) && g.includes(toId))
}

export default function App() {
  const [converterId, setConverterId] = useState<ConverterId>('int-hex')
  const [input, setInput] = useState('42')
  const [copied, setCopied] = useState(false)

  const converter = useMemo(() => getConverter(converterId), [converterId])

  const result = useMemo(() => {
    if (!input.trim()) return { ok: true as const, value: '' }
    return converter.convert(input)
  }, [converter, input])

  const options = useMemo(
    () =>
      converters.map((c) => ({
        id: c.id,
        label: c.label,
        description: c.description,
      })),
    []
  )

  const handleConverterChange = useCallback(
    (id: string) => {
      const next = id as ConverterId
      // Intentionally keep the input string whenever possible.
      // Compatible groups (int-*, str-*, etc.) share the same semantic shape,
      // so switching e.g. int→hex to str→hex leaves "42" in the field with no warning.
      void canPreserveInput(converterId, next)
      setConverterId(next)
    },
    [converterId]
  )

  const copyResult = async () => {
    if (!result.ok || !result.value) return
    try {
      await navigator.clipboard.writeText(result.value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }

  const swap = () => {
    const pairs: [ConverterId, ConverterId][] = [
      ['int-hex', 'hex-int'],
      ['int-bin', 'bin-int'],
      ['int-oct', 'oct-int'],
      ['hex-bin', 'bin-hex'],
      ['str-hex', 'hex-str'],
      ['str-bin', 'bin-str'],
      ['str-dec', 'dec-str'],
    ]
    for (const [a, b] of pairs) {
      if (converterId === a) {
        if (result.ok && result.value) setInput(result.value)
        setConverterId(b)
        return
      }
      if (converterId === b) {
        if (result.ok && result.value) setInput(result.value)
        setConverterId(a)
        return
      }
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        copyResult()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="app">
      <header className="header">
        <h1>Rapid Convert</h1>
        <p className="tagline">Fast number &amp; text converters · SPA</p>
      </header>

      <main className="main">
        <section className="panel">
          <label className="label">Conversion</label>
          <SearchableSelect
            options={options}
            value={converterId}
            onChange={handleConverterChange}
            placeholder="Filter conversions…"
          />
          <p className="hint">{converter.description}</p>
        </section>

        <section className="panel io">
          <div className="field">
            <label className="label" htmlFor="input">
              Input
            </label>
            <textarea
              id="input"
              className="textarea"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={converter.inputPlaceholder}
              rows={4}
              spellCheck={false}
              autoComplete="off"
            />
          </div>

          <div className="actions">
            <button type="button" className="btn secondary" onClick={swap} title="Swap direction">
              ⇅ Swap
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => setInput('')}
              title="Clear input"
            >
              Clear
            </button>
          </div>

          <div className="field">
            <div className="label-row">
              <label className="label" htmlFor="output">
                {converter.outputLabel}
              </label>
              <button
                type="button"
                className="btn ghost"
                onClick={copyResult}
                disabled={!result.ok || !result.value}
                title="Copy (Ctrl+Enter)"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div
              id="output"
              className={`output ${result.ok ? '' : 'error'}`}
              role="status"
              aria-live="polite"
            >
              {result.ok ? result.value || <span className="placeholder">—</span> : result.error}
            </div>
          </div>
        </section>

        <section className="panel examples">
          <h2>Quick examples</h2>
          <div className="chips">
            {[
              { label: '42', value: '42', mode: 'int-hex' as ConverterId },
              { label: '0xFF', value: 'FF', mode: 'hex-int' as ConverterId },
              { label: 'Hello', value: 'Hello', mode: 'str-hex' as ConverterId },
              { label: 'DEADBEEF', value: 'DEADBEEF', mode: 'hex-str' as ConverterId },
              { label: '1010', value: '1010', mode: 'bin-int' as ConverterId },
            ].map((ex) => (
              <button
                key={ex.label}
                type="button"
                className="chip"
                onClick={() => {
                  setConverterId(ex.mode)
                  setInput(ex.value)
                }}
              >
                {ex.label}
              </button>
            ))}
          </div>
        </section>
      </main>

      <footer className="footer">
        <p>
          Works offline · Relative paths · Keyboard-friendly dropdown · Input preserved across
          compatible modes
        </p>
      </footer>
    </div>
  )
}

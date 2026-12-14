import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

export interface SelectOption {
  id: string
  label: string
  description?: string
}

interface Props {
  options: SelectOption[]
  value: string
  onChange: (id: string) => void
  placeholder?: string
  className?: string
}

export function SearchableSelect({ options, value, onChange, placeholder = 'Search…', className }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()

  const selected = options.find((o) => o.id === value)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        (o.description?.toLowerCase().includes(q) ?? false)
    )
  }, [options, query])

  // Reset highlight when filter changes
  useEffect(() => {
    setHighlight(0)
  }, [query, open])

  // Scroll highlighted into view
  useEffect(() => {
    if (!open || !listRef.current) return
    const el = listRef.current.children[highlight] as HTMLElement | undefined
    el?.scrollIntoView({ block: 'nearest' })
  }, [highlight, open])

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
  }, [])

  const confirm = useCallback(
    (id: string) => {
      onChange(id)
      close()
      // Keep focus management simple
      inputRef.current?.blur()
    },
    [onChange, close]
  )

  // Click outside
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        close()
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open, close])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        setOpen(true)
      }
      return
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setHighlight((h) => (filtered.length ? (h + 1) % filtered.length : 0))
        break
      case 'ArrowUp':
        e.preventDefault()
        setHighlight((h) => (filtered.length ? (h - 1 + filtered.length) % filtered.length : 0))
        break
      case 'Enter':
        e.preventDefault()
        if (filtered[highlight]) confirm(filtered[highlight].id)
        break
      case 'Escape':
        e.preventDefault()
        close()
        break
      case 'Tab':
        close()
        break
    }
  }

  return (
    <div className={`searchable-select ${className ?? ''}`} ref={containerRef}>
      <div
        className={`select-trigger ${open ? 'open' : ''}`}
        onClick={() => {
          setOpen(true)
          setTimeout(() => inputRef.current?.focus(), 0)
        }}
      >
        <span className="select-value">{selected?.label ?? 'Select conversion…'}</span>
        <span className="select-chevron" aria-hidden>
          ▾
        </span>
      </div>

      {open && (
        <div className="select-dropdown" role="listbox" id={listId}>
          <input
            ref={inputRef}
            type="text"
            className="select-filter"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-controls={listId}
            aria-activedescendant={filtered[highlight] ? `${listId}-${filtered[highlight].id}` : undefined}
          />
          <ul ref={listRef} className="select-options">
            {filtered.length === 0 && <li className="select-empty">No matches</li>}
            {filtered.map((opt, i) => (
              <li
                key={opt.id}
                id={`${listId}-${opt.id}`}
                role="option"
                aria-selected={opt.id === value}
                className={`select-option ${i === highlight ? 'highlighted' : ''} ${opt.id === value ? 'selected' : ''}`}
                onMouseEnter={() => setHighlight(i)}
                onMouseDown={(e) => {
                  e.preventDefault() // keep focus
                  confirm(opt.id)
                }}
              >
                <span className="opt-label">{opt.label}</span>
                {opt.description && <span className="opt-desc">{opt.description}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

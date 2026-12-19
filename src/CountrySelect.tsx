import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { countryOptions } from '../shared/countries'

export function CountrySelect({ label, value, onChange, excludeCode }: { label: string; value: string; onChange: (code: string) => void; excludeCode?: string }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const selected = countryOptions.find((country) => country.code === value)
  const filtered = useMemo(() => countryOptions.filter((country) => country.code !== excludeCode && country.searchText.includes(query.trim().toLowerCase())).slice(0, 80), [excludeCode, query])
  useEffect(() => {
    const close = (event: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  return <div className="country-field" ref={rootRef}><span className="form-label">{label}</span><button type="button" className={`country-trigger ${open ? 'is-open' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => { setOpen(!open); setQuery('') }}>{selected ? <><span className="country-flag">{selected.flag}</span><span className="country-name">{selected.name}</span><span className="country-code">{selected.code}</span></> : <span className="country-placeholder">Select a country</span>}<ChevronDown size={16}/></button>{open && <div className="country-menu"><div className="country-search"><Search size={15}/><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); if (event.key === 'Enter' && filtered[0]) { onChange(filtered[0].code); setOpen(false) } }} placeholder="Search name or code" aria-label={`Search ${label.toLowerCase()}`}/>{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear country search"><X size={14}/></button>}</div><div className="country-list" role="listbox" aria-label={label}>{filtered.map((country) => <button type="button" role="option" aria-selected={country.code === value} className="country-option" key={country.code} onClick={() => { onChange(country.code); setOpen(false) }}><span className="country-flag">{country.flag}</span><span className="country-name">{country.name}</span><span className="country-code">{country.code}</span>{country.code === value && <Check size={15}/>}</button>)}{filtered.length === 0 && <div className="country-empty">No countries match “{query}”.</div>}</div></div>}</div>
}

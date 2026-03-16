import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import mergedDatasetUrl from '../assets/dataset-gabungan.txt?url'

const INITIAL_QUERY = 'mata'
const DEFAULT_HARD_ENDINGS = new Set(['q', 'x', 'z', 'v', 'f'])

function normalizeToken(value) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[0-9]/g, ' ')
    .replace(/[’']/g, '')
    .replace(/[^\p{Letter}\s-]/gu, ' ')
    .replace(/-/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractDictionary(wordListText) {
  const words = new Set()

  wordListText.split(/\r?\n/).forEach((line) => {
    const token = normalizeToken(line)

    if (!token || token.includes(' ') || token.length < 3) {
      return
    }

    words.add(token)
  })

  return Array.from(words).sort((left, right) => left.localeCompare(right, 'id'))
}

export default function SambungKataPage() {
  const [dictionary, setDictionary] = useState([])
  const [query, setQuery] = useState(INITIAL_QUERY)
  const [markedWords, setMarkedWords] = useState([])
  const [endingFilter, setEndingFilter] = useState('')
  const [trapMode, setTrapMode] = useState(true)
  const [visibleCount, setVisibleCount] = useState(30)
  const [error, setError] = useState('')
  const deferredQuery = useDeferredValue(query)

  useEffect(() => {
    let cancelled = false

    async function loadDictionary() {
      try {
        const response = await fetch(mergedDatasetUrl)

        if (!response.ok) {
          throw new Error(`Gagal membaca dataset: ${response.status}`)
        }

        const wordListText = await response.text()
        const words = extractDictionary(wordListText)

        if (!cancelled) {
          setDictionary(words)
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Gagal memuat dataset.')
        }
      }
    }

    loadDictionary()

    return () => {
      cancelled = true
    }
  }, [])

  const normalizedQuery = useMemo(
    () => normalizeToken(deferredQuery).replace(/\s+/g, ''),
    [deferredQuery],
  )

  const markedSet = useMemo(() => new Set(markedWords), [markedWords])

  const startCountByLetter = useMemo(() => {
    const counts = new Map()

    dictionary.forEach((word) => {
      const first = word[0]
      counts.set(first, (counts.get(first) ?? 0) + 1)
    })

    return counts
  }, [dictionary])

  const scopedWords = useMemo(() => {
    if (!normalizedQuery) {
      return dictionary
    }

    return dictionary.filter((word) => word.startsWith(normalizedQuery))
  }, [dictionary, normalizedQuery])

  const difficultEndings = useMemo(() => {
    const endingCounter = new Map()

    scopedWords.forEach((word) => {
      const end = word.at(-1)
      endingCounter.set(end, (endingCounter.get(end) ?? 0) + 1)
    })

    return Array.from(endingCounter.keys())
      .map((ending) => ({
        ending,
        options: startCountByLetter.get(ending) ?? 0,
        totalInSearch: endingCounter.get(ending) ?? 0,
      }))
      .sort((a, b) => a.options - b.options || a.ending.localeCompare(b.ending, 'id'))
      .slice(0, 6)
  }, [scopedWords, startCountByLetter])

  const hardEndingSet = useMemo(() => {
    const generated = difficultEndings.map((item) => item.ending)
    return new Set([...DEFAULT_HARD_ENDINGS, ...generated])
  }, [difficultEndings])

  const getTrapScore = useCallback(
    (word) => {
      const ending = word.at(-1)
      const continuation = startCountByLetter.get(ending) ?? 0
      const suffix = word.slice(-2)
      const hardSuffixBonus = /(ax|ex|ix|ox|ux|q)$/.test(suffix) ? 4 : 0
      const hardEndingBonus = hardEndingSet.has(ending) ? 3 : 0

      return (50 - Math.min(50, continuation)) + hardEndingBonus + hardSuffixBonus
    },
    [hardEndingSet, startCountByLetter],
  )

  const suggestions = useMemo(() => {
    const baseList = !normalizedQuery
      ? dictionary
      : dictionary.filter((word) => word.startsWith(normalizedQuery))

    const cleaned = baseList.filter((word) => !markedSet.has(word))
    const endingFiltered = endingFilter
      ? cleaned.filter((word) => word.endsWith(endingFilter))
      : cleaned

    if (!trapMode) {
      return endingFiltered.slice(0, 40)
    }

    return endingFiltered
      .sort((left, right) => {
        const scoreDiff = getTrapScore(right) - getTrapScore(left)
        if (scoreDiff !== 0) {
          return scoreDiff
        }

        return left.localeCompare(right, 'id')
      })
      .slice(0, 40)
  }, [dictionary, endingFilter, getTrapScore, markedSet, normalizedQuery, trapMode])

  const trapRecommendations = useMemo(() => {
    if (!normalizedQuery) {
      return []
    }

    return dictionary
      .filter((word) => word.includes(normalizedQuery))
      .filter((word) => !markedSet.has(word))
      .sort((left, right) => getTrapScore(right) - getTrapScore(left))
      .slice(0, 5)
  }, [dictionary, getTrapScore, markedSet, normalizedQuery])

  useEffect(() => {
    setVisibleCount(30)
  }, [normalizedQuery, endingFilter, trapMode, markedWords.length])

  const visibleSuggestions = useMemo(
    () => suggestions.slice(0, visibleCount),
    [suggestions, visibleCount],
  )

  const handleSuggestionScroll = (event) => {
    const { scrollTop, clientHeight, scrollHeight } = event.currentTarget

    if (scrollTop + clientHeight < scrollHeight - 24) {
      return
    }

    setVisibleCount((current) => Math.min(current + 30, suggestions.length))
  }

  const toggleMark = (word) => {
    setMarkedWords((previous) => {
      if (previous.includes(word)) {
        return previous.filter((item) => item !== word)
      }

      return [...previous, word]
    })
  }

  const resetMarkedWords = () => {
    setMarkedWords([])
  }

  return (
    <main className="sambung-shell">
      <section className="hero-panel">
        <p className="eyebrow">/games/sambungkata</p>
        <h1>Sambung kata dari dataset KBBI Anda</h1>
        <p className="hero-copy">
          Masukkan kata awal, lalu aplikasi akan membantu memilih kata trap berdasarkan
          akhiran yang opsi lanjutannya paling sedikit.
        </p>

        <div className="search-panel">
          <label className="search-label" htmlFor="kata-awal">
            Kata awal
          </label>
          {error ? <span className="status-badge error">{error}</span> : null}

          <div className="suggestion-toolbar">
            <span className="status-badge">{markedWords.length.toLocaleString('id-ID')} mark</span>
            <button
              className={`suggestion-pill trap-toggle ${trapMode ? 'is-active' : ''}`}
              type="button"
              onClick={() => setTrapMode((previous) => !previous)}
            >
              Trap mode: {trapMode ? 'ON' : 'OFF'}
            </button>
            <button className="suggestion-pill" type="button" onClick={resetMarkedWords}>
              Reset mark
            </button>
          </div>

          <div className="search-row">
            <input
              id="kata-awal"
              className="search-input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Contoh: mata"
              autoComplete="off"
            />
            <button
              className="clear-keyword-button"
              type="button"
              onClick={() => setQuery('')}
              disabled={!query}
              title="Hapus keyword"
            >
              Reset keyword
            </button>
          </div>

          <div className="result-inline-head">
            <span className="search-label">
              Hasil search: {visibleSuggestions.length.toLocaleString('id-ID')} /
              {' '}
              {suggestions.length.toLocaleString('id-ID')} kata
              {endingFilter ? ` (akhiran ${endingFilter})` : ''}
            </span>
            {endingFilter ? (
              <button
                className="suggestion-pill"
                type="button"
                onClick={() => setEndingFilter('')}
              >
                Hapus filter akhiran
              </button>
            ) : null}
          </div>

          <div
            className="suggestion-row"
            aria-label="Saran kata awal"
            onScroll={handleSuggestionScroll}
          >
            {visibleSuggestions.map((word) => {
              const ending = word.at(-1)
              const continuation = startCountByLetter.get(ending) ?? 0
              const isTrap = getTrapScore(word) >= 40

              return (
                <button
                  className={`suggestion-select ${markedSet.has(word) ? 'is-marked' : ''}`}
                  type="button"
                  key={word}
                  onClick={() => toggleMark(word)}
                  title={`Akhiran ${ending}, lanjutan ${continuation}${isTrap ? ', trap' : ''}`}
                >
                  {word}
                </button>
              )
            })}
            {visibleSuggestions.length < suggestions.length ? (
              <p className="lazy-hint">Scroll ke bawah untuk memuat kata berikutnya...</p>
            ) : null}
          </div>

          <div className="trap-hints" aria-label="Akhiran sulit">
            <p className="search-label">Akhiran trap tersulit</p>
            <div className="marked-row">
              {difficultEndings.map((item) => (
                <button
                  className={`marked-chip trap-chip ${endingFilter === item.ending ? 'is-selected' : ''}`}
                  key={`hard-${item.ending}`}
                  type="button"
                  onClick={() =>
                    setEndingFilter((current) => (current === item.ending ? '' : item.ending))
                  }
                >
                  {item.ending} ({item.totalInSearch} hasil, {item.options} opsi)
                </button>
              ))}
            </div>
          </div>

          <div className="marked-panel" aria-label="Kata yang sudah di-mark">
            <p className="search-label">Kata sudah di-mark</p>
            {markedWords.length > 0 ? (
              <div className="marked-row">
                {markedWords.map((word) => (
                  <span className="marked-chip" key={`marked-${word}`}>
                    {word}
                  </span>
                ))}
              </div>
            ) : (
              <p className="marked-empty">Belum ada kata yang di-mark.</p>
            )}
          </div>

          {trapRecommendations.length > 0 ? (
            <div className="trap-hints" aria-label="Rekomendasi kata trap">
              <p className="search-label">Rekomendasi kata trap untuk "{normalizedQuery}"</p>
              <div className="marked-row">
                {trapRecommendations.map((word) => (
                  <button
                    className="marked-chip trap-chip"
                    type="button"
                    key={`trap-${word}`}
                    onClick={() => setQuery(word)}
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  )
}

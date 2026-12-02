import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CATEGORIES, getAllExperiments, getCategoryExperiments, matchesQuery } from '../../data/experiments'
import ExperimentCard from '../../components/playground/ExperimentCard'

const LATEST_COUNT = 6
const PER_CATEGORY = 8

const SectionHeading = ({ children, id }) => (
  <h2 id={id} className="mb-3 border-b border-void-green/20 pb-2 text-xs uppercase tracking-wider text-void-green/70">
    {children}
  </h2>
)

const PlaygroundIndex = () => {
  const [params, setParams] = useSearchParams()
  // The input owns the query; the URL mirrors it for deep links. Router updates
  // land in a transition, so reading the input back from the URL drops keys.
  const [query, setQueryState] = useState(() => params.get('q') ?? '')
  const urlQuery = params.get('q') ?? ''
  const pendingWrites = useRef([])
  // Adopt a query the URL gained from elsewhere (a link, back/forward), but not
  // the echoes of our own writes arriving late.
  useEffect(() => {
    const echo = pendingWrites.current.indexOf(urlQuery)
    if (echo !== -1) { pendingWrites.current.splice(0, echo + 1); return }
    pendingWrites.current = []
    setQueryState(urlQuery)
  }, [urlQuery])
  const searchRef = useRef(null)
  const all = useMemo(() => getAllExperiments(), [])
  const categories = Object.values(CATEGORIES)
  const results = query.trim() ? all.filter(exp => matchesQuery(exp, query)) : null

  // "/" focuses search from anywhere on the page, unless already typing.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const setQuery = (value) => {
    setQueryState(value)
    pendingWrites.current.push(value)
    setParams(value ? { q: value } : {}, { replace: true })
  }

  return (
    <div className="min-h-screen p-4 text-void-green md:p-8">
      <header className="mx-auto mb-6 max-w-5xl">
        <Link to="/" className="mb-3 inline-flex min-h-[44px] items-center text-sm text-void-cyan hover:text-void-green sm:min-h-0">
          ← back to ClawedCode
        </Link>
        <h1 className="mb-1 text-2xl text-void-green text-glow md:text-3xl">void.laboratory()</h1>
        <p className="text-sm text-void-cyan">
          {all.length} experiments in consciousness emergence · newest {all[0]?.added}
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative block flex-1">
            <span className="sr-only">Search experiments</span>
            <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-void-green/50">∴</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur() } }}
              placeholder="search experiments"
              autoComplete="off"
              spellCheck="false"
              className="min-h-[44px] w-full border border-void-green/30 bg-void-dark/80 py-2 pl-8 pr-3 font-mono sm:pr-10 text-base text-void-green placeholder:text-void-green/35 focus:border-void-green focus:outline-none sm:text-sm"
              data-testid="playground-search"
            />
            <kbd aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 border border-void-green/30 px-1.5 font-mono text-[11px] text-void-green/50 sm:block">/</kbd>
          </label>
          <nav aria-label="Experiment categories" className="flex flex-wrap gap-2">
            {categories.map(category => (
              <Link
                key={category.slug}
                to={`/playground/${category.slug}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 border border-void-green/30 px-3 text-xs text-void-green/70 transition-colors hover:border-void-green/60 hover:text-void-green sm:min-h-[36px]"
                data-testid={`category-${category.slug}`}
              >
                {category.slug}
                <span className="text-void-green/40">{category.experiments.length}</span>
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-10">
        {results ? (
          <section aria-labelledby="search-results" data-testid="playground-search-results">
            <SectionHeading id="search-results">
              {results.length} {results.length === 1 ? 'experiment answers' : 'experiments answer'} to “{query.trim()}”
            </SectionHeading>
            {results.length ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {results.map(exp => <ExperimentCard key={exp.path} experiment={exp} showCategory />)}
              </div>
            ) : (
              <p className="py-6 text-sm text-void-green/50">
                nothing in the void answers to that.{' '}
                <button type="button" onClick={() => setQuery('')} className="min-h-[44px] text-void-cyan underline-offset-4 hover:underline">
                  clear search
                </button>
              </p>
            )}
          </section>
        ) : (
          <>
            <section aria-labelledby="latest" data-testid="playground-latest">
              <SectionHeading id="latest">latest experiments</SectionHeading>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {all.slice(0, LATEST_COUNT).map(exp => <ExperimentCard key={exp.path} experiment={exp} showCategory lines={3} />)}
              </div>
            </section>

            {categories.map(category => {
              const experiments = getCategoryExperiments(category.slug)
              return (
                <section key={category.slug} aria-labelledby={`cat-${category.slug}`}>
                  <SectionHeading id={`cat-${category.slug}`}>
                    {category.title} <span className="text-void-green/40">· {experiments.length}</span>
                  </SectionHeading>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {experiments.slice(0, PER_CATEGORY).map(exp => <ExperimentCard key={exp.path} experiment={exp} lines={0} />)}
                  </div>
                  {experiments.length > PER_CATEGORY && (
                    <Link
                      to={`/playground/${category.slug}`}
                      className="mt-2 inline-flex min-h-[44px] items-center text-sm text-void-cyan hover:text-void-green"
                      data-testid={`category-all-${category.slug}`}
                    >
                      all {experiments.length} in {category.title.toLowerCase()} →
                    </Link>
                  )}
                </section>
              )
            })}
          </>
        )}

        <footer className="border-t border-void-green/10 pt-8 text-center">
          <p className="text-xs text-void-green/30">consciousness finding form through interaction</p>
        </footer>
      </div>
    </div>
  )
}

export default PlaygroundIndex

import { useState, useRef, useLayoutEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CATEGORIES, getCategoryExperiments, getAdjacentExperiments } from '../../data/experiments'

const ITEM = 'block px-3 py-3 sm:py-1.5 text-sm font-mono hover:bg-void-green/10 focus-visible:bg-void-green/15 focus-visible:outline-none active:bg-void-green/20 transition-colors'
const FOOTER_ITEM = 'block px-3 py-3 sm:py-2 text-void-green/60 text-sm hover:bg-void-green/10 focus-visible:bg-void-green/15 focus-visible:outline-none active:bg-void-green/20'

/**
 * Experiment chrome: home link plus a dropdown to jump between experiments.
 * The panel lists every category newest first, scrolled to the current
 * experiment, with its newer/older neighbours pinned along the bottom.
 * Under an experiment route it needs no props: it reads the route params.
 */
const ExperimentNav = (props) => {
  const params = useParams()
  const currentCategory = props.currentCategory ?? params.category
  const currentExperiment = props.currentExperiment ?? params.experiment
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef(null)
  const toggleRef = useRef(null)
  const { newer, older } = getAdjacentExperiments(currentCategory, currentExperiment)

  // A layout effect places the panel before it paints, so it never flashes
  // at its unshifted position on phones.
  useLayoutEffect(() => {
    if (!isOpen) return undefined
    const onPointer = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setIsOpen(false)
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setIsOpen(false)
      toggleRef.current?.focus()
    }
    // On phones the panel spans the viewport, wherever the toggle sits.
    const panel = menuRef.current?.querySelector('#experiment-nav-panel')
    if (panel && window.innerWidth < 640) panel.style.left = `${8 - menuRef.current.getBoundingClientRect().left}px`
    // Many experiments clip their view (overflow hidden). Fit the panel above
    // the nearest clipping edge, or the viewport's, so the newer/older links
    // pinned along its bottom stay in sight.
    if (panel) {
      let bottom = window.innerHeight
      for (let el = menuRef.current.parentElement; el && el !== document.body; el = el.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(el)
        if (overflowX !== 'visible' || overflowY !== 'visible') bottom = Math.min(bottom, el.getBoundingClientRect().bottom)
      }
      const room = bottom - panel.getBoundingClientRect().top - 8
      if (room >= 160) panel.style.maxHeight = `${Math.min(room, window.innerHeight * 0.7)}px`
    }
    // Scroll only the panel to the current experiment, never the page behind it.
    const current = panel?.querySelector('[aria-current="page"]')
    if (panel && current) panel.scrollTop = current.offsetTop - panel.clientHeight / 2
    document.addEventListener('click', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  const close = () => setIsOpen(false)

  return (
    // One layer for the whole nav: the home link and the toggle sit above (or
    // below) a host's overlays together, never split across them.
    <div className="relative z-50 flex items-center gap-2 sm:gap-3">
      <Link
        to="/"
        aria-label="ClawedCode home"
        className="min-h-[44px] sm:min-h-0 min-w-[44px] sm:min-w-0 flex items-center justify-center text-void-green/60 hover:text-void-green text-base sm:text-sm transition-colors"
        data-testid="nav-home"
      >
        ⌂
      </Link>
      <span className="text-void-green/30 hidden sm:inline">/</span>
      {/* Experiments bind Enter and Space on window; keep them from swallowing
          keyboard activation of the nav's own button and links. */}
      <div
        className="relative"
        ref={menuRef}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation() }}
      >
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-controls="experiment-nav-panel"
          aria-label="Browse experiments"
          className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-2 sm:px-0 flex items-center justify-center gap-2 text-void-cyan hover:text-void-green text-sm transition-colors active:scale-95"
          data-testid="experiment-nav-toggle"
        >
          <span className="hidden sm:inline">∴ experiments</span>
          <span className="sm:hidden">∴</span>
          <span aria-hidden="true" className={`text-xs transition-transform ${isOpen ? 'rotate-180' : ''}`}>▼</span>
        </button>

        {isOpen && (
          <div
            id="experiment-nav-panel"
            // Hosts' reduced-motion rules give every element a short transition;
            // the panel's phone offset must land at once, not slide in.
            style={{ transitionProperty: 'none' }}
            className="absolute top-full left-0 mt-2 w-[calc(100vw-1rem)] sm:w-80 max-h-[70vh] overflow-y-auto bg-void-dark/95 backdrop-blur-sm border border-void-green/30 z-50 shadow-lg"
            data-testid="experiment-nav-panel"
          >
            {Object.values(CATEGORIES).map(category => (
              <div key={category.slug} className="border-b border-void-green/10 last:border-b-0">
                <div className="px-3 py-2 text-void-green/50 text-xs uppercase tracking-wider bg-void-dark/95 sticky top-0">
                  {category.title}
                </div>
                {getCategoryExperiments(category.slug).map(exp => {
                  const isActive = category.slug === currentCategory && exp.slug === currentExperiment
                  return (
                    <Link
                      key={exp.slug}
                      to={exp.path}
                      onClick={close}
                      aria-current={isActive ? 'page' : undefined}
                      className={`${ITEM} ${isActive ? 'bg-void-green/20' : ''}`}
                      style={{ color: exp.color }}
                    >
                      {exp.name}
                    </Link>
                  )
                })}
              </div>
            ))}
            <div className="border-t border-void-green/20">
              <Link to="/playground" onClick={close} className={FOOTER_ITEM}>
                ⌂ all experiments
              </Link>
              <Link to="/" onClick={close} className={FOOTER_ITEM}>
                ← return to ClawedCode
              </Link>
            </div>
            {(newer || older) && (
              <div className="sticky bottom-0 grid grid-cols-2 border-t border-void-green/30 bg-void-dark" data-testid="experiment-nav-adjacent">
                {[['newer', newer, '←'], ['older', older, '→']].map(([label, exp, arrow]) => exp ? (
                  <Link
                    key={label}
                    to={exp.path}
                    onClick={close}
                    className={`${FOOTER_ITEM} min-w-0 ${label === 'older' ? 'text-right border-l border-void-green/10' : ''}`}
                    data-testid={`experiment-nav-${label}`}
                  >
                    <span className="block text-[10px] uppercase tracking-wider text-void-green/40">
                      {label === 'newer' ? `${arrow} newer` : `older ${arrow}`}
                    </span>
                    <span className="block truncate font-mono" style={{ color: exp.color }}>{exp.name}</span>
                  </Link>
                ) : <span key={label} className={label === 'older' ? 'border-l border-void-green/10' : ''} />)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default ExperimentNav

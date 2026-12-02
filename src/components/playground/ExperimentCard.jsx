import { Link } from 'react-router-dom'

/**
 * One experiment as a link card: name in its own colour, publish date,
 * optional category label and the description: `lines` clamps it, 0 hides it,
 * null shows all of it.
 */
const ExperimentCard = ({ experiment, showCategory = false, lines = 2 }) => (
  <Link
    to={experiment.path}
    className="group flex min-h-[44px] flex-col gap-1 border border-void-green/20 bg-void-dark/60 px-3 py-2.5 transition-colors hover:border-void-green/60 focus-visible:border-void-green focus-visible:outline focus-visible:outline-1 focus-visible:outline-void-green"
    data-testid={`exp-${experiment.slug}`}
  >
    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span
        className="min-w-0 break-words font-mono text-sm transition-all group-hover:text-glow group-focus-visible:text-glow"
        style={{ color: experiment.color }}
      >
        {experiment.name}
      </span>
      {experiment.added && (
        <time dateTime={experiment.added} className="shrink-0 font-mono text-[11px] text-void-green/40">
          {experiment.added}
        </time>
      )}
    </span>
    {showCategory && (
      <span className="text-[11px] uppercase tracking-wider text-void-cyan/60">{experiment.categoryTitle}</span>
    )}
    {lines !== 0 && (
      <span
        className="overflow-hidden text-xs leading-relaxed text-void-green/60"
        style={lines ? { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines } : undefined}
      >
        {experiment.desc}
      </span>
    )}
  </Link>
)

export default ExperimentCard

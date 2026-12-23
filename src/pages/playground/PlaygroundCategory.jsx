import { Link, useParams, Navigate } from 'react-router-dom'
import { CATEGORIES, getCategory, getCategoryExperiments } from '../../data/experiments'
import ExperimentCard from '../../components/playground/ExperimentCard'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const PlaygroundCategory = () => {
  const { category: categorySlug } = useParams()
  const category = getCategory(categorySlug)
  useDocumentTitle(category?.title)

  if (!category) {
    return <Navigate to="/playground" replace />
  }

  const experiments = getCategoryExperiments(categorySlug)

  return (
    <div className="min-h-screen p-4 text-void-green md:p-8">
      <header className="mx-auto mb-6 max-w-6xl">
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-x-2 text-sm">
          <Link to="/" className="inline-flex min-h-[44px] items-center text-void-cyan hover:text-void-green sm:min-h-0">ClawedCode</Link>
          <span className="text-void-green/30">/</span>
          <Link to="/playground" className="inline-flex min-h-[44px] items-center text-void-cyan hover:text-void-green sm:min-h-0">void.laboratory()</Link>
          <span className="text-void-green/30">/</span>
          <span className="text-void-green" aria-current="page">{category.title}</span>
        </nav>

        <h1 className="mb-2 text-2xl text-void-green text-glow md:text-3xl">{category.title}</h1>
        <p className="text-void-cyan">{category.tagline} · {experiments.length} experiments, newest first</p>
      </header>

      <nav aria-label="Experiment categories" className="mx-auto mb-6 max-w-6xl">
        <div className="flex flex-wrap gap-2">
          {Object.values(CATEGORIES).map(cat => {
            const isActive = cat.slug === categorySlug
            return (
              <Link
                key={cat.slug}
                to={`/playground/${cat.slug}`}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center gap-1.5 border px-3 text-sm transition-colors sm:min-h-[36px] ${
                  isActive
                    ? 'border-void-green bg-void-green/10 text-void-green'
                    : 'border-void-green/30 text-void-green/60 hover:border-void-green/60'
                }`}
                data-testid={`category-tab-${cat.slug}`}
              >
                {cat.title}
                <span className="text-void-green/40">{cat.experiments.length}</span>
              </Link>
            )
          })}
        </div>
      </nav>

      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="category-experiments">
          {experiments.map(exp => <ExperimentCard key={exp.slug} experiment={exp} lines={null} />)}
        </div>
      </div>
    </div>
  )
}

export default PlaygroundCategory

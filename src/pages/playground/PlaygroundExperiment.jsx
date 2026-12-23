import { lazy, Suspense } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { getCategory, getExperiment } from '../../data/experiments'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

// Every experiment component is code-split by file. Its route slug is the
// file name in kebab case (SplatRecall.jsx -> splat-recall), so a new
// experiment needs only its file and its registry entry.
const slugForPath = (path) => path
  .split('/')
  .at(-1)
  .replace(/\.jsx$/, '')
  .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
  .toLowerCase()

const EXPERIMENT_COMPONENTS = Object.fromEntries(
  Object.entries(import.meta.glob('../../components/playground/experiments/*/*.jsx'))
    .map(([path, loader]) => [slugForPath(path), lazy(loader)])
)

const LoadingExperiment = ({ color }) => (
  <div
    className="fixed inset-0 grid place-items-center bg-[#050706] font-mono"
    role="status"
    aria-label="Loading experiment"
  >
    <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em]" style={{ color }}>
      <span className="h-2 w-2 animate-pulse border border-current" />
      waking local experiment
    </div>
  </div>
)

const PlaygroundExperiment = () => {
  const { category: categorySlug, experiment: experimentSlug } = useParams()
  const category = getCategory(categorySlug)
  const experiment = getExperiment(categorySlug, experimentSlug)
  const ExperimentComponent = experiment && EXPERIMENT_COMPONENTS[experimentSlug]

  useDocumentTitle(experiment?.name)

  if (!category || !ExperimentComponent) {
    return <Navigate to="/playground" replace />
  }

  return (
    <Suspense fallback={<LoadingExperiment color={experiment.color} />}>
      <ExperimentComponent category={category} experiment={experiment} />
    </Suspense>
  )
}

export default PlaygroundExperiment

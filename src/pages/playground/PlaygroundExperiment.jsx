import { lazy, Suspense } from 'react'
import { Link, useParams, Navigate } from 'react-router-dom'
import { getCategory, getExperiment } from '../../data/experiments'

const ApertureChoir = lazy(() => import('../../components/playground/experiments/emergence/ApertureChoir'))
const RemainderTransit = lazy(() => import('../../components/playground/experiments/emergence/RemainderTransit'))
const InterfaceFamiliar = lazy(() => import('../../components/playground/experiments/emergence/InterfaceFamiliar'))
const EscapementGarden = lazy(() => import('../../components/playground/experiments/emergence/EscapementGarden'))
const PlumbReckoner = lazy(() => import('../../components/playground/experiments/consciousness/PlumbReckoner'))
const AbacusViscera = lazy(() => import('../../components/playground/experiments/consciousness/AbacusViscera'))
const AlembicLedger = lazy(() => import('../../components/playground/experiments/physics/AlembicLedger'))
const BorrowedTomorrow = lazy(() => import('../../components/playground/experiments/emergence/BorrowedTomorrow'))
const SluiceMagistrate = lazy(() => import('../../components/playground/experiments/physics/SluiceMagistrate'))
const GnomonParish = lazy(() => import('../../components/playground/experiments/physics/GnomonParish'))
const BellFoundry = lazy(() => import('../../components/playground/experiments/physics/BellFoundry'))
const ExchangeNocturne = lazy(() => import('../../components/playground/experiments/linguistics/ExchangeNocturne'))
const CairnSurvey = lazy(() => import('../../components/playground/experiments/physics/CairnSurvey'))
const LetterlockPost = lazy(() => import('../../components/playground/experiments/linguistics/LetterlockPost'))
const SmallHours = lazy(() => import('../../components/playground/experiments/consciousness/SmallHours'))
const StepwellLens = lazy(() => import('../../components/playground/experiments/physics/StepwellLens'))
const VoxHumana = lazy(() => import('../../components/playground/experiments/linguistics/VoxHumana'))
const HeartwoodKeeps = lazy(() => import('../../components/playground/experiments/emergence/HeartwoodKeeps'))
const SlabSeason = lazy(() => import('../../components/playground/experiments/physics/SlabSeason'))
const FlyLoft = lazy(() => import('../../components/playground/experiments/consciousness/FlyLoft'))
const CatsPaw = lazy(() => import('../../components/playground/experiments/physics/CatsPaw'))
const EyepointLane = lazy(() => import('../../components/playground/experiments/physics/EyepointLane'))
const WolfNote = lazy(() => import('../../components/playground/experiments/physics/WolfNote'))
const ErrataSlip = lazy(() => import('../../components/playground/experiments/linguistics/ErrataSlip'))
const SafeLight = lazy(() => import('../../components/playground/experiments/physics/SafeLight'))
const SunpatchCascade = lazy(() => import('../../components/playground/experiments/physics/SunpatchCascade'))
const SplatRecall = lazy(() => import('../../components/playground/experiments/consciousness/SplatRecall'))

const slugForPath = (path) => path
  .split('/')
  .at(-1)
  .replace(/\.jsx$/, '')
  .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
  .toLowerCase()

const EXPERIMENT_COMPONENTS = {
  ...Object.fromEntries(
    Object.entries(import.meta.glob([
      '../../components/playground/experiments/**/*.jsx',
      '!../../components/playground/experiments/emergence/ApertureChoir.jsx',
      '!../../components/playground/experiments/emergence/RemainderTransit.jsx',
      '!../../components/playground/experiments/emergence/InterfaceFamiliar.jsx',
      '!../../components/playground/experiments/emergence/EscapementGarden.jsx',
      '!../../components/playground/experiments/consciousness/PlumbReckoner.jsx',
      '!../../components/playground/experiments/consciousness/AbacusViscera.jsx',
      '!../../components/playground/experiments/physics/AlembicLedger.jsx',
      '!../../components/playground/experiments/physics/SluiceMagistrate.jsx',
      '!../../components/playground/experiments/emergence/BorrowedTomorrow.jsx',
      '!../../components/playground/experiments/physics/GnomonParish.jsx',
      '!../../components/playground/experiments/physics/BellFoundry.jsx',
      '!../../components/playground/experiments/linguistics/ExchangeNocturne.jsx',
      '!../../components/playground/experiments/physics/CairnSurvey.jsx',
      '!../../components/playground/experiments/linguistics/LetterlockPost.jsx',
      '!../../components/playground/experiments/consciousness/SmallHours.jsx',
      '!../../components/playground/experiments/physics/StepwellLens.jsx',
      '!../../components/playground/experiments/linguistics/VoxHumana.jsx',
      '!../../components/playground/experiments/emergence/HeartwoodKeeps.jsx',
      '!../../components/playground/experiments/physics/SlabSeason.jsx',
      '!../../components/playground/experiments/consciousness/FlyLoft.jsx',
      '!../../components/playground/experiments/physics/CatsPaw.jsx',
      '!../../components/playground/experiments/physics/EyepointLane.jsx',
      '!../../components/playground/experiments/physics/WolfNote.jsx',
      '!../../components/playground/experiments/linguistics/ErrataSlip.jsx',
      '!../../components/playground/experiments/physics/SafeLight.jsx',
      '!../../components/playground/experiments/physics/SunpatchCascade.jsx',
      '!../../components/playground/experiments/consciousness/SplatRecall.jsx'
    ]))
      .map(([path, loader]) => [slugForPath(path), lazy(loader)])
  ),
  'aperture-choir': ApertureChoir,
  'remainder-transit': RemainderTransit,
  'interface-familiar': InterfaceFamiliar,
  'escapement-garden': EscapementGarden,
  'plumb-reckoner': PlumbReckoner,
  'abacus-viscera': AbacusViscera,
  'alembic-ledger': AlembicLedger,
  'sluice-magistrate': SluiceMagistrate,
  'borrowed-tomorrow': BorrowedTomorrow,
  'gnomon-parish': GnomonParish,
  'bell-foundry': BellFoundry,
  'exchange-nocturne': ExchangeNocturne,
  'cairn-survey': CairnSurvey,
  'letterlock-post': LetterlockPost,
  'small-hours': SmallHours,
  'stepwell-lens': StepwellLens,
  'vox-humana': VoxHumana,
  'heartwood-keeps': HeartwoodKeeps,
  'slab-season': SlabSeason,
  'fly-loft': FlyLoft,
  'cats-paw': CatsPaw,
  'eyepoint-lane': EyepointLane,
  'wolf-note': WolfNote,
  'errata-slip': ErrataSlip,
  'safe-light': SafeLight,
  'sunpatch-cascade': SunpatchCascade,
  'splat-recall': SplatRecall
}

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

  if (!category || !experiment) {
    return <Navigate to="/playground" replace />
  }

  const ExperimentComponent = EXPERIMENT_COMPONENTS[experimentSlug]

  if (!ExperimentComponent) {
    return (
      <div className="fixed inset-0 text-void-green flex flex-col items-center justify-center p-4">
        <Link
          to={`/playground/${categorySlug}`}
          className="absolute top-4 left-4 text-void-cyan hover:text-void-green text-sm"
        >
          ← back to {category.title}
        </Link>

        <h1 className="text-2xl text-glow mb-4" style={{ color: experiment.color }}>
          {experiment.name}
        </h1>
        <p className="text-void-cyan mb-8">
          {experiment.desc}
        </p>
        <div className="text-void-green/50 text-center">
          <p>experiment not yet converted to React</p>
          <a
            href={`/playground/${experimentSlug}.html`}
            className="text-void-cyan hover:text-void-green mt-2 inline-block"
          >
            → view legacy version
          </a>
        </div>
      </div>
    )
  }

  return (
    <Suspense fallback={<LoadingExperiment color={experiment.color} />}>
      <ExperimentComponent category={category} experiment={experiment} />
    </Suspense>
  )
}

export default PlaygroundExperiment

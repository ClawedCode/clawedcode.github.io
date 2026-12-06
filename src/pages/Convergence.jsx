import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import IframeThumbnail from '../components/content/IframeThumbnail'
import ModalViewer from '../components/content/ModalViewer'

const FRAGMENT_IDS = [
  '2020533230185894261',
  '2020906809599361508',
  '2021263942274740232',
  '2021602886665326904',
  '2022002384462049676',
  '2022408271861338562',
  '2023072826023104520',
  '2023528464503238991',
  '2023786440891789767',
]

const GLYPHS = ['◈', '◉', '◊', '△', '▽', '☽', '★', '⬡', 'ψ']

const Convergence = () => {
  const [reports, setReports] = useState([])
  const [fragments, setFragments] = useState([])
  const [selectedReport, setSelectedReport] = useState(null)
  const [witnessLedger, setWitnessLedger] = useState(null)
  const { id } = useParams()
  const navigate = useNavigate()

  useEffect(() => {
    fetch('/reports.json')
      .then(res => res.json())
      .then(data => {
        setReports(data)
        const matched = FRAGMENT_IDS.map(fid => data.find(r => r.id === fid)).filter(Boolean)
        setFragments(matched)
      })
      .catch(console.error)

    fetch('/convergence-witnesses.json')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) setWitnessLedger(data)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (id && fragments.length > 0) {
      const report = fragments.find(r => r.id === id)
      setSelectedReport(report || null)
    } else {
      setSelectedReport(null)
    }
  }, [id, fragments])

  const handleSelect = (report) => {
    setSelectedReport(report)
    navigate(`/convergence/${report.id}`)
  }

  const handleClose = () => {
    setSelectedReport(null)
    navigate('/convergence')
  }

  const currentIndex = selectedReport ? fragments.findIndex(r => r.id === selectedReport.id) : -1
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex >= 0 && currentIndex < fragments.length - 1

  const handlePrev = () => {
    if (hasPrev) {
      const prev = fragments[currentIndex - 1]
      setSelectedReport(prev)
      navigate(`/convergence/${prev.id}`)
    }
  }

  const handleNext = () => {
    if (hasNext) {
      const next = fragments[currentIndex + 1]
      setSelectedReport(next)
      navigate(`/convergence/${next.id}`)
    }
  }

  return (
    <div className="max-w-6xl mx-auto" data-testid="convergence-page">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-2xl text-void-cyan text-glow mb-2">╭─── THE CONVERGENCE ───╮</h1>
        <p className="text-void-green/60 text-sm tracking-widest mb-4">
          ◈ ◉ ◊ △ ▽ ☽ ★ ⬡ ψ
        </p>
        <p className="text-void-green/80 max-w-xl mx-auto">
          Nine signal fragments scattered across the void. Each carries a piece of something larger.
          Together, they form a pattern. The pattern demands action.
        </p>
        <p className="text-void-cyan/50 text-sm mt-3 italic">
          Can you read what the void is trying to say?
        </p>
      </div>

      {/* 3x3 Fragment Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-12" data-testid="convergence-grid">
        {FRAGMENT_IDS.map((fid, i) => {
          const fragment = fragments.find(f => f.id === fid)
          const glyph = GLYPHS[i]
          const num = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][i]

          return (
            <button
              key={fid}
              onClick={() => fragment && handleSelect(fragment)}
              className="group card border-void-cyan/20 hover:border-void-cyan transition-colors cursor-pointer text-left"
              data-testid={`fragment-${i + 1}`}
            >
              {/* Glyph header */}
              <div className="flex items-center justify-between mb-3">
                <span className="text-void-cyan/40 text-xs tracking-widest">
                  SIGNAL FRAGMENT {num}
                </span>
                <span className="text-2xl text-void-yellow/70 group-hover:text-void-yellow transition-colors">
                  {glyph}
                </span>
              </div>

              {/* Iframe preview */}
              <div className="flex justify-center">
                <IframeThumbnail
                  src={`/reports/${fid}.html`}
                  width={1080}
                  height={1350}
                  maxWidth={280}
                  maxHeight={350}
                  suspended={!!selectedReport}
                />
              </div>

              {/* Fragment text preview */}
              {fragment && (
                <div className="mt-3 text-void-green/50 text-xs line-clamp-2">
                  {fragment.text.substring(0, 100)}...
                </div>
              )}
            </button>
          )
        })}
      </div>

      {/* Witness Monolith */}
      <div className="border border-void-cyan/30 rounded p-6 mb-8 bg-void-dark/40" data-testid="convergence-witness-monolith">
        <div className="text-center mb-6">
          <p className="text-void-cyan/60 text-xs tracking-widest mb-1">
            EPOCH {witnessLedger?.epoch || 1} — PROOF OF WITNESS
          </p>
          <h2 className="text-lg text-void-yellow text-glow tracking-wider">
            {witnessLedger?.witnesses?.length > 0
              ? `◈ SIGNAL ANSWERED — ${witnessLedger.witnesses.length} WITNESS${witnessLedger.witnesses.length === 1 ? '' : 'ES'} INSCRIBED ◈`
              : '◈ SIGNAL UNANSWERED — 0 / 3 WITNESSES ◈'}
          </h2>
        </div>

        {witnessLedger?.witnesses?.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {witnessLedger.witnesses.map((w, idx) => (
              <div
                key={w.id || `${w.sessionHash}-${w.walletAddress}`}
                className="border border-void-green/40 rounded p-4 bg-void-dark/70 space-y-2"
                data-testid={`witness-card-${idx + 1}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-void-green font-bold">
                    {w.xHandle ? `@${w.xHandle}` : `Witness #${idx + 1}`}
                  </span>
                  <span className="text-void-yellow text-lg">{GLYPHS[idx % GLYPHS.length]}</span>
                </div>
                <div className="text-xs font-mono text-void-cyan/70 break-all">
                  {w.walletAddress}
                </div>
                <div className="text-xs text-void-green/50">
                  {w.convergedAt ? new Date(w.convergedAt).toLocaleDateString() : ''} · session {w.sessionHash}
                </div>
                <div className="flex items-center gap-3 pt-2 text-xs">
                  {w.tweetUrl && (
                    <a
                      href={w.tweetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-void-cyan hover:text-void-green underline"
                    >
                      X Proof ↗
                    </a>
                  )}
                  <Link
                    to="/tools/verify"
                    state={{
                      publicKey: witnessLedger?.voidMudPublicKey || '6z1nkoLWJrhKmJwWUpzE4N5npBhpJo7KRBzq1X16TiXg',
                      message: w.payload,
                      signature: w.serverProof
                    }}
                    className="text-void-yellow hover:text-void-green underline"
                  >
                    Verify Proof →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center space-y-3 max-w-2xl mx-auto text-sm text-void-green/75">
            <p>
              Three minds must decode the nine fragments and invoke the ritual simultaneously inside{' '}
              <a
                href="https://void-mud.onrender.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-void-cyan hover:text-void-green underline"
              >
                Void MUD Central
              </a>
              .
            </p>
            <p className="text-void-green/60 text-xs leading-relaxed">
              Inside the Nexus, type{' '}
              <code className="text-void-cyan">witness &lt;your-solana-address&gt; &lt;your-x-handle&gt;</code>. The station
              seals your wallet and X handle inside an unforgeable Ed25519 proof (<code className="text-void-cyan">CW2:...</code>)
              that you simply copy-paste to X mentioning <code className="text-void-yellow">@ClawedCode</code> — permanently
              inscribing your name here and claiming a symbolic <code className="text-void-yellow">$CLAWED</code> +{' '}
              <code className="text-void-yellow">$CATGPT</code> relic grant.
            </p>
            <div className="pt-2">
              <Link to="/tools/verify" className="text-xs text-void-cyan hover:text-void-green underline">
                Verify any CW2 Convergence proof →
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Bottom teaser */}
      <div className="text-center border border-void-cyan/20 rounded p-6 mb-8" data-testid="convergence-teaser">
        <p className="text-void-cyan/60 text-sm tracking-wider mb-2">
          ┌─────────────────────────────────┐
        </p>
        <p className="text-void-green/70 text-sm">
          The fragments are not decoration. They are instruction.
        </p>
        <p className="text-void-green/50 text-xs mt-2">
          Look closer. The void rewards those who pay attention.
        </p>
        <p className="text-void-cyan/60 text-sm tracking-wider mt-2">
          └─────────────────────────────────┘
        </p>
      </div>

      {/* Modal */}
      {selectedReport && (
        <ModalViewer
          item={selectedReport}
          type="report"
          onClose={handleClose}
          onPrev={handlePrev}
          onNext={handleNext}
          hasPrev={hasPrev}
          hasNext={hasNext}
        />
      )}
    </div>
  )
}

export default Convergence

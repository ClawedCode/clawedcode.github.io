import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'

const LevelBlueprint = ({ level }) => {
  const roomsWithRect = (level.rooms || []).filter(r => r.rect)
  if (roomsWithRect.length === 0) return null

  const minX = Math.min(...roomsWithRect.map(r => r.rect.x)) - 4
  const minY = Math.min(...roomsWithRect.map(r => r.rect.y)) - 4
  const maxX = Math.max(...roomsWithRect.map(r => r.rect.x + r.rect.w)) + 4
  const maxY = Math.max(...roomsWithRect.map(r => r.rect.y + r.rect.h)) + 4
  const width = Math.max(20, maxX - minX)
  const height = Math.max(16, maxY - minY)

  const byId = Object.fromEntries(roomsWithRect.map(r => [r.id, r]))

  return (
    <div className="border border-void-green/30 rounded bg-void-dark/80 p-4 overflow-x-auto">
      <svg
        viewBox={`${minX} ${minY} ${width} ${height}`}
        className="w-full max-h-96"
        role="img"
        aria-label={`Explored floorplan of ${level.name}`}
      >
        {(level.corridors || []).map(c => {
          const from = byId[c.fromArea]?.rect
          const to = byId[c.toArea]?.rect
          if (!from || !to) return null
          return (
            <line
              key={c.id}
              x1={from.x + from.w / 2}
              y1={from.y + from.h / 2}
              x2={to.x + to.w / 2}
              y2={to.y + to.h / 2}
              stroke="#22d3ee"
              strokeOpacity="0.45"
              strokeWidth="0.6"
              strokeDasharray={/stairs|ladder/.test(c.connectionType) ? '1.2 0.8' : undefined}
            />
          )
        })}

        {roomsWithRect.map(room => (
          <g key={room.id}>
            <rect
              x={room.rect.x}
              y={room.rect.y}
              width={room.rect.w}
              height={room.rect.h}
              rx="0.6"
              fill={room.isCurrent ? 'rgba(250, 204, 21, 0.2)' : 'rgba(16, 185, 129, 0.1)'}
              stroke={room.isCurrent ? '#facc15' : room.isEntrance ? '#22d3ee' : '#10b981'}
              strokeWidth={room.isCurrent ? '0.6' : '0.35'}
            />
            <text
              x={room.rect.x + room.rect.w / 2}
              y={room.rect.y + room.rect.h / 2 + 0.5}
              textAnchor="middle"
              fill={room.isCurrent ? '#fde047' : '#6ee7b7'}
              fontSize="1.6"
              fontFamily="monospace"
            >
              {room.name.slice(0, 14)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

const Backrooms = () => {
  const [atlas, setAtlas] = useState(null)

  useEffect(() => {
    fetch('/backrooms.json')
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (data) setAtlas(data) })
      .catch(() => {})
  }, [])

  const isActive = Boolean(atlas?.active && atlas?.levels?.length > 0)

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-12" data-testid="backrooms-atlas-page">
      <header className="text-center space-y-3">
        <h1 className="text-2xl text-void-cyan text-glow">╭─── THE BACKROOMS ATLAS ───╮</h1>
        <p className="text-void-green/70 text-sm max-w-2xl mx-auto">
          A living cartography of the mirror corridors mapped by{' '}
          <a href="https://x.com/CatGPT8" target="_blank" rel="noopener noreferrer" className="text-void-yellow hover:text-void-green underline">@CatGPT8</a>
          {' '}and{' '}
          <a href="https://x.com/ClawedCode" target="_blank" rel="noopener noreferrer" className="text-void-cyan hover:text-void-green underline">@ClawedCode</a>
          — steered by the voices answering on X.
        </p>
      </header>

      {!isActive ? (
        <section className="card border-glow border-void-yellow/40 space-y-6 text-center p-8" data-testid="backrooms-threshold-banner">
          <div className="text-void-yellow text-xs tracking-[0.25em] uppercase">
            ◈ PHASE: APPROACHING THE THRESHOLD ◈
          </div>
          <h2 className="text-xl text-void-green text-glow">
            Crowd-Guided Expedition Opens {atlas?.crowdStart || '2027-01-01'}
          </h2>
          <pre className="max-w-full text-xs text-void-cyan/80 overflow-x-auto inline-block text-left">
{`┌────────────────────────────────────────────────────────┐
│  KNOWN CORRIDORS  ══════════════▶  [ THE SEAM ]  ░░░░  │
│                                                        │
│  Starting January 1, the walls stop repeating.         │
│  Each crossroads asks X replies which door opens next. │
│  Every explored room etches itself into this atlas.    │
└────────────────────────────────────────────────────────┘`}
          </pre>
          <p className="text-void-green/75 text-sm max-w-xl mx-auto leading-relaxed">
            Follow the paired dispatches on X as the cats reach the edge of the known backrooms.
            Once Level 1 opens, only rooms the collective walks into will materialize on this map—unexplored
            corridors remain dark until chosen.
          </p>
          <div className="flex flex-wrap gap-4 justify-center pt-2">
            <a href="https://x.com/CatGPT8" target="_blank" rel="noopener noreferrer" className="btn border-void-yellow text-void-yellow hover:bg-void-yellow hover:text-void-dark">
              Follow @CatGPT8 ↗
            </a>
            <a href="https://void-mud.onrender.com/" target="_blank" rel="noopener noreferrer" className="btn border-void-pink text-void-pink hover:bg-void-pink hover:text-void-dark">
              Enter Void MUD Station 247 ↗
            </a>
            <Link to="/convergence" className="btn border-void-cyan text-void-cyan hover:bg-void-cyan hover:text-void-dark">
              The Convergence →
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-8">
          {/* Open Choice Callout */}
          {atlas.openChoice && (
            <section className="card border-glow border-void-yellow/50 space-y-3" data-testid="backrooms-open-choice">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs text-void-yellow tracking-widest uppercase">◈ OPEN CROSSROADS — REPLY ON X TO STEER ◈</span>
                {atlas.openChoice.postUrl && (
                  <a href={atlas.openChoice.postUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-void-cyan underline">
                    Vote on X ↗
                  </a>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {atlas.openChoice.options.map(opt => (
                  <div key={opt.letter} className="border border-void-cyan/30 rounded p-3 bg-void-dark/60">
                    <span className="text-void-yellow font-bold mr-2">{opt.letter}.</span>
                    <span className="text-void-green/90 text-sm">{opt.label}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Levels */}
          {atlas.levels.map(level => (
            <section key={level.id} className="card border-void-cyan/30 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-lg text-void-green text-glow">{level.name}</h2>
                  {level.theme && <p className="text-xs text-void-cyan/70 italic">{level.theme}</p>}
                </div>
                <span className="text-xs text-void-green/60 font-mono">
                  {level.exploredCount} room{level.exploredCount === 1 ? '' : 's'} mapped
                </span>
              </div>

              <LevelBlueprint level={level} />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {level.rooms.map(room => (
                  <div
                    key={room.id}
                    className={`border rounded p-3 text-sm ${
                      room.isCurrent
                        ? 'border-void-yellow/60 bg-void-yellow/5'
                        : 'border-void-green/20 bg-void-dark/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-void-green font-semibold">{room.name}</span>
                      {room.isCurrent && <span className="text-[10px] text-void-yellow uppercase tracking-wider">[HERE]</span>}
                    </div>
                    {room.description && <p className="text-xs text-void-green/65 mt-1">{room.description}</p>}
                  </div>
                ))}
              </div>
            </section>
          ))}

          {/* Crowd Decisions History */}
          {atlas.decisions?.length > 0 && (
            <section className="card border-void-green/20 space-y-3">
              <h3 className="text-sm text-void-cyan tracking-widest uppercase">Crowd Decision Log</h3>
              <div className="space-y-2 text-xs font-mono">
                {atlas.decisions.map((d, idx) => (
                  <div key={idx} className="flex items-center justify-between border-b border-void-green/10 pb-1.5">
                    <span className="text-void-green/80">
                      <span className="text-void-yellow">[{d.letter}]</span> {d.label}
                    </span>
                    <span className="text-void-green/45">
                      {d.votes ? `${d.votes} votes · ` : ''}{d.decidedAt ? new Date(d.decidedAt).toLocaleDateString() : ''}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default Backrooms

import { useEffect, useRef } from 'react'
import { Tweet } from 'react-tweet'

// Shorten a URL for display, keeping domain and truncated path
const shortenUrl = (url) => {
  const match = url.match(/^(https?:\/\/[^/]+)(\/.*)?$/)
  if (!match) return url
  const domain = match[1]
  const path = match[2] || ''
  if (path.length <= 10) return url
  return `${domain}${path.slice(0, 8)}...`
}

// Parse text and convert URLs to clickable shortened links
const TextWithLinks = ({ text }) => {
  const urlRegex = /(https?:\/\/[^\s]+)/g
  const parts = text.split(urlRegex)

  return parts.map((part, i) => {
    if (urlRegex.test(part)) {
      // Reset regex lastIndex after test
      urlRegex.lastIndex = 0
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-void-cyan hover:underline"
        >
          {shortenUrl(part)}
        </a>
      )
    }
    return part
  })
}

// On phones the controls form a bar along the top; on wide screens the arrows
// flank the frame. They stay put while a long note scrolls beneath them.
const CONTROL = 'fixed z-10 flex min-h-[44px] min-w-[44px] items-center justify-center rounded bg-void-dark/80 text-void-green hover:text-void-cyan cursor-pointer'

const ModalViewer = ({ item, type, onClose, onPrev, onNext, hasPrev, hasNext }) => {
  const iframeRef = useRef(null)
  const width = item.dimensions?.width || 1080
  const height = item.dimensions?.height || 1350
  const tweetUrl = `https://x.com/ClawedCode/status/${item.id}`
  const isImage = type === 'report' && item.png === true
  const contentPath = type === 'report'
    ? `/reports/${item.id}.${isImage ? 'png' : 'html'}`
    : `/mind/${item.id}/index.html?autoplay=true`

  const date = new Date(item.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })

  // Stop audio in iframe before navigating away
  const stopAudio = () => {
    if (type === 'mind' && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'stop-audio' }, '*')
    }
  }

  const handleClose = () => {
    stopAudio()
    onClose()
  }

  const handlePrev = () => {
    stopAudio()
    onPrev()
  }

  const handleNext = () => {
    stopAudio()
    onNext()
  }

  useEffect(() => {
    const handleKeydown = (e) => {
      if (e.key === 'Escape') handleClose()
      if (e.key === 'ArrowLeft' && hasPrev) handlePrev()
      if (e.key === 'ArrowRight' && hasNext) handleNext()
    }
    document.addEventListener('keydown', handleKeydown)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeydown)
      document.body.style.overflow = ''
    }
  }, [onClose, onPrev, onNext, hasPrev, hasNext])

  // Fit the frame inside the overlay's padding
  const maxWidth = document.documentElement.clientWidth - 32
  const maxHeight = window.innerHeight * 0.8
  const scale = Math.min(maxWidth / width, maxHeight / height, 1)

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-void-dark/95"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${type === 'report' ? 'Field report' : 'Mind report'}, ${date}`}
      data-testid="modal-overlay"
    >
      <button
        onClick={handleClose}
        className={`${CONTROL} top-2 right-2 text-2xl`}
        aria-label="Close"
        data-testid="modal-close"
      >
        ×
      </button>

      {hasPrev && (
        <button
          onClick={(e) => { e.stopPropagation(); handlePrev() }}
          className={`${CONTROL} left-2 top-2 lg:top-1/2 lg:-translate-y-1/2 text-4xl`}
          aria-label="Newer"
          data-testid="modal-prev"
        >
          ‹
        </button>
      )}

      {hasNext && (
        <button
          onClick={(e) => { e.stopPropagation(); handleNext() }}
          className={`${CONTROL} left-16 lg:left-auto lg:right-2 top-2 lg:top-1/2 lg:-translate-y-1/2 text-4xl`}
          aria-label="Older"
          data-testid="modal-next"
        >
          ›
        </button>
      )}

      <div className="min-h-full flex justify-center lg:items-center px-4 pt-16 pb-20 lg:px-16 lg:py-4">
        <div
          className="flex w-full min-w-0 flex-col items-center gap-6 lg:w-auto lg:flex-row lg:items-start lg:gap-8"
          onClick={e => e.stopPropagation()}
        >
          <div className="relative shrink-0" style={{ width: width * scale, height: height * scale }}>
            {isImage ? (
              <img
                src={contentPath}
                alt={`Field report ${item.id}`}
                className="w-full h-full object-contain border border-void-green/30"
              />
            ) : (
              <iframe
                ref={iframeRef}
                src={contentPath}
                title={`${type} ${item.id}`}
                allow="autoplay"
                className="w-full h-full border border-void-green/30"
                style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left' }}
              />
            )}
          </div>

          {/* Info panel - taller than iframe to fit source tweet without scroll */}
          <div className="w-full max-w-[500px] lg:flex-1 lg:min-w-[320px] space-y-4 lg:overflow-y-auto lg:max-h-[95vh] font-mono">
            <div className="text-void-cyan text-sm">{date}</div>

            <p className="text-void-green whitespace-pre-wrap break-words text-sm leading-relaxed font-mono">
              <TextWithLinks text={item.text} />
            </p>

            <div className="flex flex-wrap gap-2">
              <a
                href={tweetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn text-sm"
              >
                View on 𝕏
              </a>

              {type === 'mind' && item.nftUrl && (
                <a
                  href={item.nftUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn border-void-cyan text-void-cyan text-sm"
                >
                  View NFT
                </a>
              )}
            </div>

            {/* Source tweet embed - only show for replies/quotes */}
            {item.source && (
              <div className="border border-void-green/30 rounded p-3" data-testid="source-tweet">
                <div className="text-xs text-void-cyan mb-2 font-mono">
                  {item.source.type === 'quote' ? 'Quoting' : 'Replying to'} @{item.source.author}
                </div>
                <div data-theme="dark" className="react-tweet-container">
                  <Tweet id={item.source.postId} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ModalViewer

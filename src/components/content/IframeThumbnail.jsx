import { useRef, useState, useEffect } from 'react'

const IframeThumbnail = ({ src, width, height, maxWidth, maxHeight, suspended = false, isImage = false }) => {
  const containerRef = useRef(null)
  const [isVisible, setIsVisible] = useState(false)
  const [hasError, setHasError] = useState(false)
  // The box shrinks with its card on phones, and the frame scales with it.
  const [boxWidth, setBoxWidth] = useState(maxWidth)

  const boxHeight = boxWidth * maxHeight / maxWidth
  const scale = Math.min(boxWidth / width, boxHeight / height, 1)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width))
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.1, rootMargin: '50px' }
    )

    if (containerRef.current) {
      observer.observe(containerRef.current)
    }

    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden bg-void-dark border border-void-green/20"
      style={{
        width: '100%',
        maxWidth,
        aspectRatio: `${maxWidth} / ${maxHeight}`,
      }}
      data-testid="iframe-thumbnail"
    >
      {isVisible && !hasError && isImage && (
        <img
          src={src}
          alt="Field report preview"
          className="w-full h-full object-contain"
          onError={() => setHasError(true)}
        />
      )}
      {isVisible && !hasError && !suspended && !isImage && (
        <iframe
          src={src}
          title="Content preview"
          className="absolute pointer-events-none border-0"
          style={{
            left: (boxWidth - width * scale) / 2,
            top: (boxHeight - height * scale) / 2,
            width,
            height,
            transformOrigin: 'top left',
            transform: `scale(${scale})`,
          }}
          onError={() => setHasError(true)}
        />
      )}
      {hasError && (
        <div className="flex items-center justify-center h-full text-void-green/50 text-xs">
          Preview unavailable
        </div>
      )}
    </div>
  )
}

export default IframeThumbnail

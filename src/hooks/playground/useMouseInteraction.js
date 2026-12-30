import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// A press that travels further than this is a drag, not a tap.
const TAP_SLOP = 10

/**
 * The one pointer input for canvas experiments. Mouse, touch and pen all
 * arrive as Pointer Events, so an experiment never listens for touch and
 * mouse separately (a tap would then run both).
 *
 * @param {RefObject} canvasRef - Ref to the canvas element
 * @param {Object} handlers - onPress, onMove, onRelease and onTap. Each gets
 *   { x, y, isDown, event } in CSS pixels from the canvas corner. onMove also
 *   fires on hover, so check isDown for a drag. onTap follows onRelease when
 *   the press did not travel. They may close over current state: the latest
 *   ones are always used.
 * @returns {Object} { positionRef, isDown, isInBounds }
 *   The position is a ref only, so moving the pointer does not re-render the
 *   experiment. Read it in the frame loop, or use onMove.
 */
export const useMouseInteraction = (canvasRef, handlers = {}) => {
  const [isDown, setIsDown] = useState(false)
  const [isInBounds, setIsInBounds] = useState(false)
  const positionRef = useRef({ x: 0, y: 0 })
  const handlersRef = useRef(handlers)

  useLayoutEffect(() => {
    handlersRef.current = handlers
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    // Without this the browser claims a finger drag for scrolling and cancels
    // it, and a long press selects text. Pinch zoom stays available.
    Object.assign(canvas.style, { touchAction: 'pinch-zoom', userSelect: 'none', webkitUserSelect: 'none' })

    let press = null
    let inside = false

    // Setting an unchanged value can still re-render an experiment that is
    // already updating on every frame.
    const setInside = (next) => {
      if (next === inside) return
      inside = next
      setIsInBounds(next)
    }

    const track = (event) => {
      const rect = canvas.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      positionRef.current = { x, y }
      setInside(x >= 0 && y >= 0 && x <= rect.width && y <= rect.height)
    }
    const emit = (name, event) => {
      handlersRef.current[name]?.({ ...positionRef.current, isDown: press !== null, event })
    }

    const handleDown = (event) => {
      if (press) return // a second finger
      track(event)
      press = { id: event.pointerId, ...positionRef.current, travelled: false }
      canvas.setPointerCapture(event.pointerId)
      setIsDown(true)
      emit('onPress', event)
    }

    const handleMove = (event) => {
      if (press && press.id !== event.pointerId) return
      track(event)
      const { x, y } = positionRef.current
      if (press && Math.hypot(x - press.x, y - press.y) > TAP_SLOP) press.travelled = true
      emit('onMove', event)
    }

    const handleEnd = (event) => {
      if (press?.id !== event.pointerId) return
      // A cancelled pointer has no coordinates of its own; keep the last ones.
      const cancelled = event.type === 'pointercancel'
      if (!cancelled) track(event)
      const tapped = !cancelled && !press.travelled
      press = null
      setIsDown(false)
      emit('onRelease', event)
      if (tapped) emit('onTap', event)
    }

    // A lifted finger leaves the cursor where it was, so what it inspected
    // stays inspected until the visitor touches something else.
    const handleLeave = (event) => {
      if (event.pointerType !== 'touch') setInside(false)
    }
    const handleElsewhere = (event) => {
      if (event.target !== canvas) setInside(false)
    }

    canvas.addEventListener('pointerdown', handleDown)
    canvas.addEventListener('pointermove', handleMove)
    canvas.addEventListener('pointerup', handleEnd)
    canvas.addEventListener('pointercancel', handleEnd)
    canvas.addEventListener('pointerleave', handleLeave)
    document.addEventListener('pointerdown', handleElsewhere)

    return () => {
      canvas.removeEventListener('pointerdown', handleDown)
      canvas.removeEventListener('pointermove', handleMove)
      canvas.removeEventListener('pointerup', handleEnd)
      canvas.removeEventListener('pointercancel', handleEnd)
      canvas.removeEventListener('pointerleave', handleLeave)
      document.removeEventListener('pointerdown', handleElsewhere)
    }
  }, [canvasRef])

  return { positionRef, isDown, isInBounds }
}

export default useMouseInteraction

import { useEffect } from 'react'

const SITE = document.title

/**
 * Names the browser tab and history entry after the page. An empty name keeps
 * the site title from index.html; `undefined` leaves the title to a child.
 */
export const useDocumentTitle = (name) => {
  useEffect(() => {
    if (name === undefined) return
    document.title = name ? `${name} · ClawedCode` : SITE
  }, [name])
}

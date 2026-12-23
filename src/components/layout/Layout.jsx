import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Navigation from './Navigation'
import TerminalFooter from '../terminal/TerminalFooter'
import { internalLinks } from '../../data/navigation'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const TITLES = {
  ...Object.fromEntries(internalLinks.map(link => [link.to, link.label])),
  '/': '',
  '/tools/ascii': 'ascii generator',
  '/tools/verify': 'verify',
}

// A page's own title, or its section's: /mind/123 is "mind reports".
// Playground categories name themselves.
const titleFor = (pathname) =>
  TITLES[pathname] ?? (pathname.startsWith('/playground/') ? undefined : TITLES[`/${pathname.split('/')[1]}`])

const Layout = () => {
  const { pathname } = useLocation()
  useDocumentTitle(titleFor(pathname))

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="min-h-screen flex flex-col md:pl-72">
        <Header isHome={pathname === '/'} />
        <main className="flex-1 px-4 pb-20">
          <Outlet />
        </main>
        <TerminalFooter />
      </div>
    </div>
  )
}

export default Layout

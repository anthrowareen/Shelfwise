import { useState, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import {
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Boxes,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  CodeXml,
  PanelLeft,
  ShoppingCart,
  Store as Shop,
  Truck,
  X,
} from 'lucide-react'
import { client, auth, read, date, type Session } from './api'
import { SignIn, Account } from './auth'
import { Store, Modal, Empty, useAction, useStore } from './shared/ui'
import { Inventory } from './inventory'
import { Counts } from './counts'
import { Orders, Suppliers } from './purchasing'
import { Movements, Reports } from './reports'
import { ShelfArt } from './art'
import '@fontsource-variable/inter'
import '@fontsource/noto-sans-khmer/400.css'
import '@fontsource/noto-sans-khmer/600.css'
import './style.css'

const pages = [
  ['Inventory', Boxes],
  ['Book catalog', BookOpen],
  ['Stock counts', ClipboardCheck],
  ['Stock movements', ArrowLeftRight],
  ['Purchase orders', ShoppingCart],
  ['Suppliers', Truck],
  ['Reports', ChartNoAxesCombined],
] as const
const slug = (title: string) => title.toLowerCase().replaceAll(' ', '-')
function App() {
  const [session, setSession] = useState<Session>()
  const [offline, setOffline] = useState(false)
  const id = session?.staff?.id
  const role = session?.staff?.role
  const cache = useMemo(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 15000, retry: false, refetchOnWindowFocus: true } },
      }),
    [id, role],
  )
  useEffect(() => {
    let active = true
    async function refresh() {
      try {
        const next = await auth('session')
        if (active) {
          setSession(next)
          setOffline(false)
        }
      } catch {
        if (active) setOffline(true)
      }
    }
    const expired = () => setSession((prev) => (prev ? { ...prev, staff: null } : prev))
    if (!session) void refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('session-expired', expired)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
      window.removeEventListener('session-expired', expired)
    }
  }, [id, !!session])
  if (!session)
    return (
      <main className="login">
        {offline ? (
          <button className="btn" onClick={() => location.reload()}>
            Connection failed. Retry
          </button>
        ) : (
          'Loading your bookstore…'
        )}
      </main>
    )
  if (!session.staff) return <SignIn update={setSession} temporary={session.temporary} />
  return (
    <QueryClientProvider client={cache}>
      <Store.Provider value={{ actor: session.staff, api: client() }}>
        <Workspace key={id + '-' + role} temporary={session.temporary} update={setSession} />
      </Store.Provider>
    </QueryClientProvider>
  )
}
function Workspace({ temporary, update }: { temporary: boolean; update: (s: Session) => void }) {
  const { api, actor } = useStore()
  const { act, busy } = useAction()
  const [hash, navigate] = useState(location.hash)
  useEffect(() => {
    const go = () => {
      navigate(location.hash)
      window.scrollTo(0, 0)
      setMobile(false)
    }
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])
  const cashier = actor.role === 'cashier'
  const page = cashier
    ? 1
    : Math.max(
        0,
        pages.findIndex(([name]) => '#' + slug(name) === hash),
      )
  const [narrow, toggle] = useState(false),
    [mobile, setMobile] = useState(false)
  const [modal, show] = useState('')
  const inbox = useQuery({
    queryKey: ['inbox'],
    queryFn: () => read(api.GET('/notifications')),
    refetchInterval: 60000,
  })
  const unread = inbox.data?.items.some((x) => !x.readAt)
  const labels = ['Workspace', null, null, null, 'Purchasing', null, 'Insights']
  return (
    <div className={'shell ' + (narrow ? 'collapsed ' : '') + (mobile ? 'mobile-open' : '')}>
      {mobile && (
        <button aria-label="Dismiss menu" className="backdrop" onClick={() => setMobile(false)} />
      )}
      <aside>
        <div className="brand">
          <svg viewBox="0 0 40 40" width="36" fill="none" aria-hidden>
            <path fill="#d5f2cc" d="M2 8q9 0 16 6v22q-7-6-16-6z" />
            <path fill="#87d9a7" d="M38 8q-9 0-16 6v22q7-6 16-6z" />
            <path fill="#a8e6ac" d="M9 2q7 1 11 6 4-5 11-6v5q-6 0-11 5Q15 7 9 7z" />
          </svg>
          <span>Shelfwise</span>
          <button
            aria-label="Close menu"
            className="icon mobile-only"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {pages.map(([title, Icon], i) =>
            cashier && i !== 1 ? null : (
              <div key={title}>
                {labels[i] && <div className="group">{labels[i]}</div>}
                <a
                  href={'#' + slug(title)}
                  onClick={() => setMobile(false)}
                  title={title}
                  aria-current={i === page ? 'page' : undefined}
                >
                  <Icon />
                  <span>{title}</span>
                </a>
              </div>
            ),
          )}
        </nav>
        <div className="bottom">
          <ShelfArt />
          <a title="API documentation" href="/docs" target="_blank" rel="noreferrer">
            <CodeXml />
            <span>API docs</span>
            <ArrowUpRight className="ml-auto" />
          </a>
          <button title="Session details" onClick={() => show('account')}>
            <span className="dot" />
            <span>{temporary ? 'Local demo' : 'PostgreSQL'}</span>
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="icon"
            aria-label="Toggle sidebar"
            onClick={() =>
              matchMedia('(max-width: 850px)').matches ? setMobile(!mobile) : toggle(!narrow)
            }
          >
            <PanelLeft />
          </button>
          <i />
          <div className="crumb">
            <Shop />
            Bookstore
            <ChevronRight size={14} />
          </div>
          <strong>{pages[page][0]}</strong>
          <button
            className="icon bell"
            aria-label="Notifications"
            onClick={() => show('notifications')}
          >
            <Bell />
            {unread && <span />}
          </button>
          <i />
          <button className="profile" onClick={() => show('account')} aria-label="Staff account">
            <b className="avatar">{actor.name[0]}</b>
            <span>
              {actor.name}
              <small>{actor.role}</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </header>
        <section className="content">
          {page < 2 ? (
            <Inventory key={page} catalog={page === 1} />
          ) : page === 2 ? (
            <Counts />
          ) : page === 3 ? (
            <Movements />
          ) : page === 4 ? (
            <Orders />
          ) : page === 5 ? (
            <Suppliers />
          ) : (
            <Reports />
          )}
        </section>
      </main>
      {modal === 'account' && (
        <Modal title="Staff account" close={() => show('')}>
          <Account actor={actor} update={update} close={() => show('')} />
        </Modal>
      )}
      {modal === 'notifications' && (
        <Modal title="Notifications" close={() => show('')}>
          <div className="stack">
            {unread && (
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  act(
                    () => read(api.POST('/notifications/read-all', { body: {} })),
                    'Notifications marked as read',
                  )
                }
              >
                Mark all as read
              </button>
            )}
            {!inbox.data?.items.length && (
              <Empty loading={inbox.isPending} error={inbox.error}>
                No notifications yet.
              </Empty>
            )}
            {inbox.data?.items.map((n) => (
              <div className="notice" key={n.notificationId}>
                {!n.readAt && <span className="dot" />}
                {n.category.replace(/[._]/g, ' ')}{' '}
                {n.arguments.bookId ? ' · BK-' + String(n.arguments.bookId).padStart(4, '0') : ''}
                <small>{date(n.createdAt)}</small>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <Toaster richColors position="bottom-right" />
  </>,
)

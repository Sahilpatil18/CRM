import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useParams
} from 'react-router-dom'
import {
  ClockIcon,
  CloseIcon,
  DashboardIcon,
  KanbanIcon,
  MenuIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
  UsersIcon
} from './components/Icons'
import Dashboard from './features/dashboard/Dashboard'
import LeadsList from './features/export-csv/LeadsList'
import LeadBoard from './features/lead-board/LeadBoard'
import LeadDetail from './features/lead-detail/LeadDetail'
import {
  filterLeadsForUser,
  getActiveUser,
  getAllLeads,
  getAvailableUsers,
  setActiveUser
} from './services/leadStorage'

// Check whether the requested lead exists and is visible to the active user
function LeadDetailPage({ activeUser }) {
  const { leadId } = useParams()
  const [leads, setLeads] = useState(() => getAllLeads())

  useEffect(() => {
    const sync = () => setLeads(getAllLeads())
    window.addEventListener('crm-leads-updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('crm-leads-updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const visibleLeads = filterLeadsForUser(leads, activeUser)
  const selectedLead = visibleLeads.find((lead) => lead.id === Number(leadId))

  if (!selectedLead) {
    return (
      <div className="page-placeholder">
        <h2>Lead not found</h2>
        <p>This lead either does not exist or you do not have permission to view it.</p>
        <div className="placeholder-actions">
          <Link to="/leads" className="btn-secondary">
            Back to Leads
          </Link>
          <Link to="/lead-board" className="btn-primary">
            Go to Lead Board
          </Link>
        </div>
      </div>
    )
  }

  return <LeadDetail key={selectedLead.id} lead={selectedLead} />
}

// Sidebar navigation matching Reference CRM layout
function Sidebar({ activeUser, mobileOpen, onCloseMobile }) {
  const navigation = [
    { name: 'Dashboard', path: '/dashboard', icon: DashboardIcon },
    { name: 'Leads', path: '/leads', icon: UsersIcon },
    { name: 'Board', path: '/lead-board', icon: KanbanIcon },
    { name: 'Follow-ups', path: '/follow-ups', icon: ClockIcon },
    { name: 'Settings', path: '/settings', icon: SettingsIcon }
  ]

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
      />

      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-logo">
          <div className="sidebar-brand">
            <div className="logo-icon">LC</div>
            <div>
              <h2>LeadFlow</h2>
              <span>Sales Pipeline</span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <nav className="sidebar-menu" aria-label="Main navigation">
          <p className="menu-heading">MAIN MENU</p>

          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.name}
                to={item.path}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? 'active' : ''}`
                }
              >
                <span className="sidebar-icon">
                  <Icon size={17} />
                </span>
                <span>{item.name}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-role-card">
            <p className="sidebar-role-label">Active View</p>
            <div className="sidebar-role-row">
              <span className="sidebar-role-name">{activeUser?.name}</span>
              <span className={`role-pill ${activeUser?.role || 'admin'}`}>
                {activeUser?.role === 'admin' ? 'Admin' : 'Sales'}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}

function ComingSoon({ title }) {
  return (
    <div className="page-placeholder">
      <h2>{title}</h2>
      <p>This page belongs to another Version 1 feature and will be added next.</p>
      <div className="placeholder-actions">
        <Link to="/dashboard" className="btn-primary">
          Go to Dashboard
        </Link>
        <Link to="/lead-board" className="btn-secondary">
          Open Lead Board
        </Link>
      </div>
    </div>
  )
}

function App() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem('crm-theme') || 'light'
  )
  const [mobileOpen, setMobileOpen] = useState(false)
  const [activeUser, setActiveUserState] = useState(() => getActiveUser())
  const availableUsers = getAvailableUsers()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('crm-theme', theme)
  }, [theme])

  const handleSwitchUser = (userId) => {
    const nextUser = setActiveUser(userId)
    setActiveUserState(nextUser)
  }

  return (
    <BrowserRouter>
      <div className="app-container">
        <Sidebar
          activeUser={activeUser}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className="main-layout">
          <header className="app-header">
            <div className="header-left">
              <button
                type="button"
                className="mobile-menu-btn"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <MenuIcon size={20} />
              </button>
              <span className="header-subtitle">Internal Sales CRM</span>
            </div>

            <div className="header-right">
              <div className="role-switcher">
                <label htmlFor="crm-role-select">Viewing as:</label>
                <select
                  id="crm-role-select"
                  value={activeUser?.id || 'admin'}
                  onChange={(e) => handleSwitchUser(e.target.value)}
                >
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role === 'admin' ? 'Admin' : 'Sales'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Light / Dark Theme Toggle preserved */}
              <div className="theme-switch">
                <button
                  type="button"
                  onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                  title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                  aria-label={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                >
                  {theme === 'light' ? <MoonIcon size={16} /> : <SunIcon size={16} />}
                </button>
              </div>

              {/* Profile Badge */}
              <div className="user-profile">
                <div className="user-avatar">
                  {activeUser?.name?.charAt(0)?.toUpperCase() || 'A'}
                </div>
                <div className="user-details">
                  <strong>{activeUser?.name || 'Admin'}</strong>
                  <span>{activeUser?.role === 'admin' ? 'Admin' : 'Sales'}</span>
                </div>
              </div>
            </div>
          </header>

          <main className="main-content">
            <Routes>
              {/* Dashboard opens directly as the landing page */}
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/leads" element={<LeadsList />} />
              <Route
                path="/leads/:leadId"
                element={<LeadDetailPage activeUser={activeUser} />}
              />
              <Route path="/lead-board" element={<LeadBoard />} />
              <Route path="/follow-ups" element={<ComingSoon title="Follow-ups" />} />
              <Route path="/settings" element={<ComingSoon title="Settings" />} />
              <Route path="*" element={<ComingSoon title="Page not found" />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  )
}

export default App

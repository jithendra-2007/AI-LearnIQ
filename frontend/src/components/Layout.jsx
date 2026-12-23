import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BrainCircuit,
  LayoutDashboard,
  BookOpenCheck,
  ClipboardCheck,
  Sparkles,
  CalendarClock,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../utils/formatters';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, section: 'Workspace' },
  { to: '/topics', label: 'Topics & Materials', icon: BookOpenCheck, section: 'Workspace' },
  { to: '/quizzes', label: 'Interactive Quizzes', icon: ClipboardCheck, section: 'Workspace' },
  { to: '/retention', label: 'Retention & AI', icon: Sparkles, section: 'Intelligence' },
  { to: '/planner', label: 'Smart Study Planner', icon: CalendarClock, section: 'Intelligence' },
  { to: '/analytics', label: 'Learning Analytics', icon: BarChart3, section: 'Intelligence' },
  { to: '/settings', label: 'Settings & Model', icon: Settings, section: 'Account' },
];

const PAGE_TITLES = {
  '/': { title: 'Learning Dashboard', subtitle: 'Your measured progress & retention overview' },
  '/topics': { title: 'Topics & Materials', subtitle: 'Organize subjects, topics, and study notes' },
  '/quizzes': { title: 'Interactive Quizzes', subtitle: 'Test mastery and record real quiz performance' },
  '/retention': { title: 'Knowledge Retention & AI', subtitle: 'ML predictions, baseline comparison & weak topics' },
  '/planner': { title: 'Smart Study Planner', subtitle: 'Schedule revisions prioritized by retention risk' },
  '/analytics': { title: 'Learning Analytics', subtitle: 'Measured quiz trends vs estimated retention curves' },
  '/settings': { title: 'Settings & Model Info', subtitle: 'Manage your profile, goals & ML transparency' },
};

export function Layout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const meta = PAGE_TITLES[location.pathname] || PAGE_TITLES['/'];

  const sections = ['Workspace', 'Intelligence', 'Account'];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <BrainCircuit size={22} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="brand-name">AI LearnIQ</div>
            <div className="brand-tag">Retention Engine</div>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {sections.map((section) => (
            <div key={section}>
              <div className="nav-section-label">{section}</div>
              {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{getInitials(user?.full_name)}</div>
            <div className="user-meta">
              <div className="user-name">{user?.full_name || 'Student'}</div>
              <div className="user-email">{user?.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="btn btn-secondary"
            style={{ width: '100%' }}
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={18} />
            </button>
            <div>
              <div className="topbar-title">{meta.title}</div>
              <div className="topbar-subtitle">{meta.subtitle}</div>
            </div>
          </div>
          <div className="row wrap">
            <span className="badge badge-measured" title="Scores & sessions are directly measured">
              Solid = Measured
            </span>
            <span
              className="badge badge-estimated-ml"
              title="Retention forecasts are model estimates"
            >
              Dashed = Estimated
            </span>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { NavLink, Outlet } from "react-router-dom";

export default function Layout() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <NavLink to="/" className="brand">
          <span className="brand-mark">S</span>
          SplitFair
        </NavLink>
        <nav className="site-nav" aria-label="Main">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/dashboard">Dashboard</NavLink>
          <span className="nav-soon" title="Coming in the next days of the build">
            Groups
          </span>
          <span className="nav-soon" title="Coming in the next days of the build">
            Activity
          </span>
          <span className="nav-soon" title="Coming in the next days of the build">
            Friends
          </span>
        </nav>
        <NavLink to="/dashboard" className="button button-small">
          Open dashboard
        </NavLink>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>SplitFair - split group expenses fairly, in any currency.</p>
        <p className="footer-note">
          React + Django portfolio project. Demo groups: Murree Trip, Flat 5B,
          Office Lunch.
        </p>
      </footer>
    </div>
  );
}

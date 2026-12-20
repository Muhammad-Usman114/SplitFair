import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { AUTH_CHANGED_EVENT, getStoredUsername, logoutUser } from "../api";

export default function Layout() {
  const navigate = useNavigate();
  const [username, setUsername] = useState<string | null>(() =>
    getStoredUsername(),
  );

  useEffect(() => {
    const refresh = () => setUsername(getStoredUsername());
    window.addEventListener(AUTH_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  function handleLogout() {
    logoutUser();
    navigate("/");
  }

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
          <NavLink to="/groups">Groups</NavLink>
          <NavLink to="/balances">Balances</NavLink>
          <NavLink to="/activity">Activity</NavLink>
          <NavLink to="/friends">Friends</NavLink>
          {!username && <NavLink to="/login">Login / Register</NavLink>}
        </nav>
        {username ? (
          <div className="header-auth">
            <span className="header-user" title="Signed in">
              {username}
            </span>
            <button
              type="button"
              className="button button-small button-ghost"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        ) : (
          <NavLink to="/dashboard" className="button button-small">
            Open dashboard
          </NavLink>
        )}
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

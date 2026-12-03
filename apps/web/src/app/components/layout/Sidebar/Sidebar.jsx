import { useCallback, useState } from "react";
import "./Sidebar.css";

import { NavLink } from "react-router-dom";
import { MessagesSquare } from "lucide-react";
import {
  AwardIcon,
  HomeIcon,
  SettingsIcon,
  UserIcon,
  UsersIcon,
  LogoIcon,
} from "../../ui/Icon/Icon";
import { useTheme } from "../../../providers/ThemeContext";
import ProfileModal from "../../../../features/profile/components/ProfileModal";
import SettingsModal from "../../../../features/settings/components/SettingsModal";

const ITEMS = [
  { path: "/", icon: <HomeIcon />, label: "Início" },
  { path: "/conversas", icon: <MessagesSquare />, label: "Conversas" },
  { path: "/comunidades", icon: <UsersIcon />, label: "Comunidades" },
  { path: "/conquistas", icon: <AwardIcon />, label: "Conquistas" },
];

export default function Sidebar({ iconSize, shadowSize }) {
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  const closeProfile = useCallback(() => setIsProfileOpen(false), []);
  const closeSettings = useCallback(() => setIsSettingsOpen(false), []);
  const openProfileFromSettings = useCallback(() => {
    setIsSettingsOpen(false);
    setIsProfileOpen(true);
  }, []);

  const style = {};
  if (iconSize) style["--icon-size"] = iconSize;
  if (shadowSize) style["--shadow-size"] = shadowSize;

  return (
    <>
      <aside
        id="sidebar"
        className={`sidebar ${expanded || mobileOpen ? "expanded" : "collapsed"} ${mobileOpen ? "is-mobile-open" : ""}`}
        style={style}
      >
        <header className="sidebar-header">
          <span className="sidebar-logo" aria-hidden="true">
            <LogoIcon size={56} />
          </span>
          <h1 className="sidebar-title">Guru&apos;s Educa</h1>
        </header>

        <nav className="sidebar-main">
          <ul
            onMouseEnter={() => setExpanded(true)}
            onMouseLeave={() => setExpanded(false)}
          >
            {ITEMS.map((item) => (
              <li key={item.path}>
                <NavLink to={item.path} className="sidebar-item" onClick={() => setMobileOpen(false)}>
                  <span className="sidebar-icon">{item.icon}</span>
                  <span className="sidebar-label">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <footer
          className="sidebar-footer"
          onMouseEnter={() => setExpanded(true)}
          onMouseLeave={() => setExpanded(false)}
        >
          <button
            className="sidebar-item"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isProfileOpen}
            onClick={() => setIsProfileOpen(true)}
          >
            <span className="sidebar-icon">
              <UserIcon />
            </span>
            <span className="sidebar-label">Minha conta</span>
          </button>
          <button
            className="sidebar-item"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isSettingsOpen}
            onClick={() => setIsSettingsOpen(true)}
          >
            <span className="sidebar-icon">
              <SettingsIcon />
            </span>
            <span className="sidebar-label">Ajustes</span>
          </button>
          <button
            className="sidebar-item"
            type="button"
            aria-pressed={theme === "dark"}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <span className="sidebar-icon" aria-hidden="true">
              {theme === "dark" ? "☀" : "☾"}
            </span>
            <span className="sidebar-label">
              {theme === "dark"
                ? "Tema claro (btn provisorio)"
                : "Tema escuro (btn provisorio)"}
            </span>
          </button>
        </footer>
      </aside>

      <button
        type="button"
        className="sidebar-mobile-toggle"
        aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={mobileOpen}
        aria-controls="sidebar"
        onClick={() => setMobileOpen((open) => !open)}
      >
        <span aria-hidden="true">{mobileOpen ? "×" : "☰"}</span>
      </button>
      {mobileOpen && <button className="sidebar-overlay" type="button" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} />}

      {isProfileOpen && <ProfileModal onClose={closeProfile} />}
      {isSettingsOpen && (
        <SettingsModal
          onClose={closeSettings}
          onOpenProfile={openProfileFromSettings}
        />
      )}
    </>
  );
}

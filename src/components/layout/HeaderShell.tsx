import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import SiteBrand from '@/components/layout/SiteBrand';
import Modal from '@/shared/ui/Modal';
import './HeaderShell.css';

export type HeaderNavItem = {
  key: string;
  label: string;
  badge?: string;
  to: string;
  end?: boolean;
  external?: boolean;
};

type HeaderShellProps = {
  actions: ReactNode;
  ariaLabel: string;
  navItems?: HeaderNavItem[];
  contestHome?: { to: string; title?: string; status?: ReactNode };
};

export default function HeaderShell({
  actions,
  ariaLabel,
  navItems = [],
  contestHome,
}: HeaderShellProps) {
  const location = useLocation();
  const headerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = header.ownerDocument.documentElement;
    const property = '--zoj-site-header-height';
    const previous = root.style.getPropertyValue(property);
    const measure = () => {
      root.style.setProperty(
        property,
        `${Math.ceil(header.getBoundingClientRect().height)}px`,
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(header);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      if (previous) root.style.setProperty(property, previous);
      else root.style.removeProperty(property);
    };
  }, []);
  const [menu, setMenu] = useState<{
    locationKey: string;
    closing: boolean;
  } | null>(null);
  const inContest = Boolean(contestHome);
  const menuOpen = !inContest && menu?.locationKey === location.key;
  const closing = menuOpen && menu?.closing;
  const menuId = useId();

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(min-width: 901px)');
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMenu(null);
    };
    media.addEventListener('change', closeOnDesktop);
    return () => media.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!closing) return;
    // Ensure dismissal also completes if an animation is interrupted.
    const timeout = window.setTimeout(() => setMenu(null), 260);
    return () => window.clearTimeout(timeout);
  }, [closing]);

  function closeMenu() {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setMenu(null);
    } else {
      setMenu((current) => current && { ...current, closing: true });
    }
  }

  function links() {
    return navItems.map((item) => (
      <li key={item.key}>
        {item.external ? (
          <a
            href={item.to}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMenu(null)}
          >
            <span>{item.label}</span>
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M7 17 17 7M7 7h10v10" />
            </svg>
            <span className="sr-only">(새 탭)</span>
          </a>
        ) : (
          <NavLink
            onClick={() => setMenu(null)}
            className={({ isActive }) => (isActive ? 'is-active' : undefined)}
            end={item.end}
            to={item.to}
          >
            <span>{item.label}</span>
            {item.badge && <span className="site-nav-badge">{item.badge}</span>}
          </NavLink>
        )}
      </li>
    ));
  }

  return (
    <header
      ref={headerRef}
      className={
        contestHome ? 'site-header site-header--contest' : 'site-header'
      }
    >
      <div className="site-header-inner">
        <button
          type="button"
          className="site-menu-toggle"
          inert={inContest}
          aria-label="메뉴 열기"
          aria-expanded={menuOpen && !closing}
          aria-controls={menuOpen ? menuId : undefined}
          aria-haspopup="dialog"
          onClick={() => setMenu({ locationKey: location.key, closing: false })}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <Link
          aria-label="Zerone Online Judge 홈"
          className="site-header-brand"
          to="/"
        >
          <SiteBrand />
        </Link>
        <div className="site-header-navigation">
          <nav
            aria-label={ariaLabel}
            className="site-desktop-nav"
            inert={inContest}
          >
            <ul>{links()}</ul>
          </nav>
          {contestHome && (
            <nav aria-label="대회 헤더" className="site-contest-context">
              <Link className="site-contest-home" to={contestHome.to}>
                대회 홈
              </Link>
              <div className="site-contest-meta">
                {contestHome.title && (
                  <span className="site-contest-name" title={contestHome.title}>
                    {contestHome.title}
                  </span>
                )}
                {contestHome.status}
              </div>
            </nav>
          )}
        </div>
        <div className="site-header-actions">{actions}</div>
      </div>
      {menuOpen && (
        <Modal aria-label="메뉴" onClose={closeMenu} drawer>
          <section
            className="zoj-modal-shell site-menu-drawer"
            data-state={closing ? 'closing' : 'open'}
            onAnimationEnd={(event) => {
              if (
                event.target === event.currentTarget &&
                event.animationName === 'site-menu-slide-out'
              )
                setMenu(null);
            }}
          >
            <header className="site-menu-drawer__header">
              <button
                type="button"
                className="site-menu-drawer__close"
                aria-label="메뉴 닫기"
                onClick={closeMenu}
                disabled={closing}
              >
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
              <Link
                to="/"
                aria-label="Zerone Online Judge 홈"
                className="site-header-brand"
                onClick={() => setMenu(null)}
              >
                <SiteBrand />
              </Link>
            </header>
            <nav id={menuId} aria-label={ariaLabel} className="site-mobile-nav">
              <ul>{links()}</ul>
            </nav>
          </section>
        </Modal>
      )}
    </header>
  );
}

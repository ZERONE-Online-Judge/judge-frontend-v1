import {
  createElement,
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
};

type HeaderShellProps = {
  actions: ReactNode;
  ariaLabel: string;
  navItems?: HeaderNavItem[];
  contestHome?: { to: string; title?: string; status?: ReactNode };
  currentContestId?: string;
};

export default function HeaderShell({
  actions,
  ariaLabel,
  navItems = [],
  contestHome,
  currentContestId,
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
    const moduleId = 'zoj-service-links-module';
    if (
      document.getElementById(moduleId) ||
      window.customElements.get('zoj-service-links')
    )
      return;
    const script = document.createElement('script');
    script.id = moduleId;
    script.type = 'module';
    script.src = '/assets/zoj-shared/v5/zoj-service-links.js?v=73f730ea64bb';
    document.head.append(script);
  }, []);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(min-width: 1040px)');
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
        <NavLink
          onClick={() => setMenu(null)}
          className={({ isActive }) =>
            isActive ? 'zoj-header__item is-active' : 'zoj-header__item'
          }
          end={item.end}
          to={item.to}
        >
          <span>{item.label}</span>
          {item.badge && <span className="site-nav-badge">{item.badge}</span>}
        </NavLink>
      </li>
    ));
  }

  return (
    <header
      ref={headerRef}
      className={
        inContest
          ? 'site-header site-header--contest zoj-header'
          : 'site-header zoj-header'
      }
    >
      <div className="site-header-inner zoj-header__inner">
        <button
          type="button"
          className="site-menu-toggle zoj-header__toggle"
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
        <SiteBrand />
        <div
          className={
            contestHome?.title ? 'site-contest-slot' : 'site-header-navigation'
          }
        >
          <nav
            aria-label={ariaLabel}
            className="site-desktop-nav zoj-header__nav"
            inert={inContest}
          >
            <ul>{links()}</ul>
          </nav>
          {contestHome?.title && (
            <nav aria-label="대회 헤더" className="site-contest-context">
              <Link
                className="site-contest-name"
                to={contestHome.to}
                title={contestHome.title}
              >
                {contestHome.title}
              </Link>
              {contestHome.status}
            </nav>
          )}
        </div>
        {createElement('zoj-site-nav', {
          product: 'contest',
          key: location.pathname,
        })}
        <div className="site-header-actions zoj-header__actions">
          {createElement('zoj-service-links', { product: 'contest' })}
          {actions}
        </div>
      </div>
      {menuOpen && (
        <Modal aria-label="메뉴" onClose={closeMenu} drawer>
          <section
            className="zoj-modal-shell site-menu-drawer zoj-header"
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
              <SiteBrand onNavigate={() => setMenu(null)} />
            </header>
            <nav id={menuId} aria-label={ariaLabel} className="site-mobile-nav">
              <ul>{links()}</ul>
            </nav>
          </section>
        </Modal>
      )}
      {createElement('zoj-contest-reminder', {
        hidden: true,
        product: 'contest',
        'current-contest-id': currentContestId,
      })}
    </header>
  );
}

import backgroundLogoUrl from '@/assets/logos/background-logo.png';
import { PORTAL_ORIGIN } from '@/shared/lib/portalLinks';
import { Link } from 'react-router-dom';

export default function SiteBrand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="zoj-header__brand">
      <a
        className="zoj-header__home"
        href={`${PORTAL_ORIGIN}/`}
        aria-label="ZOJ 메인"
        onClick={onNavigate}
      >
        <img
          alt=""
          aria-hidden="true"
          className="zoj-header__mark"
          src={backgroundLogoUrl}
          width="32"
          height="32"
        />
        <span className="zoj-header__name">ZOJ</span>
      </a>
      <Link
        className="zoj-header__product"
        to="/"
        aria-label="ZOJ Contest 홈"
        onClick={onNavigate}
      >
        Contest
      </Link>
      <span className="zoj-header__description">
        프로그래밍 대회 운영 플랫폼
      </span>
    </div>
  );
}

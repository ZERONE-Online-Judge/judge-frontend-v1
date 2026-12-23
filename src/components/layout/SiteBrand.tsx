import backgroundLogoUrl from '@/assets/logos/background-logo.png';

export default function SiteBrand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="zoj-header__brand">
      <a
        className="zoj-header__home"
        href="https://zoj.kr/"
        aria-label="ZOJ 홈"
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
        <span className="zoj-header__wordmark">
          <span className="zoj-header__name">ZOJ</span>{' '}
          <span className="zoj-header__product">Contest</span>
        </span>
      </a>
      <span className="zoj-header__description">프로그래밍 대회</span>
    </div>
  );
}

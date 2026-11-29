import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { legacyPortalUrl, PORTAL_ORIGIN } from '@/shared/lib/portalLinks';

export default function PortalRedirectPage() {
  const { pathname, search, hash } = useLocation();
  const target = legacyPortalUrl(pathname, search, hash) ?? PORTAL_ORIGIN;

  useEffect(() => {
    window.location.replace(target);
  }, [target]);

  return (
    <section className="mx-auto w-full max-w-4xl px-6 py-14">
      <a className="experience-text-link" href={target}>
        ZOJ 메인으로 이동
      </a>
    </section>
  );
}

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { legacyAdminUrl } from '@/shared/lib/adminLinks';

export default function AdminRedirectPage() {
  const { pathname, search, hash } = useLocation();
  const target = legacyAdminUrl(pathname, search, hash);

  useEffect(() => {
    window.location.replace(target);
  }, [target]);

  return (
    <section className="mx-auto w-full max-w-4xl px-6 py-14">
      <a className="experience-text-link" href={target}>
        ZOJ 관리자로 이동
      </a>
    </section>
  );
}

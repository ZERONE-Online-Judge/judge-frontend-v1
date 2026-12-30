import InterfaceIcon from '@/components/common/InterfaceIcon';

export default function CertificationBadge() {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-indigo-50 px-2 py-1 text-xs font-bold text-indigo-700"
      title="ZOJ 운영진이 인증한 대회입니다."
    >
      <InterfaceIcon name="check" size={14} />
      ZOJ 인증 대회
    </span>
  );
}

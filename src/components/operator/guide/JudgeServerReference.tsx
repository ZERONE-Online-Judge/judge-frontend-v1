import { createElement } from 'react';

export default function JudgeServerReference() {
  return (
    <section className="og-server-reference" aria-label="현재 공용 채점 환경과 측정 자료">
      {createElement('zoj-judge-reference', { product: 'contest' })}
    </section>
  );
}

import messages from './pageMessages.json';

const labels: Record<string, string[]> = messages;
const koreanDate =
  /^(\d{4})년 (\d{1,2})월 (\d{1,2})일 [일월화수목금토](?: (\d{2}:\d{2}))?$/;
const duration =
  /^(?:(\d+)일 ?)?(?:(\d+)시간 ?)?(?:(\d+)분 ?)?(?:(\d+)초)?( 남음)?$/;

export function translateContest(label: string, language: string) {
  const i = ['en', 'ja', 'zh-CN'].indexOf(language);
  if (i < 0) return;
  if (Object.hasOwn(labels, label)) return labels[label][i];
  const runs = /^([\d,]+)회$/.exec(label);
  if (runs) return runs[1] + [' times', ' 回', ' 次'][i];
  const operation =
    /^(.+) · (단순 나머지 누적|배열 이진 탐색|분기·비트 연산|연속 메모리 접근|의존 곱셈·나머지|의존 무작위 메모리 접근)$/.exec(
      label,
    );
  if (operation) return operation[1] + ' · ' + labels[operation[2]][i];
  const date = koreanDate.exec(label);
  if (date) {
    // The calendar day and clock are already in KST. Format without shifting zones.
    const [, y, m, d, clock] = date;
    const day = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    const formatted = day.toLocaleDateString(language, {
      timeZone: 'UTC',
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    return formatted + (clock ? ' ' + clock : '');
  }
  const time = duration.exec(label);
  if (time && /^\d/.test(label)) {
    const units = [
      ['d', 'h', 'm', 's'],
      ['日', '時間', '分', '秒'],
      ['天', '小时', '分钟', '秒'],
    ][i];
    const value = time
      .slice(1, 5)
      .map((n, index) => (n ? n + units[index] : ''))
      .filter(Boolean)
      .join(i === 0 ? ' ' : '');
    if (!time[5]) return value;
    return [value + ' left', '残り' + value, '剩余' + value][i];
  }
  const timer = /^남은 시간 (.+)$/.exec(label);
  if (timer)
    return [timer[1] + ' left', '残り ' + timer[1], '剩余 ' + timer[1]][i];
  for (const suffix of ['운영 화면', '개요 화면']) {
    if (label.endsWith(' ' + suffix))
      return label.slice(0, -suffix.length) + labels[suffix][i];
  }
  const staff = /^등록된 운영자 · ([\d,]+)명$/.exec(label);
  if (staff) return labels['등록된 운영자'][i] + ' · ' + staff[1];
  const division = /^(\d+)개 유형(.*)$/.exec(label);
  if (division) {
    const [, count, names] = division;
    return (
      count +
      [count === '1' ? ' division' : ' divisions', '区分', '个组别'][i] +
      names
    );
  }
}

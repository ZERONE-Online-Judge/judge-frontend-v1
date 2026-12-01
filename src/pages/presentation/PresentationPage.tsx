import { useEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { usePresentationSession } from '@/domains/presentationAccess/session';
import {
  parsePresentationLoginTarget,
  presentationLoginPath,
} from '@/domains/presentationAccess/loginLink';
import { OperatorScoreboardPresentationContent } from '@/pages/operator/OperatorScoreboardPresentationPage';

export default function PresentationPage() {
  const { contestId } = useParams();
  const { search } = useLocation();
  const session = usePresentationSession((state) => state.session);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, []);
  useEffect(() => {
    if (session && Date.parse(session.expires_at) <= now)
      usePresentationSession.getState().setSession(null);
  }, [session, now]);
  if (
    !session ||
    !contestId ||
    session.contest_id !== contestId ||
    Date.parse(session.expires_at) <= now
  ) {
    const query = new URLSearchParams(search);
    if (contestId) query.set('contestId', contestId);
    return (
      <Navigate
        replace
        to={presentationLoginPath(
          parsePresentationLoginTarget(query.toString()),
        )}
      />
    );
  }
  return (
    <OperatorScoreboardPresentationContent
      contestId={contestId}
      token={session.access_token}
      now={now}
      displayOnly
    />
  );
}

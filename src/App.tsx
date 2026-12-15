import { BrowserRouter } from 'react-router-dom';
import { useLayoutEffect } from 'react';
import AppProviders from '@/app/providers/AppProviders';
import SessionExpiryRedirector from '@/app/providers/SessionExpiryRedirector';
import Layout from '@/components/layout/Layout';
import AppRoutes from '@/routes/AppRoutes';
import ChangeNoticeDialog from '@/components/operator/ChangeNoticeDialog';
import FrontendUpdateNotice from '@/app/providers/FrontendUpdateNotice';

export default function App() {
  useLayoutEffect(() => {
    // Stop startup recovery once React has committed the first frame.
    document.dispatchEvent(new Event('zoj:app-ready'));
  }, []);

  return (
    <BrowserRouter>
      <AppProviders>
        <SessionExpiryRedirector />
        <FrontendUpdateNotice />
        <ChangeNoticeDialog />
        <Layout>
          <AppRoutes />
        </Layout>
      </AppProviders>
    </BrowserRouter>
  );
}

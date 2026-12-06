import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { FrontendUpdateNotice as SharedFrontendUpdateNotice } from '@zoj/frontend-update-ui';
import { startFrontendVersionMonitor } from '@/shared/lib/frontendVersionMonitor';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';

export default function FrontendUpdateNotice() {
  const { pathname, key } = useLocation();
  const client = useQueryClient();
  const mutations = useIsMutating();
  return (
    <SharedFrontendUpdateNotice
      currentVersion={import.meta.env.VITE_FRONTEND_VERSION}
      enabled={import.meta.env.PROD}
      pathname={pathname}
      locationKey={key}
      mutations={mutations}
      isMutating={() => client.isMutating()}
      ModalDialog={ModalDialog}
      ModalButton={ModalButton}
      startMonitor={startFrontendVersionMonitor}
    />
  );
}

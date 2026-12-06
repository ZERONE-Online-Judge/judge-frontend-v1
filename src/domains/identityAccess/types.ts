import type { Contest } from '@/domains/contestAdministration/types';
import type { ContestRole } from '@/domains/identityAccess/contestRoles';
import type { GeneralParticipantContest } from '@/domains/teamParticipation/types';

export type StaffAccount = {
  email: string;
  display_name: string;
  is_service_master: boolean;
  service_permissions?: string[];
  contest_scopes: Record<string, string[]>;
  contest_roles?: Record<string, ContestRole[]>;
  protected_master_contests?: string[];
};

export type StaffSession = {
  accessToken: string;
  refreshToken?: string;
  staff: StaffAccount;
  defaultRedirect: string;
};

export type StaffSessionApi = {
  access_token: string;
  refresh_token?: string;
  staff: StaffAccount;
  default_redirect: string;
};

export type GeneralOperatorContest = {
  contest: Contest;
  scopes: string[];
};

type GeneralAccount = {
  account_id?: string | null;
  email: string;
  display_name: string;
  handle?: string | null;
};

export type GeneralSession = {
  accessToken: string;
  refreshToken?: string;
  account: GeneralAccount;
  participantContests: GeneralParticipantContest[];
  operatorContests: GeneralOperatorContest[];
  operatorSession?: StaffSession | null;
};

export type GeneralSessionApi = {
  access_token?: string;
  refresh_token?: string;
  account: GeneralAccount;
  participant_contests: GeneralParticipantContest[];
  operator_contests: GeneralOperatorContest[];
  operator_session?: StaffSessionApi | null;
};

export type OtpRequestResponse = {
  sent: boolean;
  delivery: string;
  cooldown_seconds: number;
  demo_otp?: string;
};

export type GeneralLoginMethod = {
  method: 'otp' | 'password';
};

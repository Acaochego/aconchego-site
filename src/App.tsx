import { useMemo } from 'react';
import type { RegistrationApi } from './adapters/api';
import { makeApi } from './config';
import { InviteGate } from './features/invite/InviteGate';
import { inviteCodeFrom, publicCodeFrom } from './features/invite/inviteCode';
import { PublicLinkGate } from './features/invite/PublicLinkGate';
import { RegistrationForm } from './features/form/RegistrationForm';
import { PrivacyPage } from './features/privacy/PrivacyPage';
import { PRIVACY_PATH } from './site';
import type { Prepare } from './features/photos/usePhotoUploads';
import { Page } from './ui/components';

/**
 * /cadastro?c={code}: confere o link de convite e mostra o formulário (D72). /cadastro?p={code}:
 * o link público, que serve para todos. /privacidade: a política (W07).
 */
export function App({
  api, search = window.location.search, path = window.location.pathname, prepare,
}: { api?: RegistrationApi; search?: string; path?: string; /** Preparação das fotos (os testes trocam). */ prepare?: Prepare }) {
  const resolved = useMemo(() => api ?? makeApi().api, [api]);
  if (path.replace(/\/$/, '') === PRIVACY_PATH) {
    return <Page><PrivacyPage /></Page>;
  }
  const publicCode = inviteCodeFrom(search) ? null : publicCodeFrom(search);
  if (publicCode) {
    return (
      <Page>
        <PublicLinkGate api={resolved} code={publicCode}>
          {(inviteCode, restart) => <RegistrationForm inviteCode={inviteCode} api={resolved} prepare={prepare} publicLink={{ code: publicCode, restart }} />}
        </PublicLinkGate>
      </Page>
    );
  }
  return (
    <Page>
      <InviteGate api={resolved} search={search}>
        {(code) => <RegistrationForm inviteCode={code} api={resolved} prepare={prepare} />}
      </InviteGate>
    </Page>
  );
}

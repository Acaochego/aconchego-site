import { useMemo } from 'react';
import type { RegistrationApi } from './adapters/api';
import { makeApi } from './config';
import { InviteGate } from './features/invite/InviteGate';
import { RegistrationForm } from './features/form/RegistrationForm';
import { PrivacyPage } from './features/privacy/PrivacyPage';
import { PRIVACY_PATH } from './site';
import type { Prepare } from './features/photos/usePhotoUploads';
import { Page } from './ui/components';

/** /cadastro?c={code}: confere o link e mostra o formulário (D72). /privacidade: a política (W07). */
export function App({
  api, search = window.location.search, path = window.location.pathname, prepare,
}: { api?: RegistrationApi; search?: string; path?: string; /** Preparação das fotos (os testes trocam). */ prepare?: Prepare }) {
  const resolved = useMemo(() => api ?? makeApi().api, [api]);
  if (path.replace(/\/$/, '') === PRIVACY_PATH) {
    return <Page><PrivacyPage /></Page>;
  }
  return (
    <Page>
      <InviteGate api={resolved} search={search}>
        {(code) => <RegistrationForm inviteCode={code} api={resolved} prepare={prepare} />}
      </InviteGate>
    </Page>
  );
}

import { useMemo } from 'react';
import type { RegistrationApi } from './adapters/api';
import { makeApi } from './config';
import { InviteGate } from './features/invite/InviteGate';
import { RegistrationForm } from './features/form/RegistrationForm';
import { PrivacyPage } from './features/privacy/PrivacyPage';
import { PRIVACY_PATH } from './site';
import { Page } from './ui/components';

/** /cadastro?c={code}: confere o link e mostra o formulário (D72). /privacidade: a política (W07). */
export function App({ api, search = window.location.search, path = window.location.pathname }: { api?: RegistrationApi; search?: string; path?: string }) {
  const resolved = useMemo(() => api ?? makeApi().api, [api]);
  if (path.replace(/\/$/, '') === PRIVACY_PATH) {
    return <Page><PrivacyPage /></Page>;
  }
  return (
    <Page>
      <InviteGate api={resolved} search={search}>
        {(code) => <RegistrationForm inviteCode={code} api={resolved} />}
      </InviteGate>
    </Page>
  );
}

import { useMemo } from 'react';
import type { RegistrationApi } from './adapters/api';
import { makeApi } from './config';
import { InviteGate } from './features/invite/InviteGate';
import { RegistrationForm } from './features/form/RegistrationForm';
import { Page } from './ui/components';

/** /cadastro?c={code}: confere o link e mostra o formulário (D72). */
export function App({ api, search = window.location.search }: { api?: RegistrationApi; search?: string }) {
  const resolved = useMemo(() => api ?? makeApi().api, [api]);
  return (
    <Page>
      <InviteGate api={resolved} search={search}>
        {(code) => <RegistrationForm inviteCode={code} api={resolved} />}
      </InviteGate>
    </Page>
  );
}

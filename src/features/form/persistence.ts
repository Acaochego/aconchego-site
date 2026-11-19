import { useEffect, useState } from 'react';
import type { RegistrationDraft } from '../../domain/types';
import { emptyDraft } from './draft';

// O rascunho fica no sessionStorage DESTA aba (por link): recarregar a página ou o
// navegador descarregar a aba ao trocar de app não perde o que o tutor digitou.
// Some ao fechar a aba e no envio (WEB05). Não guarda fotos. Se o armazenamento
// não estiver disponível (aba anônima, bloqueado), o formulário segue sem ele.
const key = (inviteCode: string) => `aconchego:rascunho:${inviteCode}`;

export function loadDraft(inviteCode: string): RegistrationDraft | null {
  try {
    const raw = sessionStorage.getItem(key(inviteCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RegistrationDraft;
    return parsed && parsed.tutor && Array.isArray(parsed.dogs) ? { ...emptyDraft(), ...parsed } : null;
  } catch {
    return null;
  }
}

export function saveDraft(inviteCode: string, draft: RegistrationDraft): void {
  try {
    sessionStorage.setItem(key(inviteCode), JSON.stringify(draft));
  } catch {
    // sem armazenamento: segue só em memória
  }
}

export function clearDraft(inviteCode: string): void {
  try {
    sessionStorage.removeItem(key(inviteCode));
  } catch {
    // nada a limpar
  }
}

export function isDirty(draft: RegistrationDraft): boolean {
  return JSON.stringify(draft) !== JSON.stringify(emptyDraft());
}

/** Pede confirmação ao sair da página (fechar, recarregar, outro endereço) com dado preenchido. */
export function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = ''; // navegadores antigos
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [active]);
}

/**
 * A etapa no histórico do navegador: o "voltar" do celular volta uma etapa em vez de
 * sair do site, e recarregar volta para a mesma etapa. Avançar empilha; o "Voltar" da
 * tela usa o histórico, então os dois caminhos ficam iguais.
 */
export function useStepHistory<Step extends number>(initial: Step) {
  const restored = (() => {
    try {
      const state = window.history.state as { step?: number } | null;
      return typeof state?.step === 'number' ? (state.step as Step) : initial;
    } catch {
      return initial;
    }
  })();
  const [step, setStep] = useState<Step>(restored);

  useEffect(() => {
    if (typeof window.history.state?.step !== 'number') {
      window.history.replaceState({ ...window.history.state, step: restored }, '', window.location.href);
    }
    const onPop = (event: PopStateEvent) => {
      const state = event.state as { step?: number } | null;
      setStep((typeof state?.step === 'number' ? state.step : initial) as Step);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [initial, restored]);

  const forward = (next: Step) => {
    window.history.pushState({ ...window.history.state, step: next }, '', window.location.href);
    setStep(next);
  };
  const back = () => window.history.back();

  return { step, forward, back };
}

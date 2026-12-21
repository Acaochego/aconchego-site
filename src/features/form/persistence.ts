import { useEffect, useState } from 'react';
import type { RegistrationDraft } from '../../domain/types';
import { emptyDog, emptyDraft } from './draft';

// O rascunho fica no sessionStorage DESTA aba (por link, de convite ou público): recarregar a página ou o
// navegador descarregar a aba ao trocar de app não perde o que o tutor digitou.
// Some ao fechar a aba e no envio. Das fotos, guarda só a chave das que já subiram
// (nunca o arquivo). Se o armazenamento
// não estiver disponível (aba anônima, bloqueado), o formulário segue sem ele.
const key = (linkCode: string) => `aconchego:rascunho:${linkCode}`;

export function loadDraft(linkCode: string): RegistrationDraft | null {
  try {
    const raw = sessionStorage.getItem(key(linkCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RegistrationDraft;
    if (!parsed || !parsed.tutor || !Array.isArray(parsed.dogs)) return null;
    // Rascunho de antes das fotos: cada cão ganha a lista vazia.
    return { ...emptyDraft(), ...parsed, dogs: parsed.dogs.map((dog) => ({ ...emptyDog(), ...dog, photos: Array.isArray(dog.photos) ? dog.photos : [] })) };
  } catch {
    return null;
  }
}

export function saveDraft(linkCode: string, draft: RegistrationDraft): void {
  try {
    const dogs = draft.dogs.map((dog) => ({ ...dog, photos: dog.photos.filter((photo) => photo.storageKey) }));
    sessionStorage.setItem(key(linkCode), JSON.stringify({ ...draft, dogs }));
  } catch {
    // sem armazenamento: segue só em memória
  }
}

/** As fotos já enviadas eram de um convite que venceu: as chaves não servem no convite novo. */
export function withoutPhotoKeys(draft: RegistrationDraft): RegistrationDraft {
  return { ...draft, dogs: draft.dogs.map((dog) => ({ ...dog, photos: dog.photos.map((photo) => ({ ...photo, storageKey: null, mimeType: null })) })) };
}

export function clearDraft(linkCode: string): void {
  try {
    sessionStorage.removeItem(key(linkCode));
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

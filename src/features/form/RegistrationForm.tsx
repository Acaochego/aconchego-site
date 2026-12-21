import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RegistrationApi } from '../../adapters/api';
import { MAX_DOGS, type DogDraft, type RegistrationDraft } from '../../domain/types';
import { LinkStatusScreen, type ClosedState } from '../invite/LinkStatusScreen';
import { clearInvite, saveInvite, saveSent } from '../invite/publicSession';
import { GENERIC, submitFailureOf, type SubmitFailure } from '../submit/outcome';
import { ReviewStep } from '../submit/ReviewStep';
import { SuccessScreen } from '../submit/SuccessScreen';
import { messageFor } from '../../validation/messages';
import { Steps } from '../../ui/components';
import { DogEditor, validateDog } from './DogEditor';
import { DogsStep } from './DogsStep';
import { emptyDog, emptyDraft } from './draft';
import { clearDraft, isDirty, loadDraft, saveDraft, useLeaveWarning, useStepHistory, withoutPhotoKeys } from './persistence';
import { sentPhotos, toPayload } from './serialize';
import { usePhotoUploads, type Prepare } from '../photos/usePhotoUploads';
import { TutorStep, type FieldErrors } from './TutorStep';

type Editing = { index: number; dog: DogDraft; isNew: boolean; errors: FieldErrors };

type Submission =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'failed'; title: string; detail: string; whatsApp?: boolean }
  | { kind: 'done'; tutorName: string; dogNames: string[] }
  | { kind: 'closed'; state: ClosedState };

/** Começo do cadastro (link público): pedindo o convite, ou a internet falhou. */
type Starting = 'idle' | 'starting' | 'failed';

/**
 * O formulário em três etapas (Tutor · Cães · Enviar). O rascunho fica num estado só, e
 * também na aba (sessionStorage): nada se perde ao voltar, avançar, recarregar ou receber
 * erro do servidor. O "voltar" do navegador volta uma etapa (ou fecha o editor do cão), e
 * sair da página com dado preenchido pede confirmação. A 3ª etapa revisa, pede o aceite e envia.
 *
 * No link público (`publicLink`), o convite nasce ao sair da 1ª etapa e vale 24 h. Se vencer
 * no meio, começa outro: o texto fica, e só as fotos precisam subir de novo.
 */
export function RegistrationForm({ inviteCode: initialInvite, api, prepare, publicLink }: {
  /** null só no link público, antes de começar. */
  inviteCode: string | null;
  api: RegistrationApi;
  prepare?: Prepare;
  publicLink?: { code: string; restart: () => void };
}) {
  const [invite, setInvite] = useState(initialInvite);
  const inviteCode = invite ?? '';
  /** O rascunho é do link que a pessoa abriu: no público, continua o mesmo se o convite mudar. */
  const draftKey = publicLink?.code ?? inviteCode;
  const { step: historyStep, forward, back } = useStepHistory<0 | 1 | 2>(0);
  const step = invite ? historyStep : 0; // sem convite, as outras etapas não funcionam
  const [starting, setStarting] = useState<Starting>('idle');
  const [draft, setDraft] = useState<RegistrationDraft>(() => {
    const saved = loadDraft(draftKey);
    if (!saved) return emptyDraft();
    return invite ? saved : withoutPhotoKeys(saved);
  });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [dogsError, setDogsError] = useState<string | null>(null);
  const [invalidDogs, setInvalidDogs] = useState<Set<string>>(new Set());
  const [submission, setSubmission] = useState<Submission>({ kind: 'idle' });
  const [consentError, setConsentError] = useState<string | null>(null);
  /** Erros do servidor nos campos do tutor; somem quando o tutor edita. */
  const [tutorServerErrors, setTutorServerErrors] = useState<FieldErrors>({});
  const sendingRef = useRef(false);
  const finished = submission.kind === 'done' || submission.kind === 'closed';

  const publicCode = publicLink?.code;
  const close = useCallback((state: ClosedState) => {
    // Pausado e limite passam: o rascunho fica para quando o link voltar.
    if (state !== 'paused' && state !== 'limit') {
      clearDraft(draftKey);
      if (publicCode) clearInvite(publicCode);
    }
    setSubmission({ kind: 'closed', state });
  }, [draftKey, publicCode]);

  const startingRef = useRef<Promise<boolean> | null>(null);
  /** Pede um convite do link público. Duas chamadas ao mesmo tempo viram uma. false = o link fechou. */
  const start = useCallback((code: string): Promise<boolean> => {
    startingRef.current ??= api.startPublic(code).then((result) => {
      if (result.state !== 'open') {
        close(result.state);
        return false;
      }
      saveInvite(code, result.inviteCode);
      setInvite(result.inviteCode);
      return true;
    }).finally(() => { startingRef.current = null; });
    return startingRef.current;
  }, [api, close]);

  const renewRef = useRef<() => Promise<boolean>>(async () => false);
  const onInviteClosed = useCallback((state: 'invalid' | 'used' | 'expired') => {
    if (state === 'expired' && publicCode) void renewRef.current().catch(() => undefined);
    else close(state);
  }, [close, publicCode]);
  const uploads = usePhotoUploads({ inviteCode, api, prepare, onInviteClosed });

  /** O convite do link público venceu (24 h): começa outro. As fotos eram dele, então voltam a pedir envio. */
  renewRef.current = async () => {
    uploads.expireAll();
    setDraft(withoutPhotoKeys);
    return publicCode ? start(publicCode) : false;
  };

  /** Sai da 1ª etapa. No link público, é aqui que o cadastro começa no servidor. */
  const leaveTutor = async () => {
    if (invite || !publicCode) return forward(1);
    if (starting === 'starting') return;
    setStarting('starting');
    try {
      if (await start(publicCode)) forward(1);
      setStarting('idle');
    } catch {
      setStarting('failed');
    }
  };

  /** O rascunho com a chave do R2 de cada foto que já subiu. */
  const resolved = useMemo<RegistrationDraft>(
    () => ({ ...draft, dogs: draft.dogs.map((dog) => ({ ...dog, photos: dog.photos.map(uploads.resolve) })) }),
    [draft, uploads.resolve],
  );

  useEffect(() => {
    if (!finished) saveDraft(draftKey, resolved);
  }, [draftKey, resolved, finished]);
  useLeaveWarning(!finished && (isDirty(draft) || editing !== null || submission.kind === 'sending'));

  /** Envia uma vez: um toque a mais enquanto envia não chama de novo, e nunca há reenvio automático. */
  const send = async () => {
    if (sendingRef.current) return;
    if (!draft.consentAccepted) {
      setConsentError(messageFor('consent_required', 'consent_accepted'));
      document.getElementById('consent_accepted')?.focus();
      return;
    }
    // Só envia com todas as fotos no R2: nunca uma solicitação sem a foto que o tutor anexou.
    const pending = draft.dogs.flatMap((dog, dogIndex) => dog.photos.map((photo) => ({ dogIndex, status: uploads.statusOf(photo) })));
    if (pending.some((p) => p.status.kind === 'preparing' || p.status.kind === 'uploading')) {
      return setSubmission({ kind: 'failed', title: 'Espere as fotos terminarem de enviar.', detail: 'Assim que todas estiverem enviadas, toque em Enviar cadastro de novo.' });
    }
    const failedPhoto = pending.find((p) => p.status.kind === 'failed');
    if (failedPhoto) {
      const dog = draft.dogs[failedPhoto.dogIndex]!;
      setSubmission({ kind: 'idle' });
      setInvalidDogs(new Set([dog.localId]));
      forward(1);
      return openEditor({ index: failedPhoto.dogIndex, dog, isNew: false, errors: {} });
    }
    sendingRef.current = true;
    setSubmission({ kind: 'sending' });
    try {
      await api.submit(toPayload(resolved, inviteCode));
      const dogNames = draft.dogs.map((dog) => dog.name.trim());
      clearDraft(draftKey);
      if (publicCode) {
        clearInvite(publicCode);
        saveSent(dogNames);
      }
      setSubmission({ kind: 'done', tutorName: draft.tutor.name, dogNames });
    } catch (error) {
      await showFailure(submitFailureOf(error));
    } finally {
      sendingRef.current = false;
    }
  };

  /** Leva o tutor ao lugar do erro, com o formulário preservado (o link continua aberto). */
  const showFailure = async (failure: SubmitFailure) => {
    switch (failure.kind) {
      case 'link': {
        if (failure.state !== 'expired' || !publicCode) return close(failure.state);
        const hadPhotos = draft.dogs.some((dog) => dog.photos.length > 0);
        try {
          if (!(await renewRef.current())) return;
        } catch {
          return setSubmission({ ...GENERIC, kind: 'failed' });
        }
        return setSubmission({
          kind: 'failed',
          title: 'O cadastro ficou aberto por mais de 24 horas.',
          detail: hadPhotos
            ? 'O que você digitou continua aqui, mas as fotos precisam ser enviadas de novo. Toque em Enviar cadastro para ver quais.'
            : 'O que você digitou continua aqui. Toque em Enviar cadastro de novo.',
        });
      }
      case 'notice':
        return setSubmission({ ...failure, kind: 'failed' });
      case 'consent':
        setSubmission({ kind: 'idle' });
        return setConsentError(failure.message);
      case 'tutor':
        setSubmission({ kind: 'idle' });
        setTutorServerErrors({ [failure.field]: failure.message });
        return forward(0);
      case 'dogs':
        setSubmission({ kind: 'idle' });
        setDogsError(failure.message);
        return forward(1);
      case 'dog': {
        const dog = draft.dogs[failure.dogIndex];
        if (!dog) return setSubmission({ kind: 'failed', title: 'Não conseguimos enviar agora.', detail: failure.message });
        setSubmission({ kind: 'idle' });
        setInvalidDogs(new Set([dog.localId]));
        forward(1);
        return openEditor({ index: failure.dogIndex, dog, isNew: false, errors: { [failure.field]: failure.message } });
      }
      case 'photo': {
        // O j de dogs[i].files[j] é a ordem do envio (sentPhotos): a foto volta a falhar e o
        // editor do cão abre nela. "Tentar de novo" sobe outra vez, com chave nova.
        const dog = resolved.dogs[failure.dogIndex];
        const photo = dog ? sentPhotos(dog)[failure.fileIndex] : undefined;
        if (!dog || !photo) return setSubmission({ kind: 'failed', title: 'Problema numa foto.', detail: failure.message });
        uploads.markFailed(photo, failure.message);
        setSubmission({ kind: 'idle' });
        setInvalidDogs(new Set([dog.localId]));
        forward(1);
        return openEditor({ index: failure.dogIndex, dog: draft.dogs[failure.dogIndex]!, isNew: false, errors: {} });
      }
    }
  };

  // O editor do cão também é uma entrada no histórico: o "voltar" do celular fecha o
  // editor (sem salvar, como "Voltar sem salvar") e não sai da etapa.
  useEffect(() => {
    if (window.history.state?.editor) {
      // recarregou com o editor aberto: o cão não salvo não existe mais
      window.history.replaceState({ ...window.history.state, editor: false }, '', window.location.href);
    }
    const onPop = (event: PopStateEvent) => {
      if (!(event.state as { editor?: boolean } | null)?.editor) setEditing(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const openEditor = (next: Editing) => {
    window.history.pushState({ ...window.history.state, editor: true }, '', window.location.href);
    setEditing(next);
  };
  /** Fecha o editor pelo histórico (o mesmo caminho do "voltar" do navegador). */
  const closeEditor = () => {
    if (window.history.state?.editor) window.history.back();
    else setEditing(null);
  };

  const setDogs = (dogs: DogDraft[]) => setDraft((d) => ({ ...d, dogs }));

  const add = () => {
    if (draft.dogs.length >= MAX_DOGS) return;
    setDogsError(null);
    openEditor({ index: draft.dogs.length, dog: emptyDog(), isNew: true, errors: {} });
  };

  const save = (dog: DogDraft) => {
    if (!editing) return;
    const dogs = editing.isNew ? [...draft.dogs, dog] : draft.dogs.map((d, i) => (i === editing.index ? dog : d));
    setDogs(dogs);
    setInvalidDogs((set) => new Set([...set].filter((id) => id !== dog.localId)));
    closeEditor();
  };

  const remove = () => {
    if (!editing) return;
    // Remove pelo id local: os outros cães (e a ordem deles) ficam como estão.
    setDogs(draft.dogs.filter((d) => d.localId !== editing.dog.localId));
    closeEditor();
  };

  const next = () => {
    if (draft.dogs.length === 0) return setDogsError('Cadastre pelo menos um cão.');
    const invalid = draft.dogs.map((dog, index) => ({ dog, index, errors: validateDog(dog) })).filter((d) => Object.keys(d.errors).length > 0);
    setInvalidDogs(new Set(invalid.map((d) => d.dog.localId)));
    if (invalid[0]) {
      // Abre o 1º cão com erro, já com os campos marcados.
      return openEditor({ index: invalid[0].index, dog: invalid[0].dog, isNew: false, errors: invalid[0].errors });
    }
    setDogsError(null);
    forward(2);
  };

  const previousVet = (index: number) => {
    const before = draft.dogs.slice(0, index).reverse().find((d) => d.veterinarianName.trim());
    return before ? { name: before.veterinarianName, phone: before.veterinarianPhone } : null;
  };

  if (submission.kind === 'done') return <SuccessScreen tutorName={submission.tutorName} dogNames={submission.dogNames} onRestart={publicLink?.restart} />;
  if (submission.kind === 'closed') return <LinkStatusScreen state={submission.state} publicLink={publicLink !== undefined} onRestart={publicLink?.restart} />;

  return (
    <>
      <Steps current={step} />
      {step === 0 && (
        <TutorStep
          tutor={draft.tutor}
          serverErrors={tutorServerErrors}
          onChange={(tutor) => {
            setDraft((d) => ({ ...d, tutor }));
            setTutorServerErrors({});
          }}
          starting={starting}
          onNext={() => void leaveTutor()}
        />
      )}
      {step === 1 && editing && (
        <DogEditor
          key={editing.dog.localId}
          dog={editing.dog}
          index={editing.index}
          total={editing.isNew ? draft.dogs.length + 1 : draft.dogs.length}
          previousVet={previousVet(editing.index)}
          initialErrors={editing.errors}
          uploads={uploads}
          onSave={save}
          onRemove={editing.isNew ? null : remove}
          onCancel={closeEditor}
        />
      )}
      {step === 1 && !editing && (
        <DogsStep
          dogs={draft.dogs}
          invalid={invalidDogs}
          photoOf={(dog) => {
            const photo = dog.photos.find((p) => p.fileType === 'DOG_PHOTO');
            return photo && uploads.statusOf(photo).kind !== 'failed' ? uploads.previewOf(photo) : null;
          }}
          error={dogsError}
          onAdd={add}
          onEdit={(index) => openEditor({ index, dog: draft.dogs[index]!, isNew: false, errors: invalidDogs.has(draft.dogs[index]!.localId) ? validateDog(draft.dogs[index]!) : {} })}
          onNext={next}
          onBack={back}
        />
      )}
      {step === 2 && (
        <ReviewStep
          draft={resolved}
          consentError={consentError}
          failure={submission.kind === 'failed' ? submission : null}
          sending={submission.kind === 'sending'}
          onConsentChange={(consentAccepted) => {
            setDraft((d) => ({ ...d, consentAccepted }));
            if (consentAccepted) setConsentError(null);
          }}
          onEditTutor={() => forward(0)}
          onEditDogs={() => forward(1)}
          onSubmit={send}
        />
      )}
    </>
  );
}

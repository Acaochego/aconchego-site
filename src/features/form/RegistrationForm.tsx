import { useState } from 'react';
import type { RegistrationApi } from '../../adapters/api';
import { MAX_DOGS, type DogDraft, type RegistrationDraft } from '../../domain/types';
import { Steps } from '../../ui/components';
import { DogEditor, validateDog } from './DogEditor';
import { DogsStep } from './DogsStep';
import { emptyDog, emptyDraft } from './draft';
import { TutorStep, type FieldErrors } from './TutorStep';

type Editing = { index: number; dog: DogDraft; isNew: boolean; errors: FieldErrors };

/**
 * O formulário em três etapas (Tutor · Cães · Enviar). O rascunho fica num estado só,
 * então nada se perde ao voltar, avançar ou receber erro do servidor.
 * WEB04/WEB05 preenchem revisar e enviar.
 */
export function RegistrationForm({ inviteCode, api }: { inviteCode: string; api: RegistrationApi }) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [draft, setDraft] = useState<RegistrationDraft>(emptyDraft);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [dogsError, setDogsError] = useState<string | null>(null);
  const [invalidDogs, setInvalidDogs] = useState<Set<string>>(new Set());
  void api; void inviteCode;

  const setDogs = (dogs: DogDraft[]) => setDraft((d) => ({ ...d, dogs }));

  const add = () => {
    if (draft.dogs.length >= MAX_DOGS) return;
    setDogsError(null);
    setEditing({ index: draft.dogs.length, dog: emptyDog(), isNew: true, errors: {} });
  };

  const save = (dog: DogDraft) => {
    if (!editing) return;
    const dogs = editing.isNew ? [...draft.dogs, dog] : draft.dogs.map((d, i) => (i === editing.index ? dog : d));
    setDogs(dogs);
    setInvalidDogs((set) => new Set([...set].filter((id) => id !== dog.localId)));
    setEditing(null);
  };

  const remove = () => {
    if (!editing) return;
    // Remove pelo id local: os outros cães (e a ordem deles) ficam como estão.
    setDogs(draft.dogs.filter((d) => d.localId !== editing.dog.localId));
    setEditing(null);
  };

  const next = () => {
    if (draft.dogs.length === 0) return setDogsError('Cadastre pelo menos um cão.');
    const invalid = draft.dogs.map((dog, index) => ({ dog, index, errors: validateDog(dog) })).filter((d) => Object.keys(d.errors).length > 0);
    setInvalidDogs(new Set(invalid.map((d) => d.dog.localId)));
    if (invalid[0]) {
      // Abre o 1º cão com erro, já com os campos marcados.
      return setEditing({ index: invalid[0].index, dog: invalid[0].dog, isNew: false, errors: invalid[0].errors });
    }
    setDogsError(null);
    setStep(2);
  };

  const previousVet = (index: number) => {
    const before = draft.dogs.slice(0, index).reverse().find((d) => d.veterinarianName.trim());
    return before ? { name: before.veterinarianName, phone: before.veterinarianPhone } : null;
  };

  return (
    <>
      <Steps current={step} />
      {step === 0 && (
        <TutorStep tutor={draft.tutor} onChange={(tutor) => setDraft((d) => ({ ...d, tutor }))} onNext={() => setStep(1)} />
      )}
      {step === 1 && editing && (
        <DogEditor
          key={editing.dog.localId}
          dog={editing.dog}
          index={editing.index}
          total={editing.isNew ? draft.dogs.length + 1 : draft.dogs.length}
          previousVet={previousVet(editing.index)}
          initialErrors={editing.errors}
          onSave={save}
          onRemove={editing.isNew ? null : remove}
          onCancel={() => setEditing(null)}
        />
      )}
      {step === 1 && !editing && (
        <DogsStep
          dogs={draft.dogs}
          invalid={invalidDogs}
          error={dogsError}
          onAdd={add}
          onEdit={(index) => setEditing({ index, dog: draft.dogs[index]!, isNew: false, errors: invalidDogs.has(draft.dogs[index]!.localId) ? validateDog(draft.dogs[index]!) : {} })}
          onNext={next}
          onBack={() => setStep(0)}
        />
      )}
      {step === 2 && (
        <main className="content">
          <p className="hint">Revisar e enviar · em construção (WEB04/WEB05).</p>
          <button className="button button--link" type="button" onClick={() => setStep(1)}>Voltar</button>
        </main>
      )}
    </>
  );
}

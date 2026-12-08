import { useEffect, useRef, useState } from 'react';
import type { DietType, DogDraft, DogSex, DogSize, EnergyLevel } from '../../domain/types';
import { ageFrom, todayInSaoPaulo } from '../../validation/dates';
import { messageFor } from '../../validation/messages';
import { dogSchema, issuesOf, LIMITS } from '../../validation/payload';
import { PHONE_MASK } from '../../validation/masks';
import { Choice, Field } from '../../ui/components';
import { PhotoFields } from '../photos/PhotoFields';
import type { PhotoUploads } from '../photos/usePhotoUploads';
import { dogPayload } from './serialize';
import { focusFirstError, type FieldErrors } from './TutorStep';

const YES_NO = [{ value: true, label: 'Sim' }, { value: false, label: 'Não' }] as const;
const SEX = [{ value: 'MALE', label: 'Macho' }, { value: 'FEMALE', label: 'Fêmea' }] as const satisfies ReadonlyArray<{ value: DogSex; label: string }>;
const SIZE = [{ value: 'SMALL', label: 'Pequeno' }, { value: 'MEDIUM', label: 'Médio' }, { value: 'LARGE', label: 'Grande' }] as const satisfies ReadonlyArray<{ value: DogSize; label: string }>;
const ENERGY = [{ value: 'LOW', label: 'Baixo' }, { value: 'MEDIUM', label: 'Médio' }, { value: 'HIGH', label: 'Alto' }] as const satisfies ReadonlyArray<{ value: EnergyLevel; label: string }>;
const DIET = [{ value: 'DRY', label: 'Seca' }, { value: 'WET', label: 'Úmida' }, { value: 'NATURAL', label: 'Natural' }, { value: 'MIXED', label: 'Mista' }] as const satisfies ReadonlyArray<{ value: DietType; label: string }>;

/** Erros de um cão, pelo nome do campo no payload (dog_name, diet_meals_per_day…). */
export function validateDog(dog: DogDraft): FieldErrors {
  const result = dogSchema.safeParse(dogPayload(dog));
  const errors: FieldErrors = {};
  if (!result.success) for (const issue of issuesOf(result.error)) errors[issue.hint] ??= messageFor(issue.message, issue.hint);
  // Datas de saúde: a data ou o "Não sei" (o schema aceita a ausência).
  if (!dog.fleaTickNoDate && !dog.fleaTickLastDose.trim()) errors.dog_flea_tick_last_dose ??= NO_DATE_ERROR;
  if (!dog.dewormingNoDate && !dog.lastDeworming.trim()) errors.dog_last_deworming ??= NO_DATE_ERROR;
  // O schema só confere a experiência quando o resto está certo; aqui ela aparece junto.
  if (dog.previouslyBoarded === true && !dog.boardingExperience.trim()) {
    errors.dog_boarding_experience ??= messageFor('required_field', 'dog_boarding_experience');
  }
  return errors;
}

/** A ordem da tela, para o foco ir ao 1º campo com erro (as escolhas também recebem o foco). */
const ORDER = ['dog_name', 'dog_breed', 'dog_birth_date', 'dog_sex', 'dog_is_neutered', 'dog_size',
  'dog_uses_repellent_collar', 'dog_flea_tick_product', 'dog_flea_tick_last_dose', 'dog_last_deworming',
  'dog_health_conditions', 'dog_continuous_medication', 'veterinarian_name', 'veterinarian_phone',
  'diet_type', 'diet_brand', 'diet_meals_per_day', 'diet_portion_per_meal', 'diet_restrictions', 'diet_allows_treats',
  'dog_energy_level', 'dog_sociability_dogs', 'dog_sociability_people', 'dog_incident_history',
  'dog_previously_boarded', 'dog_boarding_experience', 'dog_sleeping_spot', 'dog_separation_anxiety'];

const NO_DATE_ERROR = 'Informe a data ou marque "Não sei / não usa".';

/** Data com a saída "Não sei": marcada, o campo fica desabilitado e a data não vai no envio. */
function NoDateToggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="consent" htmlFor={id} style={{ marginTop: -4, marginBottom: 12 }}>
      <input type="checkbox" id={id} checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="muted">{label}</span>
    </label>
  );
}

/** Dica dos campos em que "não tem" também é resposta. */
const NONE_HINT = 'Se não tiver, escreva "Nenhuma".';

/**
 * W04 · Cão — dados, fotos e anamnese. As fotos sobem assim que escolhidas. Salvar confere o cão;
 * cancelar (Voltar) descarta só as mudanças deste cão.
 */
export function DogEditor({
  dog: initial, index, total, previousVet, initialErrors = {}, uploads, onSave, onRemove, onCancel,
}: {
  dog: DogDraft;
  index: number;
  total: number;
  /** Veterinário do cão anterior, para o atalho "usar o mesmo" (o payload leva em cada cão). */
  previousVet: { name: string; phone: string } | null;
  initialErrors?: FieldErrors;
  uploads: PhotoUploads;
  onSave: (dog: DogDraft) => void;
  onRemove: (() => void) | null;
  onCancel: () => void;
}) {
  const [dog, setDog] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>(initialErrors);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const touched = useRef(Object.keys(initialErrors).length > 0);

  // Abriu com erro (da revisão ou do servidor): o foco vai para o 1º campo marcado.
  useEffect(() => {
    focusFirstError(initialErrors, ORDER);
    // só ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const update = (patch: Partial<DogDraft>) => {
    const next = { ...dog, ...patch };
    setDog(next);
    if (touched.current) setErrors(validateDog(next));
  };
  const text = (key: keyof DogDraft) => (value: string) => update({ [key]: value } as Partial<DogDraft>);
  const age = ageFrom(dog.birthDate);

  const save = () => {
    touched.current = true;
    const found = validateDog(dog);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstError(found, ORDER);
    onSave(dog);
  };

  return (
    <form className="content" noValidate onSubmit={(event) => { event.preventDefault(); save(); }}>
      <p className="hint">Cão {index + 1} de {total}</p>
      <h1 className="h1">{dog.name.trim() || 'Novo cão'}</h1>

      <h2 className="section-title">Identificação</h2>
      <Field id="dog_name" maxLength={LIMITS.dog_name} label="Nome do cão *" value={dog.name} onChange={text('name')} error={errors.dog_name} />
      <div className="row">
        <Field id="dog_breed" maxLength={LIMITS.dog_breed} label="Raça *" placeholder="Ex.: SRD" value={dog.breed} onChange={text('breed')} error={errors.dog_breed} />
        <Field id="dog_birth_date" label="Nascimento *" type="date" max={todayInSaoPaulo()} hint={age ? `Idade: ${age}` : 'Se não souber, use uma data aproximada.'}
          value={dog.birthDate} onChange={text('birthDate')} error={errors.dog_birth_date} />
      </div>
      <Choice id="dog_sex" error={errors.dog_sex} label="Sexo *" value={dog.sex} options={SEX} onChange={(sex) => update({ sex })} />
      <Choice id="dog_is_neutered" error={errors.dog_is_neutered} label="É castrado(a)? *" value={dog.isNeutered} options={YES_NO} onChange={(isNeutered) => update({ isNeutered })} />
      <Choice id="dog_size" error={errors.dog_size} label="Porte *" value={dog.size} options={SIZE} onChange={(size) => update({ size })} />

      <PhotoFields photos={dog.photos} uploads={uploads} onChange={(photos) => update({ photos })} />

      <h2 className="section-title">Saúde</h2>
      <Choice id="dog_uses_repellent_collar" error={errors.dog_uses_repellent_collar} label="Usa coleira repelente? *" value={dog.usesRepellentCollar} options={YES_NO} onChange={(usesRepellentCollar) => update({ usesRepellentCollar })} />
      <div className="row">
        <Field id="dog_flea_tick_product" maxLength={LIMITS.dog_flea_tick_product} label="Antipulgas *" placeholder="Ex.: Simparic" value={dog.fleaTickProduct} onChange={text('fleaTickProduct')} error={errors.dog_flea_tick_product} />
        <Field id="dog_flea_tick_last_dose" label="Última dose *" type="date" disabled={dog.fleaTickNoDate} max={todayInSaoPaulo()} value={dog.fleaTickLastDose} onChange={text('fleaTickLastDose')} error={errors.dog_flea_tick_last_dose} />
      </div>
      <NoDateToggle id="dog_flea_tick_no_date" label="Não sei a data / não usa antipulgas" checked={dog.fleaTickNoDate === true}
        onChange={(fleaTickNoDate) => update({ fleaTickNoDate, fleaTickLastDose: fleaTickNoDate ? '' : dog.fleaTickLastDose })} />
      <Field id="dog_last_deworming" label="Última vermifugação *" type="date" disabled={dog.dewormingNoDate} max={todayInSaoPaulo()} value={dog.lastDeworming} onChange={text('lastDeworming')} error={errors.dog_last_deworming} />
      <NoDateToggle id="dog_deworming_no_date" label="Não sei a data / nunca tomou" checked={dog.dewormingNoDate === true}
        onChange={(dewormingNoDate) => update({ dewormingNoDate, lastDeworming: dewormingNoDate ? '' : dog.lastDeworming })} />
      <Field id="dog_health_conditions" maxLength={LIMITS.dog_health_conditions} label="Comorbidade ou condição especial? *" placeholder="Ex.: Nenhuma" hint={NONE_HINT} multiline value={dog.healthConditions} onChange={text('healthConditions')} error={errors.dog_health_conditions} />
      <Field id="dog_continuous_medication" maxLength={LIMITS.dog_continuous_medication} label="Usa remédio contínuo? Qual? *" placeholder="Ex.: Nenhum" hint={'Se não usar, escreva "Nenhum".'} value={dog.continuousMedication} onChange={text('continuousMedication')} error={errors.dog_continuous_medication} />
      <div className="row">
        <Field id="veterinarian_name" maxLength={LIMITS.veterinarian_name} label="Veterinário *" value={dog.veterinarianName} onChange={text('veterinarianName')} error={errors.veterinarian_name} />
        <Field id="veterinarian_phone" mask={PHONE_MASK} label="Telefone *" type="tel" inputMode="tel" value={dog.veterinarianPhone} onChange={text('veterinarianPhone')} error={errors.veterinarian_phone} />
      </div>
      {previousVet && !dog.veterinarianName && !dog.veterinarianPhone && (
        <button className="button button--small" type="button" onClick={() => update({ veterinarianName: previousVet.name, veterinarianPhone: previousVet.phone })}>
          Usar o mesmo veterinário do cão anterior ({previousVet.name})
        </button>
      )}

      <h2 className="section-title">Alimentação</h2>
      <Choice id="diet_type" error={errors.diet_type} label="Tipo *" value={dog.dietType} options={DIET} onChange={(dietType) => update({ dietType })} />
      <Field id="diet_brand" maxLength={LIMITS.diet_brand} label="Marca *" value={dog.dietBrand} onChange={text('dietBrand')} error={errors.diet_brand} />
      <div className="row">
        <Field id="diet_meals_per_day" maxLength={LIMITS.diet_meals_per_day} label="Refeições por dia *" inputMode="numeric" placeholder="1 a 10" value={dog.dietMealsPerDay} onChange={text('dietMealsPerDay')} error={errors.diet_meals_per_day} />
        <Field id="diet_portion_per_meal" maxLength={LIMITS.diet_portion_per_meal} label="Quantidade *" placeholder="Ex.: 120 g" value={dog.dietPortionPerMeal} onChange={text('dietPortionPerMeal')} error={errors.diet_portion_per_meal} />
      </div>
      <Field id="diet_restrictions" maxLength={LIMITS.diet_restrictions} label="Restrição alimentar ou alergia? *" hint={NONE_HINT} multiline value={dog.dietRestrictions} onChange={text('dietRestrictions')} error={errors.diet_restrictions} />
      <Choice id="diet_allows_treats" error={errors.diet_allows_treats} label="Pode receber petiscos? *" value={dog.dietAllowsTreats} options={YES_NO} onChange={(dietAllowsTreats) => update({ dietAllowsTreats })} />

      <h2 className="section-title">Comportamento</h2>
      <Choice id="dog_energy_level" error={errors.dog_energy_level} label="Nível de energia *" value={dog.energyLevel} options={ENERGY} onChange={(energyLevel) => update({ energyLevel })} />
      <Field id="dog_sociability_dogs" maxLength={LIMITS.dog_sociability_dogs} label="É sociável com outros cães? *" multiline value={dog.sociabilityDogs} onChange={text('sociabilityDogs')} error={errors.dog_sociability_dogs} />
      <Field id="dog_sociability_people" maxLength={LIMITS.dog_sociability_people} label="E com pessoas (adultos e crianças)? *" multiline value={dog.sociabilityPeople} onChange={text('sociabilityPeople')} error={errors.dog_sociability_people} />
      <Field id="dog_incident_history" maxLength={LIMITS.dog_incident_history} label="Histórico de brigas, agressividade ou fugas? *" hint={NONE_HINT} multiline value={dog.incidentHistory} onChange={text('incidentHistory')} error={errors.dog_incident_history} />
      <Choice id="dog_previously_boarded" error={errors.dog_previously_boarded} label="Já ficou em hotel, creche ou com cuidador? *" value={dog.previouslyBoarded} options={YES_NO} onChange={(previouslyBoarded) => update({ previouslyBoarded })} />
      {dog.previouslyBoarded === true && (
        <Field id="dog_boarding_experience" maxLength={LIMITS.dog_boarding_experience} label="Como foi a experiência? *" multiline value={dog.boardingExperience} onChange={text('boardingExperience')} error={errors.dog_boarding_experience} />
      )}
      <Field id="dog_sleeping_spot" maxLength={LIMITS.dog_sleeping_spot} label="Onde costuma dormir? *" value={dog.sleepingSpot} onChange={text('sleepingSpot')} error={errors.dog_sleeping_spot} />
      <Choice id="dog_separation_anxiety" error={errors.dog_separation_anxiety} label="Tem ansiedade de separação? *" value={dog.separationAnxiety} options={YES_NO} onChange={(separationAnxiety) => update({ separationAnxiety })} />

      <button className="button" type="submit">Salvar cão</button>
      <button className="button button--link" type="button" onClick={onCancel}>Voltar sem salvar</button>
      {onRemove && (confirmRemove ? (
        <div className="card">
          <p className="muted">Remover {dog.name.trim() || 'este cão'} do cadastro? As respostas dele somem.</p>
          <button className="button button--danger" type="button" onClick={onRemove}>Remover</button>
          <button className="button button--link" type="button" onClick={() => setConfirmRemove(false)}>Manter</button>
        </div>
      ) : (
        <button className="button button--danger" type="button" onClick={() => setConfirmRemove(true)}>Remover este cão</button>
      ))}
    </form>
  );
}

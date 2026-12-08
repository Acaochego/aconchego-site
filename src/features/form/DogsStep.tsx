import { MAX_DOGS, type DogDraft } from '../../domain/types';

const SIZE_LABEL = { SMALL: 'P', MEDIUM: 'M', LARGE: 'G' } as const;

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return (words.length === 1 ? words[0]!.slice(0, 2) : words[0]![0]! + words[1]![0]!).toUpperCase();
}

/** W03 · Cães da família: 1 a 10, na ordem em que foram cadastrados. */
export function DogsStep({
  dogs, invalid, photoOf = () => null, onEdit, onAdd, onNext, onBack, error,
}: {
  dogs: DogDraft[];
  /** Miniatura da foto do cão já escolhida, se houver (some ao recarregar a página). */
  photoOf?: (dog: DogDraft) => string | null;
  /** localIds dos cães com erro (aparecem marcados). */
  invalid: Set<string>;
  onEdit: (index: number) => void;
  onAdd: () => void;
  onNext: () => void;
  onBack: () => void;
  error: string | null;
}) {
  const full = dogs.length >= MAX_DOGS;
  return (
    <main className="content">
      <h1 className="h1">Seus cães</h1>
      <p className="muted">Cadastre de 1 a {MAX_DOGS} cães. Você pode editar até enviar.</p>

      {dogs.map((dog, index) => (
        <div key={dog.localId} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, outline: invalid.has(dog.localId) ? '1.5px solid var(--state-danger)' : undefined }}>
          {photoOf(dog) ? (
            <img src={photoOf(dog)!} alt="" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
          ) : (
            <span aria-hidden style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--brand-teal-soft)', color: 'var(--brand-teal-dark)', display: 'grid', placeItems: 'center', fontWeight: 800, flexShrink: 0 }}>
              {initials(dog.name)}
            </span>
          )}
          <span style={{ flex: 1, minWidth: 0 }}>
            <strong>{dog.name || 'Sem nome'}</strong>
            <br />
            <span className="hint">
              {invalid.has(dog.localId) ? 'Tem campo para corrigir' : [dog.breed, dog.size ? SIZE_LABEL[dog.size] : null].filter(Boolean).join(' · ') || 'Toque em Editar para completar'}
            </span>
          </span>
          <button className="button button--small" type="button" onClick={() => onEdit(index)} aria-label={`Editar ${dog.name || `cão ${index + 1}`}`}>
            Editar
          </button>
        </div>
      ))}

      <button className="button button--dashed" type="button" onClick={onAdd} disabled={full}>
        {dogs.length === 0 ? '+ Adicionar cão' : '+ Adicionar outro cão'}
      </button>
      <p className="hint">{dogs.length} de {MAX_DOGS} cães{full ? ' · limite atingido' : ''}</p>
      {error && <p className="field__error" role="alert">{error}</p>}

      <button className="button" type="button" onClick={onNext}>Continuar · revisar e enviar</button>
      <button className="button button--link" type="button" onClick={onBack}>Voltar</button>
    </main>
  );
}

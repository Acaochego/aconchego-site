import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

export function Header() {
  return (
    <header className="header">
      <div className="header__logo" aria-hidden>🐾</div>
      <div>
        <div className="header__title">Aconchego Pet Hotel</div>
        <div className="header__subtitle">Cadastro do tutor</div>
      </div>
      <span className="header__lock" role="img" aria-label="Conexão segura" title="Conexão segura">🔒</span>
    </header>
  );
}

const STEPS = ['Tutor', 'Cães', 'Enviar'] as const;

/** As três etapas do formulário (W02–W05). */
export function Steps({ current }: { current: 0 | 1 | 2 }) {
  return (
    <nav className="steps" aria-label="Etapas do cadastro">
      {STEPS.map((label, index) => (
        <span key={label} style={{ display: 'contents' }}>
          {index > 0 && <span className={`steps__line ${index <= current ? 'steps__line--done' : ''}`} aria-hidden />}
          <span
            className={`steps__item ${index === current ? 'steps__item--current' : index < current ? 'steps__item--done' : ''}`}
            aria-current={index === current ? 'step' : undefined}
          >
            <span className="steps__dot">{index < current ? '✓' : index + 1}</span>
            {label}
          </span>
        </span>
      ))}
    </nav>
  );
}

type FieldProps = {
  label: string;
  error?: string | null;
  /** Texto de ajuda abaixo do campo (por exemplo, a idade calculada), lido junto com ele. */
  hint?: string | null;
  multiline?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
    value: string;
    onChange: (value: string) => void;
  };

/** Campo com rótulo em cima e erro embaixo (E1/Campo). O erro é ligado ao campo por aria. */
export function Field({ label, error, hint, multiline, value, onChange, id, ...rest }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  const common = {
    id: inputId,
    className: 'field__input',
    value,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };
  return (
    <div className={`field ${error ? 'field--error' : ''}`}>
      <label className="field__label" htmlFor={inputId}>{label}</label>
      {multiline ? (
        <textarea {...common} placeholder={rest.placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...common} {...rest} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <p className="hint" id={hintId}>{hint}</p>}
      {error && <p className="field__error" id={errorId}>{error}</p>}
    </div>
  );
}

/**
 * Escolha entre opções (Sim/Não, Macho/Fêmea…). `null` = não respondido: nenhum marcado.
 * Tocar no marcado desmarca, então a falta de resposta nunca vira uma resposta.
 */
export function Choice<T extends string | boolean>({
  label, value, options, onChange, error,
}: {
  label: string;
  value: T | null;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T | null) => void;
  error?: string | null;
}) {
  const id = useId();
  return (
    <div className={`field ${error ? 'field--error' : ''}`} role="group" aria-labelledby={id}>
      <span className="field__label" id={id}>{label}</span>
      <div className="choice">
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            className="choice__option"
            aria-pressed={value === option.value}
            onClick={() => onChange(value === option.value ? null : option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <Header />
      {children}
    </div>
  );
}

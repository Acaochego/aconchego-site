import { useId, useLayoutEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { applyMask, display, type Mask } from '../validation/masks';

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
  /** Telefone ou CPF: formata enquanto digita e só aceita números. */
  mask?: Mask;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
    value: string;
    onChange: (value: string) => void;
  };

/** Campo com rótulo em cima e erro embaixo (E1/Campo). O erro é ligado ao campo por aria. */
export function Field({ label, error, hint, multiline, mask, value, onChange, id, ...rest }: FieldProps) {
  const autoId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const shown = mask ? display(mask, value) : value;
  // Depois de formatar, o cursor volta para perto do número que o tutor mexeu.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (caret.current === null || !input || document.activeElement !== input) return;
    input.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [shown]);
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  const common = {
    id: inputId,
    className: 'field__input',
    value: shown,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };
  return (
    <div className={`field ${error ? 'field--error' : ''}`}>
      <label className="field__label" htmlFor={inputId}>{label}</label>
      {multiline ? (
        <textarea {...common} placeholder={rest.placeholder} maxLength={rest.maxLength} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          ref={inputRef}
          {...common}
          {...rest}
          onChange={(e) => {
            if (!mask) return onChange(e.target.value);
            const next = applyMask(mask, shown, e.target.value, e.target.selectionStart ?? e.target.value.length);
            caret.current = next.caret;
            if (next.value === shown) {
              // Nada mudou (ex.: uma letra): o React volta o texto e o cursor iria para o fim.
              const input = e.target;
              queueMicrotask(() => input.setSelectionRange(next.caret, next.caret));
            }
            onChange(next.value);
          }}
        />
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
  id: groupId, label, value, options, onChange, error,
}: {
  /** Para o foco ir à escolha que falta (focusFirstError). */
  id?: string;
  label: string;
  value: T | null;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T | null) => void;
  error?: string | null;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div id={groupId} tabIndex={groupId ? -1 : undefined} className={`field ${error ? 'field--error' : ''}`} role="group"
      aria-labelledby={id} aria-describedby={error ? errorId : undefined}>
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
      {error && <p className="field__error" id={errorId}>{error}</p>}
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

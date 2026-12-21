const PATHS = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  pause: <path d="M9 6v12M15 6v12" strokeWidth="2.8" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5.3l3.3 2" /></>,
} as const;

/** Ícone redondo das telas do link público. */
export function StatusIcon({ name }: { name: keyof typeof PATHS }) {
  return (
    <div className={`status__icon ${name === 'check' ? 'status__icon--ok' : 'status__icon--warn'}`} aria-hidden>
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{PATHS[name]}</svg>
    </div>
  );
}

import { useId, useState, type ChangeEvent } from 'react';
import { MAX_CARD_PHOTOS, type PhotoDraft, type PhotoType } from '../../domain/types';
import type { PhotoStatus, PhotoUploads } from './usePhotoUploads';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';

function statusText(status: PhotoStatus): string {
  switch (status.kind) {
    case 'preparing': return 'Preparando…';
    case 'uploading': return 'Enviando…';
    case 'done': return 'Enviada';
    case 'failed': return status.message;
  }
}

/** Uma foto: miniatura, estado do envio e as ações (trocar, tentar de novo, remover). */
function PhotoItem({ photo, label, uploads, onRemove, onReplace }: {
  photo: PhotoDraft;
  label: string;
  uploads: PhotoUploads;
  onRemove: () => void;
  onReplace?: (file: File) => void;
}) {
  const status = uploads.statusOf(photo);
  const url = uploads.previewOf(photo);
  const replaceId = useId();
  const failed = status.kind === 'failed';
  return (
    <li className={`photo ${failed ? 'photo--failed' : ''}`} aria-label={label}>
      {url ? <img className="photo__thumb" src={url} alt="" /> : <span className="photo__thumb photo__thumb--empty" aria-hidden>🖼</span>}
      <span className="photo__info">
        <span className="photo__name">{photo.originalName}</span>
        <span className={failed ? 'field__error' : 'hint'} role={failed ? 'alert' : 'status'}>{statusText(status)}</span>
      </span>
      <span className="photo__actions">
        {failed && status.canRetry && (
          <button className="button button--small" type="button" onClick={() => uploads.retry(photo)}>Tentar de novo</button>
        )}
        {onReplace && status.kind !== 'preparing' && status.kind !== 'uploading' && (
          <label className="button button--small" htmlFor={replaceId}>
            Trocar
            <input id={replaceId} className="visually-hidden" type="file" accept={ACCEPT}
              onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onReplace(file); }} />
          </label>
        )}
        <button className="button button--small button--danger" type="button" onClick={onRemove} aria-label={`Remover ${label}`}>Remover</button>
      </span>
    </li>
  );
}

/**
 * W04 · Fotos (opcionais, D73): até 1 foto do cão (vira a principal na aprovação) e até
 * 5 do cartão de vacina (nunca vira a principal). O tipo vem do campo, não do arquivo.
 */
export function PhotoFields({ photos, uploads, onChange, error }: {
  photos: PhotoDraft[];
  uploads: PhotoUploads;
  onChange: (photos: PhotoDraft[]) => void;
  /** Erro das fotos que veio do envio (too_many_files…). */
  error?: string | null;
}) {
  const profileId = useId();
  const cardsId = useId();
  const [notice, setNotice] = useState<string | null>(null);
  const profile = photos.find((photo) => photo.fileType === 'DOG_PHOTO') ?? null;
  const cards = photos.filter((photo) => photo.fileType === 'VACCINATION_CARD');
  const room = MAX_CARD_PHOTOS - cards.length;

  const addFiles = (files: File[], type: PhotoType) => onChange([...photos, ...uploads.add(files, type)]);
  const removePhoto = (photo: PhotoDraft) => {
    uploads.remove(photo);
    setNotice(null);
    onChange(photos.filter((p) => p.localId !== photo.localId));
  };

  const pickProfile = (file: File) => {
    // Trocar: a anterior sai (no R2, a limpeza diária apaga a que sobrou).
    if (profile) uploads.remove(profile);
    const [added] = uploads.add([file], 'DOG_PHOTO');
    onChange([...photos.filter((p) => p.fileType !== 'DOG_PHOTO'), added!]);
  };

  const pickCards = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;
    const taken = files.slice(0, Math.max(0, room));
    setNotice(files.length > taken.length ? `Só cabem mais ${room} ${room === 1 ? 'foto' : 'fotos'} do cartão. As outras ficaram de fora.` : null);
    if (taken.length > 0) addFiles(taken, 'VACCINATION_CARD');
  };

  return (
    <>
      <h2 className="section-title">Fotos (opcionais)</h2>
      <div className="field">
        <span className="field__label">Foto do cão (1)</span>
        {profile ? (
          <ul className="photos">
            <PhotoItem photo={profile} label="foto do cão" uploads={uploads} onRemove={() => removePhoto(profile)} onReplace={pickProfile} />
          </ul>
        ) : (
          <label className="button button--dashed" htmlFor={profileId}>
            + Escolher foto do cão
            <input id={profileId} className="visually-hidden" type="file" accept={ACCEPT}
              onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) pickProfile(file); }} />
          </label>
        )}
      </div>

      <div className="field">
        <span className="field__label">Cartão de vacina (até {MAX_CARD_PHOTOS})</span>
        {cards.length > 0 && (
          <ul className="photos">
            {cards.map((card, index) => (
              <PhotoItem key={card.localId} photo={card} label={`cartão de vacina ${index + 1}`} uploads={uploads} onRemove={() => removePhoto(card)} />
            ))}
          </ul>
        )}
        {room > 0 ? (
          <label className="button button--dashed" htmlFor={cardsId}>
            + {cards.length === 0 ? 'Adicionar foto do cartão' : 'Adicionar outra foto do cartão'}
            <input id={cardsId} className="visually-hidden" type="file" accept={ACCEPT} multiple onChange={pickCards} />
          </label>
        ) : (
          <p className="hint">Limite de {MAX_CARD_PHOTOS} fotos do cartão atingido.</p>
        )}
        {notice && <p className="hint" role="status">{notice}</p>}
        {error && <p className="field__error" role="alert">{error}</p>}
      </div>
      <p className="hint">Fotos em JPG, PNG, WEBP ou HEIC. Reduzimos antes de enviar; cada uma precisa ficar com até 5 MB.</p>
    </>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RegistrationApi } from '../../adapters/api';
import { ContractFailure } from '../../adapters/errors';
import type { InviteState, PhotoDraft, PhotoType } from '../../domain/types';
import { messageFor } from '../../validation/messages';
import { newLocalId } from '../form/draft';
import { PhotoProblem, preparePhoto, type PreparedPhoto } from './prepare';

/** Estado do envio de uma foto. Fica fora do rascunho: não vai para o sessionStorage. */
export type PhotoStatus =
  | { kind: 'preparing' }
  | { kind: 'uploading' }
  | { kind: 'done'; storageKey: string; mimeType: string }
  | { kind: 'failed'; message: string; canRetry: boolean };

type Runtime = { status: PhotoStatus; previewUrl: string | null; file: File | null };

export type Prepare = (file: File) => Promise<PreparedPhoto>;

const LINK: Record<string, Exclude<InviteState, 'open'>> = { invite_invalid: 'invalid', invite_used: 'used', invite_expired: 'expired' };
const NETWORK = 'Falha ao enviar a foto. Confira a internet e tente de novo.';

function uploadMessage(error: unknown): string {
  if (!(error instanceof ContractFailure)) return NETWORK;
  const { message, hint } = error.error;
  if (message === 'rate_limited') {
    return hint === 'invite_code' ? 'Limite de fotos deste cadastro atingido. Remova alguma antes de escolher outra.' : messageFor(message, '');
  }
  if (message === 'file_too_large') return 'A foto passa de 5 MB. Escolha outra ou tire uma nova.';
  if (message === 'invalid_mime_type') return messageFor(message, '');
  return NETWORK;
}

const preview = (blob: Blob): string | null => (typeof URL.createObjectURL === 'function' ? URL.createObjectURL(blob) : null);
const release = (url: string | null) => {
  if (url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
};

/**
 * As fotos sobem assim que são escolhidas (DEC-04): preparar → link assinado → PUT no R2.
 * Cada uma tem o próprio estado; a que falha pode tentar de novo ou sair, sem mexer nas outras.
 * O formulário só é enviado quando todas subiram.
 */
export function usePhotoUploads({
  inviteCode, api, prepare = preparePhoto, onInviteClosed,
}: {
  inviteCode: string;
  api: RegistrationApi;
  prepare?: Prepare;
  /** Link fechou durante o envio de uma foto (invite_*): vai para a tela do link. */
  onInviteClosed: (state: Exclude<InviteState, 'open'>) => void;
}) {
  const [runtime, setRuntime] = useState<Record<string, Runtime>>({});
  const live = useRef(new Map<string, Runtime>());

  const set = useCallback((localId: string, patch: Partial<Runtime>) => {
    const current = live.current.get(localId);
    if (!current) return; // removida no meio do caminho: ignora o resultado
    const next = { ...current, ...patch };
    live.current.set(localId, next);
    setRuntime(Object.fromEntries(live.current));
  }, []);

  useEffect(() => () => live.current.forEach((entry) => release(entry.previewUrl)), []);

  const start = useCallback(async (localId: string, file: File) => {
    set(localId, { status: { kind: 'preparing' } });
    let prepared: PreparedPhoto;
    try {
      prepared = await prepare(file);
    } catch (error) {
      const message = error instanceof PhotoProblem ? error.message : 'Não conseguimos abrir esta imagem. Escolha outra.';
      return set(localId, { status: { kind: 'failed', message, canRetry: false } });
    }
    const old = live.current.get(localId)?.previewUrl ?? null;
    set(localId, { status: { kind: 'uploading' }, previewUrl: preview(prepared.blob) });
    release(old);
    try {
      const uploaded = await api.uploadPhoto(inviteCode, prepared.blob, prepared.mimeType);
      set(localId, { status: { kind: 'done', storageKey: uploaded.storageKey, mimeType: uploaded.mimeType } });
    } catch (error) {
      const closed = error instanceof ContractFailure ? LINK[error.error.message] : undefined;
      if (closed) return onInviteClosed(closed);
      set(localId, { status: { kind: 'failed', message: uploadMessage(error), canRetry: true } });
    }
  }, [api, inviteCode, onInviteClosed, prepare, set]);

  /** Cria as fotos no rascunho (sem chave ainda) e começa a subir cada uma. */
  const add = useCallback((files: File[], fileType: PhotoType): PhotoDraft[] => {
    const drafts = files.map((file) => ({
      localId: `photo-${newLocalId()}`,
      fileType,
      originalName: (file.name || 'foto').slice(0, 255),
      storageKey: null,
      mimeType: null,
    }));
    drafts.forEach((draft, index) => {
      live.current.set(draft.localId, { status: { kind: 'preparing' }, previewUrl: null, file: files[index]! });
    });
    setRuntime(Object.fromEntries(live.current));
    drafts.forEach((draft, index) => void start(draft.localId, files[index]!));
    return drafts;
  }, [start]);

  const retry = useCallback((photo: PhotoDraft) => {
    const file = live.current.get(photo.localId)?.file;
    if (file) void start(photo.localId, file);
  }, [start]);

  const remove = useCallback((photo: PhotoDraft) => {
    release(live.current.get(photo.localId)?.previewUrl ?? null);
    live.current.delete(photo.localId);
    setRuntime(Object.fromEntries(live.current));
  }, []);

  /** A foto que o servidor recusou (file_not_uploaded…): falha, e sobe de novo ao tentar. */
  const markFailed = useCallback((photo: PhotoDraft, message: string) => {
    const current = live.current.get(photo.localId);
    if (current) {
      set(photo.localId, { status: { kind: 'failed', message, canRetry: current.file !== null } });
    } else {
      live.current.set(photo.localId, { status: { kind: 'failed', message, canRetry: false }, previewUrl: null, file: null });
      setRuntime(Object.fromEntries(live.current));
    }
  }, [set]);

  /** O convite venceu (link público): as fotos que subiram ou estavam subindo eram dele. */
  const expireAll = useCallback(() => {
    for (const [localId, entry] of live.current) {
      if (entry.status.kind === 'failed') continue;
      live.current.set(localId, { ...entry, status: { kind: 'failed', message: 'Esta foto precisa ser enviada de novo.', canRetry: entry.file !== null } });
    }
    setRuntime(Object.fromEntries(live.current));
  }, []);

  const statusOf = useCallback((photo: PhotoDraft): PhotoStatus => {
    const entry = runtime[photo.localId];
    if (entry) return entry.status;
    // Voltou do rascunho da aba: só existem as que já tinham subido.
    if (photo.storageKey && photo.mimeType) return { kind: 'done', storageKey: photo.storageKey, mimeType: photo.mimeType };
    return { kind: 'failed', message: 'Esta foto não terminou de enviar. Remova e escolha de novo.', canRetry: false };
  }, [runtime]);

  const previewOf = useCallback((photo: PhotoDraft) => runtime[photo.localId]?.previewUrl ?? null, [runtime]);

  /** A foto com a chave do R2 de quando subiu (para o rascunho e o envio). */
  const resolve = useCallback((photo: PhotoDraft): PhotoDraft => {
    const status = statusOf(photo);
    return status.kind === 'done' ? { ...photo, storageKey: status.storageKey, mimeType: status.mimeType } : { ...photo, storageKey: null, mimeType: null };
  }, [statusOf]);

  return { add, retry, remove, markFailed, expireAll, statusOf, previewOf, resolve };
}

export type PhotoUploads = ReturnType<typeof usePhotoUploads>;

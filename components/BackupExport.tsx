'use client';

import { useEffect, useRef, useState } from 'react';
import type { AppState } from '@/lib/types';
import { useAuth } from '@/lib/auth-context';
import { useT } from '@/lib/i18n';
import { localTodayISO } from '@/lib/local-date';
import { useAppState } from '@/lib/storage';
import { userDocId } from '@/lib/user-key';
import { OFFLINE_UID } from '@/lib/user-storage';
import { formatMonthDay } from '@/lib/weight';

const CLOUD_TIMEOUT_MS = 20000;
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

type Status =
  | { kind: 'idle' | 'working' | 'error' }
  | { kind: 'ready' | 'done'; file: File; days: number; weights: number };

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), CLOUD_TIMEOUT_MS);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** Phones and tablets get the share sheet (Save to Files, Mail…); computers download. */
function canShareFile(file: File): boolean {
  return (
    window.matchMedia('(pointer: coarse)').matches &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  );
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Read-only: builds an Excel backup from the cloud copy; never writes user data. */
export function BackupExport({ state }: { state: AppState }) {
  const t = useT();
  const { isGuest } = useAppState();
  const { isConfigured, user } = useAuth();
  const owner = user ? userDocId(user) : OFFLINE_UID;
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [lastExport, setLastExport] = useState<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void import('@/lib/backup-export').then((m) => {
      if (!cancelled) setLastExport(m.readLastExport(owner));
    });
    return () => {
      cancelled = true;
    };
  }, [owner]);

  if (isGuest) return null;

  async function save(ready: Extract<Status, { file: File }>) {
    if (canShareFile(ready.file)) {
      try {
        await navigator.share({ files: [ready.file] });
      } catch {
        // Cancelled, or iOS wants a fresh tap after the cloud read: keep the file ready.
        setStatus({ ...ready, kind: 'ready' });
        return;
      }
    } else {
      download(ready.file);
    }
    const today = localTodayISO();
    const { writeLastExport } = await import('@/lib/backup-export');
    writeLastExport(owner, today);
    setLastExport(today);
    setStatus({ ...ready, kind: 'done' });
  }

  async function handleClick() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (status.kind === 'ready') {
        await save(status);
        return;
      }
      setStatus({ kind: 'working' });
      const { combineForBackup, createBackup } = await import('@/lib/backup-export');
      let source = state;
      if (isConfigured) {
        if (!user) throw new Error('signed out');
        const { loadUserState } = await import('@/lib/cloud-store');
        const cloud = await withTimeout(loadUserState({ uid: user.uid, email: user.email }));
        // Without the cloud copy the backup could be incomplete, so make none.
        if (!cloud) throw new Error('no cloud data');
        source = combineForBackup(cloud.state, state);
      }
      const backup = createBackup(source, t);
      const file = new File(
        [backup.bytes as BlobPart],
        `fitness-pilot-${localTodayISO()}.xlsx`,
        { type: XLSX_TYPE }
      );
      await save({ kind: 'ready', file, days: backup.trainingDays, weights: backup.weights });
    } catch {
      setStatus({ kind: 'error' });
    } finally {
      busy.current = false;
    }
  }

  const counts =
    status.kind === 'ready' || status.kind === 'done'
      ? { days: status.days, weights: status.weights }
      : null;

  return (
    <section className="glass-panel rounded-3xl px-5 py-4 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">{t('export.title')}</h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            {lastExport
              ? t('export.last', {
                  date: `${formatMonthDay(lastExport)}, ${lastExport.slice(0, 4)}`,
                })
              : t('export.never')}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClick}
          disabled={status.kind === 'working'}
          className={`min-h-11 shrink-0 rounded-xl border px-4 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-60 ${
            status.kind === 'ready'
              ? 'border-ink bg-ink text-white'
              : 'border-ink/10 bg-white text-ink hover:border-ink/20'
          }`}
        >
          {status.kind === 'working'
            ? t('export.working')
            : status.kind === 'ready'
              ? t('export.saveFile')
              : t('export.button')}
        </button>
      </div>
      <div aria-live="polite">
        {counts ? (
          <p
            className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${
              status.kind === 'done'
                ? 'bg-success-soft text-success-text'
                : 'bg-low-light text-low-dark'
            }`}
          >
            {t(status.kind === 'done' ? 'export.done' : 'export.ready', counts)}
          </p>
        ) : null}
        {status.kind === 'error' ? (
          <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger-text">
            {t('export.error')}
          </p>
        ) : null}
      </div>
    </section>
  );
}

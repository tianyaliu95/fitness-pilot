/**
 * Unsaved workout notes, kept on this device so leaving the day page mid-workout
 * does not lose them. Separate from AppState: drafts never reach the training log
 * until the user saves.
 */
interface NotesDraft {
  notes: string;
  /** Saved notes the draft was started from. */
  base: string;
}

function draftKey(owner: string, date: string): string {
  return `fitness-pilot-notes-draft-${owner}-${date}`;
}

function readDraft(owner: string, date: string): NotesDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(draftKey(owner, date));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NotesDraft> | null;
    if (typeof parsed?.notes !== 'string' || typeof parsed.base !== 'string') return null;
    return { notes: parsed.notes, base: parsed.base };
  } catch {
    return null;
  }
}

/** Notes to show in the editor: the draft if there is one, otherwise the saved notes. */
export function restoreNotes(owner: string | null, date: string, savedNotes: string): string {
  const draft = owner ? readDraft(owner, date) : null;
  if (!draft) return savedNotes;
  if (draft.base === savedNotes || savedNotes.includes(draft.notes.trim())) {
    return draft.base === savedNotes ? draft.notes : savedNotes;
  }
  if (draft.notes.includes(savedNotes)) return draft.notes;
  // Saved notes changed elsewhere since the draft began: keep both, never drop either.
  return `${savedNotes}\n${draft.notes}`;
}

export function writeNotesDraft(
  owner: string,
  date: string,
  notes: string,
  savedNotes: string
): void {
  try {
    if (notes === savedNotes) localStorage.removeItem(draftKey(owner, date));
    else {
      const draft: NotesDraft = { notes, base: savedNotes };
      localStorage.setItem(draftKey(owner, date), JSON.stringify(draft));
    }
  } catch {
    /* ignore */
  }
}

/** Drop the draft once `savedNotes` is safely stored; newer typing is kept. */
export function clearSavedNotesDraft(owner: string, date: string, savedNotes: string): void {
  const draft = readDraft(owner, date);
  if (!draft || draft.notes !== savedNotes) return;
  try {
    localStorage.removeItem(draftKey(owner, date));
  } catch {
    /* ignore */
  }
}

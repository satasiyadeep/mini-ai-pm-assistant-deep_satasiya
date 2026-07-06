"use client";

import { useState } from "react";

const SAMPLE_NOTES = `Synced with the team this morning. Rahul is taking the payments API integration, needs to be done by Friday. Someone still has to update the onboarding docs - that one's urgent, ideally today. Priya will handle the design review for the new dashboard, no rush, sometime next week is fine. Also need to fix the flaky checkout test before we ship, that's a blocker.`;

interface NotesInputProps {
  onSubmit: (notes: string) => void;
  isLoading: boolean;
}

export default function NotesInput({ onSubmit, isLoading }: NotesInputProps) {
  const [notes, setNotes] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!notes.trim() || isLoading) return;
    onSubmit(notes);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
    >
      <label htmlFor="notes" className="block text-sm font-medium text-[var(--text)]">
        Meeting notes or task description
      </label>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        Paste unstructured notes below. Tasks, owners, deadlines, and priority will be extracted automatically.
      </p>

      <textarea
        id="notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={7}
        placeholder="e.g. Rahul is taking the payments API, needs it by Friday. Onboarding docs update is urgent..."
        className="mt-3 w-full resize-y rounded-md border border-[var(--border)] bg-white p-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
        disabled={isLoading}
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isLoading || !notes.trim()}
          className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? "Extracting tasks…" : "Extract tasks"}
        </button>

        <button
          type="button"
          onClick={() => setNotes(SAMPLE_NOTES)}
          disabled={isLoading}
          className="text-sm font-medium text-[var(--accent)] underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          Use sample notes
        </button>
      </div>
    </form>
  );
}

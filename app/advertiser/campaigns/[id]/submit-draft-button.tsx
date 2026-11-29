"use client";

import { useState } from "react";

interface SubmitDraftButtonProps {
  campaignId: string;
  onSubmitted: () => void;
}

export default function SubmitDraftButton({
  campaignId,
  onSubmitted,
}: SubmitDraftButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitDraft() {
    if (
      !window.confirm(
        "Soumettre ce brouillon à examen ? Les écrans seront alors réservés pour cette période.",
      )
    ) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/campaigns/${encodeURIComponent(campaignId)}/submit`,
        { method: "POST" },
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "Impossible de soumettre cette campagne.";

        throw new Error(message);
      }

      onSubmitted();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de soumettre cette campagne.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {error && (
        <p
          role="alert"
          className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={submitDraft}
        disabled={loading}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Envoi…" : "Soumettre à examen"}
      </button>
    </div>
  );
}
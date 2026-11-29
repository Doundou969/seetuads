"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import SubmitDraftButton from "./submit-draft-button";

interface Screen {
  id: string;
  name: string;
  screenCode: string;
  status: string;
}

interface Media {
  id: string;
  name: string;
  fileType: string;
  durationSeconds: number | null;
}

interface Campaign {
  id: string;
  name: string;
  status: string;
  startDate: string;
  endDate: string;
  estimatedPrice: string | number | null;
  finalPrice: string | number | null;
  rejectionReason: string | null;
  objective?: string | null;
  spotDuration?: number | null;
  frequencyPerLoop?: number | null;
  campaignScreens?: { screen: Screen | null }[];
  campaignMedia?: { media: Media | null }[];
}

interface EditForm {
  name: string;
  objective: string;
  startDate: string;
  endDate: string;
  spotDuration: string;
  frequencyPerLoop: string;
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Brouillon",
  PENDING_REVIEW: "En examen",
  AWAITING_PAYMENT: "En attente de paiement",
  SCHEDULED: "Planifiée",
  ACTIVE: "Active",
  PAUSED: "En pause",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
  REJECTED: "Refusée",
};

const SCREEN_STATUS_LABELS: Record<string, string> = {
  ONLINE: "En ligne",
  ACTIVE: "Active",
  OFFLINE: "Hors ligne",
  INACTIVE: "Inactive",
  MAINTENANCE: "En maintenance",
};

function normalize(value: string) {
  return value.trim().toUpperCase();
}

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function toDateInput(value?: string | null) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
}

function formatPrice(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";

  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";

  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(amount)} FCFA`;
}

function formatFileType(value: string) {
  const type = value.trim().toLowerCase();

  if (type === "video" || type.startsWith("video/")) return "Vidéo";
  if (type === "image" || type.startsWith("image/")) return "Image";

  return value.trim() || "Type inconnu";
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-900">
        {value}
      </dd>
    </div>
  );
}

function makeEditForm(campaign: Campaign): EditForm {
  return {
    name: campaign.name ?? "",
    objective: campaign.objective ?? "",
    startDate: toDateInput(campaign.startDate),
    endDate: toDateInput(campaign.endDate),
    spotDuration:
      campaign.spotDuration == null ? "" : String(campaign.spotDuration),
    frequencyPerLoop:
      campaign.frequencyPerLoop == null
        ? ""
        : String(campaign.frequencyPerLoop),
  };
}

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCampaign = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/campaigns/${encodeURIComponent(campaignId)}`,
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "Impossible de charger cette campagne.";

        throw new Error(message);
      }

      if (typeof data !== "object" || data === null || !("id" in data)) {
        throw new Error("Les informations reçues sont invalides.");
      }

      setCampaign(data as Campaign);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger cette campagne.",
      );
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadCampaign();
  }, [loadCampaign, retry]);

  function startEditing() {
    if (!campaign) return;

    setForm(makeEditForm(campaign));
    setSaveError(null);
    setNotice(null);
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setForm(null);
    setSaveError(null);
  }

  async function saveChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form) return;

    setSaveError(null);
    setNotice(null);

    const trimmedName = form.name.trim();

    if (!trimmedName) {
      setSaveError("Le nom de la campagne est obligatoire.");
      return;
    }

    if (!form.startDate || !form.endDate) {
      setSaveError("Les dates de début et de fin sont obligatoires.");
      return;
    }

    if (new Date(form.endDate) < new Date(form.startDate)) {
      setSaveError(
        "La date de fin doit être égale ou postérieure à la date de début.",
      );
      return;
    }

    for (const [label, value] of [
      ["La durée du spot", form.spotDuration],
      ["La fréquence par boucle", form.frequencyPerLoop],
    ]) {
      if (value !== "") {
        const number = Number(value);

        if (!Number.isInteger(number) || number <= 0) {
          setSaveError(`${label} doit être un nombre entier positif.`);
          return;
        }
      }
    }

    const payload: {
      name: string;
      objective: string | null;
      startDate: string;
      endDate: string;
      spotDuration?: number;
      frequencyPerLoop?: number;
    } = {
      name: trimmedName,
      objective: form.objective.trim() || null,
      startDate: form.startDate,
      endDate: form.endDate,
    };

    if (form.spotDuration !== "") {
      payload.spotDuration = Number(form.spotDuration);
    }

    if (form.frequencyPerLoop !== "") {
      payload.frequencyPerLoop = Number(form.frequencyPerLoop);
    }

    setSaving(true);

    try {
      const response = await fetch(
        `/api/campaigns/${encodeURIComponent(campaignId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "Impossible d’enregistrer les modifications.";

        throw new Error(message);
      }

      setEditing(false);
      setForm(null);
      setNotice("Les modifications ont été enregistrées.");
      await loadCampaign();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Impossible d’enregistrer les modifications.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-6 w-40 animate-pulse rounded bg-slate-200" />
        <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
        <span className="sr-only" role="status">
          Chargement de la campagne…
        </span>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="space-y-5">
        <Link
          href="/advertiser/campaigns"
          className="text-sm font-semibold text-sky-700"
        >
          ← Retour aux campagnes
        </Link>

        <section
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center"
        >
          <h1 className="font-bold text-slate-900">Campagne indisponible</h1>
          <p className="mt-2 text-sm text-slate-600">
            {error ?? "Cette campagne est introuvable."}
          </p>
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="mt-4 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
          >
            Réessayer
          </button>
        </section>
      </div>
    );
  }

  const screens = (campaign.campaignScreens ?? [])
    .map((item) => item.screen)
    .filter((screen): screen is Screen => screen !== null);

  const mediaItems = (campaign.campaignMedia ?? [])
    .map((item) => item.media)
    .filter((media): media is Media => media !== null);

  const status = normalize(campaign.status);
  const statusLabel =
    STATUS_LABELS[status] ?? campaign.status.replaceAll("_", " ");
  const isDraft = status === "DRAFT";

  return (
    <div className="space-y-5 pb-8">
      <Link
        href="/advertiser/campaigns"
        className="inline-flex min-h-10 items-center text-sm font-semibold text-sky-700 hover:text-sky-900"
      >
        ← Retour aux campagnes
      </Link>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      )}

      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Détail de la campagne
            </p>
            <h1 className="mt-2 break-words text-2xl font-bold text-slate-900">
              {campaign.name}
            </h1>
            <span className="mt-4 inline-flex rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">
              {statusLabel}
            </span>
          </div>

          {isDraft && !editing && (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-800 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:ring-offset-2"
              >
                Modifier le brouillon
              </button>

              <SubmitDraftButton
                campaignId={campaign.id}
                onSubmitted={() => {
                  setEditing(false);
                  setForm(null);
                  setNotice("La campagne a été envoyée pour examen.");
                  void loadCampaign();
                }}
              />
            </div>
          )}
        </div>

        {campaign.rejectionReason && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4">
            <p className="text-sm font-semibold text-rose-800">
              Motif communiqué
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-rose-700">
              {campaign.rejectionReason}
            </p>
          </div>
        )}
      </header>

      {editing && form && (
        <section className="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-lg font-bold text-slate-900">
            Modifier le brouillon
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            Modifie les informations ci-dessous. Les écrans et les médias ne
            sont pas modifiables ici.
          </p>

          {saveError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {saveError}
            </div>
          )}

          <form onSubmit={saveChanges} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="campaign-name"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Nom de la campagne
              </label>
              <input
                id="campaign-name"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                required
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <div>
              <label
                htmlFor="campaign-objective"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Objectif
              </label>
              <textarea
                id="campaign-objective"
                value={form.objective}
                onChange={(event) =>
                  setForm({ ...form, objective: event.target.value })
                }
                rows={3}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="campaign-start-date"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Date de début
                </label>
                <input
                  id="campaign-start-date"
                  type="date"
                  value={form.startDate}
                  onChange={(event) =>
                    setForm({ ...form, startDate: event.target.value })
                  }
                  required
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label
                  htmlFor="campaign-end-date"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Date de fin
                </label>
                <input
                  id="campaign-end-date"
                  type="date"
                  min={form.startDate || undefined}
                  value={form.endDate}
                  onChange={(event) =>
                    setForm({ ...form, endDate: event.target.value })
                  }
                  required
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label
                  htmlFor="campaign-spot-duration"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Durée du spot, en secondes
                </label>
                <input
                  id="campaign-spot-duration"
                  type="number"
                  min="1"
                  step="1"
                  value={form.spotDuration}
                  onChange={(event) =>
                    setForm({ ...form, spotDuration: event.target.value })
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label
                  htmlFor="campaign-frequency"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Fréquence par boucle
                </label>
                <input
                  id="campaign-frequency"
                  type="number"
                  min="1"
                  step="1"
                  value={form.frequencyPerLoop}
                  onChange={(event) =>
                    setForm({ ...form, frequencyPerLoop: event.target.value })
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
                />
              </div>
            </div>

            <p className="text-xs leading-5 text-slate-500">
              Laisse la durée ou la fréquence inchangée si tu ne souhaites pas
              les modifier.
            </p>

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cancelEditing}
                disabled={saving}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-bold text-slate-900">
          Informations générales
        </h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Date de début" value={formatDate(campaign.startDate)} />
          <Detail label="Date de fin" value={formatDate(campaign.endDate)} />
          <Detail
            label="Prix estimé"
            value={formatPrice(campaign.estimatedPrice)}
          />
          <Detail label="Prix final" value={formatPrice(campaign.finalPrice)} />
          {campaign.objective && (
            <Detail label="Objectif" value={campaign.objective} />
          )}
          {campaign.spotDuration != null && (
            <Detail
              label="Durée du spot"
              value={`${campaign.spotDuration} secondes`}
            />
          )}
          {campaign.frequencyPerLoop != null && (
            <Detail
              label="Fréquence par boucle"
              value={String(campaign.frequencyPerLoop)}
            />
          )}
        </dl>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-bold text-slate-900">
          Écrans sélectionnés ({screens.length})
        </h2>

        {screens.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            Aucun écran associé à cette campagne.
          </p>
        ) : (
          <ul className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            {screens.map((screen) => {
              const screenStatus = normalize(screen.status);
              const screenStatusLabel =
                SCREEN_STATUS_LABELS[screenStatus] ??
                screen.status.replaceAll("_", " ");

              return (
                <li
                  key={screen.id}
                  className="min-w-0 rounded-xl border border-slate-200 p-4"
                >
                  <p className="break-words font-semibold text-slate-900">
                    {screen.name}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Code : {screen.screenCode}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Statut : {screenStatusLabel}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-bold text-slate-900">
          Médias associés ({mediaItems.length})
        </h2>

        {mediaItems.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            Aucun média associé à cette campagne.
          </p>
        ) : (
          <ul className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            {mediaItems.map((media) => (
              <li
                key={media.id}
                className="min-w-0 overflow-hidden rounded-xl border border-slate-200 p-4"
              >
                <p className="break-all font-semibold text-slate-900">
                  {media.name}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {formatFileType(media.fileType)}
                </p>
                {media.durationSeconds != null && (
                  <p className="mt-1 text-sm text-slate-500">
                    Durée : {media.durationSeconds} secondes
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
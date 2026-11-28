"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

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

interface CampaignScreen {
  screen: Screen | null;
}

interface CampaignMedia {
  media: Media | null;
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
  campaignScreens?: CampaignScreen[];
  campaignMedia?: CampaignMedia[];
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

function Detail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-900">
        {value}
      </dd>
    </div>
  );
}

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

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
          <h1 className="font-bold text-slate-900">
            Campagne indisponible
          </h1>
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

  return (
    <div className="space-y-5 pb-8">
      <Link
        href="/advertiser/campaigns"
        className="inline-flex min-h-10 items-center text-sm font-semibold text-sky-700 hover:text-sky-900"
      >
        ← Retour aux campagnes
      </Link>

      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
          Détail de la campagne
        </p>
        <h1 className="mt-2 break-words text-2xl font-bold text-slate-900">
          {campaign.name}
        </h1>
        <span className="mt-4 inline-flex rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">
          {statusLabel}
        </span>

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
          <Detail
            label="Prix final"
            value={formatPrice(campaign.finalPrice)}
          />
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
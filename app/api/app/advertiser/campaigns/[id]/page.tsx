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
  fileUrl: string;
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
  createdAt?: string;
  campaignScreens?: CampaignScreen[];
  campaignMedia?: CampaignMedia[];
  payments?: unknown[];
}

const STATUS_CONFIG: Record<
  string,
  { label: string; classes: string; dot: string }
> = {
  DRAFT: {
    label: "Brouillon",
    classes: "bg-slate-100 text-slate-700 ring-slate-600/10",
    dot: "bg-slate-400",
  },
  PENDING_REVIEW: {
    label: "En examen",
    classes: "bg-amber-50 text-amber-700 ring-amber-600/20",
    dot: "bg-amber-500",
  },
  AWAITING_PAYMENT: {
    label: "En attente de paiement",
    classes: "bg-purple-50 text-purple-700 ring-purple-600/20",
    dot: "bg-purple-500",
  },
  SCHEDULED: {
    label: "Planifiée",
    classes: "bg-blue-50 text-blue-700 ring-blue-600/20",
    dot: "bg-blue-500",
  },
  ACTIVE: {
    label: "Active",
    classes: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  PAUSED: {
    label: "En pause",
    classes: "bg-orange-50 text-orange-700 ring-orange-600/20",
    dot: "bg-orange-500",
  },
  COMPLETED: {
    label: "Terminée",
    classes: "bg-slate-100 text-slate-700 ring-slate-600/10",
    dot: "bg-slate-400",
  },
  CANCELLED: {
    label: "Annulée",
    classes: "bg-rose-50 text-rose-700 ring-rose-600/20",
    dot: "bg-rose-500",
  },
  REJECTED: {
    label: "Refusée",
    classes: "bg-rose-50 text-rose-700 ring-rose-600/20",
    dot: "bg-rose-500",
  },
};

const SCREEN_STATUS_LABELS: Record<string, string> = {
  ONLINE: "En ligne",
  ACTIVE: "Active",
  OFFLINE: "Hors ligne",
  INACTIVE: "Inactive",
  MAINTENANCE: "En maintenance",
};

function normalizeStatus(value: string) {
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

function CampaignStatus({ status }: { status: string }) {
  const normalizedStatus = normalizeStatus(status);
  const config = STATUS_CONFIG[normalizedStatus] ?? {
    label: status.trim().replaceAll("_", " ") || "Statut inconnu",
    classes: "bg-slate-100 text-slate-700 ring-slate-600/10",
    dot: "bg-slate-400",
  };

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${config.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

function DetailItem({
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
            : "Impossible de récupérer cette campagne.";

        throw new Error(message);
      }

      if (
        typeof data !== "object" ||
        data === null ||
        !("id" in data) ||
        !("name" in data) ||
        !("status" in data)
      ) {
        throw new Error("Les informations reçues sont invalides.");
      }

      setCampaign(data as Campaign);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger cette campagne. Réessaie.",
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
      <div className="space-y-5 pb-8" aria-busy="true">
        <div className="h-5 w-36 animate-pulse rounded bg-slate-200" />
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <div className="h-7 w-2/3 animate-pulse rounded bg-slate-200" />
          <div className="mt-4 h-5 w-36 animate-pulse rounded bg-slate-100" />
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        </div>
        <span className="sr-only" role="status">
          Chargement de la campagne…
        </span>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="space-y-5 pb-8">
        <Link
          href="/advertiser/campaigns"
          className="inline-flex min-h-10 items-center text-sm font-semibold text-sky-700 hover:text-sky-900 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:ring-offset-2"
        >
          ← Retour aux campagnes
        </Link>

        <section
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-10 text-center sm:px-8"
        >
          <h1 className="text-lg font-bold text-slate-900">
            Cette campagne n’est pas disponible.
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
            {error ?? "La campagne demandée est introuvable."}
          </p>
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:ring-offset-2"
          >
            Réessayer
          </button>
        </section>
      </div>
    );
  }

  const screens = (campaign.campaignScreens ?? [])
    .map((item) => item.screen)
    .filter((screen): screen is Screen => Boolean(screen));

  const mediaItems = (campaign.campaignMedia ?? [])
    .map((item) => item.media)
    .filter((media): media is Media => Boolean(media));

  return (
    <div className="space-y-5 pb-8">
      <Link
        href="/advertiser/campaigns"
        className="inline-flex min-h-10 items-center text-sm font-semibold text-sky-700 transition hover:text-sky-900 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:ring-offset-2"
      >
        ← Retour aux campagnes
      </Link>

      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">
              Détail de la campagne
            </p>
            <h1 className="mt-2 break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {campaign.name}
            </h1>
          </div>
          <div className="shrink-0">
            <CampaignStatus status={campaign.status} />
          </div>
        </div>

        {campaign.rejectionReason && (
          <div
            role="note"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3"
          >
            <p className="text-sm font-semibold text-rose-800">
              Motif communiqué
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-rose-700">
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
          <DetailItem
            label="Date de début"
            value={formatDate(campaign.startDate)}
          />
          <DetailItem
            label="Date de fin"
            value={formatDate(campaign.endDate)}
          />
          <DetailItem
            label="Prix estimé"
            value={formatPrice(campaign.estimatedPrice)}
          />
          <DetailItem
            label="Prix final"
            value={formatPrice(campaign.finalPrice)}
          />
          {campaign.objective && (
            <DetailItem label="Objectif" value={campaign.objective} />
          )}
          {campaign.spotDuration != null && (
            <DetailItem
              label="Durée du spot"
              value={`${campaign.spotDuration} secondes`}
            />
          )}
          {campaign.frequencyPerLoop != null && (
            <DetailItem
              label="Fréquence par boucle"
              value={String(campaign.frequencyPerLoop)}
            />
          )}
          {campaign.createdAt && (
            <DetailItem
              label="Créée le"
              value={formatDate(campaign.createdAt)}
            />
          )}
        </dl>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Écrans sélectionnés</h2>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {screens.length}
          </span>
        </div>

        {screens.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">
            Aucun écran associé à cette campagne.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {screens.map((screen) => {
              const normalizedScreenStatus = normalizeStatus(screen.status);

              return (
                <li
                  key={screen.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <p className="break-words font-semibold text-slate-900">
                    {screen.name}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Code : {screen.screenCode}
                  </p>
                  <p className="mt-2 text-xs font-medium text-slate-600">
                    Statut :{" "}
                    {SCREEN_STATUS_LABELS[normalizedScreenStatus] ??
                      screen.status.replaceAll("_", " ")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Médias de la campagne</h2>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {mediaItems.length}
          </span>
        </div>

        {mediaItems.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">
            Aucun média associé à cette campagne.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {mediaItems.map((media) => (
              <li
                key={media.id}
                className="rounded-xl border border-slate-200 p-4"
              >
                <p className="break-words font-semibold text-slate-900">
                  {media.name}
                </p>
                <p className="mt-1 break-all text-xs text-slate-500">
                  {media.fileType}
                </p>
                {media.durationSeconds != null && (
                  <p className="mt-2 text-sm text-slate-600">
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
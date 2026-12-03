"use client";

import { useMemo, useState } from "react";
import { createCampaign } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import {
  Monitor,
  Calendar,
  Clock,
  Calculator,
  Film,
  Building2,
} from "lucide-react";

interface Screen {
  id: string;
  screenCode: string;
  name: string | null;
  location: { name: string } | null;
  zone: { name: string; id: string } | null;
  monthlyPartnerFee: number;
}

interface Media {
  id: string;
  name: string;
  fileType: string;
  mimeType: string | null;
  durationSeconds: number;
  advertiserId: string | null;
}

interface PricingRule {
  id: string;
  zoneId: string | null;
  screenId: string | null;
  basePrice: number;
  durationMultiplier: number;
  frequencyMultiplier: number;
  zoneMultiplier: number;
}

interface Advertiser {
  id: string;
  companyName: string;
}

const STANDARD_SPOT_SECONDS = 10;
const SHORT_CAMPAIGN_MAX_DAYS = 7;
const MINIMUM_CAMPAIGN_PRICE = 15_000;

function getNextDate(dateValue: string) {
  if (!dateValue) return "";

  const date = new Date(`${dateValue}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) return "";

  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function getNumberOfDays(startDate: string, endDate: string) {
  if (!startDate || !endDate) return 0;

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end <= start
  ) {
    return 0;
  }

  // La date de fin est exclusive :
  // du 19/08 au 31/08 correspond à 12 jours.
  return Math.floor(
    (end.getTime() - start.getTime()) / 86_400_000,
  );
}

function getPricingRuleForScreen(
  screen: Screen,
  pricingRules: PricingRule[],
) {
  return (
    pricingRules.find((rule) => rule.screenId === screen.id) ??
    pricingRules.find(
      (rule) =>
        screen.zone !== null &&
        rule.zoneId === screen.zone.id,
    )
  );
}

function getCommitmentDiscount(numberOfDays: number) {
  if (numberOfDays >= 365) return 0.6;
  if (numberOfDays >= 180) return 0.8;
  if (numberOfDays >= 90) return 0.9;

  return 1;
}

function calculateScreenPrice(
  rule: PricingRule,
  numberOfDays: number,
  spotDuration: number,
  frequency: number,
) {
  if (
    numberOfDays <= 0 ||
    spotDuration <= 0 ||
    frequency <= 0
  ) {
    return 0;
  }

  const basePrice = Number(rule.basePrice);
  const durationMultiplier =
    Number(rule.durationMultiplier) || 1;
  const frequencyMultiplier =
    Number(rule.frequencyMultiplier) || 1;
  const zoneMultiplier = Number(rule.zoneMultiplier) || 1;

  const values = [
    basePrice,
    durationMultiplier,
    frequencyMultiplier,
    zoneMultiplier,
  ];

  if (
    values.some(
      (value) => !Number.isFinite(value) || value < 0,
    )
  ) {
    return 0;
  }

  const price =
    basePrice *
    numberOfDays *
    (spotDuration / STANDARD_SPOT_SECONDS) *
    frequency *
    durationMultiplier *
    frequencyMultiplier *
    zoneMultiplier *
    getCommitmentDiscount(numberOfDays);

  const minimumPrice =
    numberOfDays <= SHORT_CAMPAIGN_MAX_DAYS
      ? MINIMUM_CAMPAIGN_PRICE
      : 0;

  return Math.round(Math.max(price, minimumPrice));
}

function formatPrice(value: number) {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(value)} FCFA`;
}

export function CampaignForm({
  screens,
  pricingRules,
  media,
  advertisers,
}: {
  screens: Screen[];
  pricingRules: PricingRule[];
  media: Media[];
  advertisers: Advertiser[];
}) {
  const [selectedScreens, setSelectedScreens] = useState<string[]>([]);
  const [selectedMedia, setSelectedMedia] = useState<string[]>([]);
  const [selectedAdvertiser, setSelectedAdvertiser] = useState("");
  const [spotDuration, setSpotDuration] = useState(10);
  const [frequency, setFrequency] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const numberOfDays = useMemo(
    () => getNumberOfDays(startDate, endDate),
    [startDate, endDate],
  );

  const minimumEndDate = useMemo(
    () => getNextDate(startDate),
    [startDate],
  );

  const invalidDates =
    Boolean(startDate) &&
    Boolean(endDate) &&
    numberOfDays <= 0;

  const toggleScreen = (id: string) => {
    if (isSubmitting) return;

    setSelectedScreens((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const toggleMedia = (id: string) => {
    if (isSubmitting) return;

    setSelectedMedia((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const availableMedia = useMemo(() => {
    if (!selectedAdvertiser) return [];

    return media.filter(
      (item) => item.advertiserId === selectedAdvertiser,
    );
  }, [media, selectedAdvertiser]);

  const handleAdvertiserChange = (advertiserId: string) => {
    if (isSubmitting) return;

    setSelectedAdvertiser(advertiserId);
    setSelectedMedia([]);
  };

  const hasPricingError = useMemo(() => {
    return selectedScreens.some((screenId) => {
      const screen = screens.find((item) => item.id === screenId);

      if (!screen) return true;

      return !getPricingRuleForScreen(screen, pricingRules);
    });
  }, [selectedScreens, screens, pricingRules]);

  const estimatedPrice = useMemo(() => {
    if (
      numberOfDays <= 0 ||
      selectedScreens.length === 0
    ) {
      return 0;
    }

    let total = 0;

    for (const screenId of selectedScreens) {
      const screen = screens.find(
        (item) => item.id === screenId,
      );

      if (!screen) continue;

      const rule = getPricingRuleForScreen(
        screen,
        pricingRules,
      );

      if (!rule) continue;

      total += calculateScreenPrice(
        rule,
        numberOfDays,
        spotDuration,
        frequency,
      );
    }

    return Math.round(total);
  }, [
    numberOfDays,
    selectedScreens,
    screens,
    pricingRules,
    spotDuration,
    frequency,
  ]);

  const canSubmit =
    !isSubmitting &&
    Boolean(selectedAdvertiser) &&
    selectedScreens.length > 0 &&
    selectedMedia.length > 0 &&
    availableMedia.length > 0 &&
    numberOfDays > 0 &&
    !invalidDates &&
    !hasPricingError;

  const handleSubmit = async (formData: FormData) => {
    if (isSubmitting) return;

    if (!selectedAdvertiser) {
      window.alert("Veuillez sélectionner un annonceur.");
      return;
    }

    if (selectedScreens.length === 0) {
      window.alert("Veuillez sélectionner au moins un écran.");
      return;
    }

    if (availableMedia.length === 0) {
      window.alert(
        "Cet annonceur ne possède aucun média approuvé. Veuillez choisir un annonceur disposant d'un média approuvé.",
      );
      return;
    }

    if (selectedMedia.length === 0) {
      window.alert("Veuillez sélectionner au moins un média.");
      return;
    }

    if (!startDate || !endDate) {
      window.alert(
        "Veuillez renseigner les dates de début et de fin.",
      );
      return;
    }

    if (invalidDates) {
      window.alert(
        "La date de fin doit être postérieure à la date de début.",
      );
      return;
    }

    const selectedMediaBelongsToAdvertiser =
      selectedMedia.every((mediaId) =>
        availableMedia.some((item) => item.id === mediaId),
      );

    if (!selectedMediaBelongsToAdvertiser) {
      window.alert(
        "Un ou plusieurs médias ne correspondent pas à l'annonceur sélectionné.",
      );
      return;
    }

    if (hasPricingError) {
      window.alert(
        "Un ou plusieurs écrans sélectionnés n'ont pas de tarif configuré.",
      );
      return;
    }

    if (estimatedPrice <= 0) {
      window.alert(
        "Impossible de calculer le prix de la campagne.",
      );
      return;
    }

    setIsSubmitting(true);

    formData.set("advertiserId", selectedAdvertiser);
    formData.set("screenIds", JSON.stringify(selectedScreens));
    formData.set("mediaIds", JSON.stringify(selectedMedia));
    formData.set("estimatedPrice", estimatedPrice.toString());
    formData.set("spotDuration", spotDuration.toString());
    formData.set("frequencyPerLoop", frequency.toString());

    try {
      await createCampaign(formData);
    } catch (error) {
      setIsSubmitting(false);

      console.error(
        "Erreur lors de la création de la campagne :",
        error,
      );

      window.alert(
        error instanceof Error
          ? error.message
          : "Impossible de créer la campagne.",
      );
    }
  };

  return (
    <form action={handleSubmit} className="max-w-4xl space-y-8">
      <section className="space-y-4 rounded-xl border bg-white p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Calendar className="h-5 w-5 text-primary-600" />
          Informations générales
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="name"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Nom de la campagne
            </label>
            <input
              id="name"
              name="name"
              required
              disabled={isSubmitting}
              placeholder="Campagne Été 2026"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label
              htmlFor="objective"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Objectif
            </label>
            <input
              id="objective"
              name="objective"
              disabled={isSubmitting}
              placeholder="Notoriété, ventes..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="advertiserId"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Annonceur
            </label>

            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <select
                id="advertiserId"
                name="advertiserId"
                required
                disabled={isSubmitting}
                value={selectedAdvertiser}
                onChange={(event) =>
                  handleAdvertiserChange(event.target.value)
                }
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
              >
                <option value="">Sélectionner un annonceur</option>
                {advertisers.map((advertiser) => {
                  const advertiserMediaCount = media.filter(
                    (item) =>
                      item.advertiserId === advertiser.id,
                  ).length;

                  return (
                    <option
                      key={advertiser.id}
                      value={advertiser.id}
                    >
                      {advertiser.companyName}
                      {advertiserMediaCount > 0
                        ? ` — ${advertiserMediaCount} média(s)`
                        : " — aucun média"}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedAdvertiser &&
              availableMedia.length === 0 && (
                <p className="mt-2 text-sm text-red-600">
                  Cet annonceur ne possède aucun média approuvé.
                  Ajoute et approuve d’abord un média.
                </p>
              )}

            {advertisers.length === 0 && (
              <p className="mt-2 text-sm text-yellow-700">
                Aucun annonceur actif n'est disponible.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="startDate"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Date de début
            </label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              required
              disabled={isSubmitting}
              value={startDate}
              onChange={(event) => {
                const nextStartDate = event.target.value;
                setStartDate(nextStartDate);

                if (endDate && endDate <= nextStartDate) {
                  setEndDate("");
                }
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label
              htmlFor="endDate"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Date de fin
            </label>
            <input
              id="endDate"
              name="endDate"
              type="date"
              required
              disabled={isSubmitting}
              min={minimumEndDate || undefined}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
            />
            <p className="mt-1 text-xs text-gray-500">
              La date de fin n’est pas incluse dans le calcul de la durée.
            </p>
            {invalidDates && (
              <p className="mt-1 text-sm text-red-600">
                La date de fin doit être postérieure à la date de début.
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border bg-white p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Clock className="h-5 w-5 text-primary-600" />
          Configuration du spot
        </h2>

        <p className="text-sm text-gray-600">
          Le tarif standard est basé sur un spot de 10 secondes diffusé
          une fois par boucle.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="spotDuration"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Durée du spot (secondes)
            </label>
            <input
              id="spotDuration"
              name="spotDuration"
              type="number"
              min={5}
              max={60}
              required
              disabled={isSubmitting}
              value={spotDuration}
              onChange={(event) =>
                setSpotDuration(
                  Math.max(
                    5,
                    Math.min(60, Number(event.target.value) || 5),
                  ),
                )
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label
              htmlFor="frequencyPerLoop"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Fréquence par boucle
            </label>
            <input
              id="frequencyPerLoop"
              name="frequencyPerLoop"
              type="number"
              min={1}
              max={10}
              required
              disabled={isSubmitting}
              value={frequency}
              onChange={(event) =>
                setFrequency(
                  Math.max(
                    1,
                    Math.min(10, Number(event.target.value) || 1),
                  ),
                )
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
            />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border bg-white p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Film className="h-5 w-5 text-primary-600" />
          Sélection des médias ({selectedMedia.length} sélectionné
          {selectedMedia.length > 1 ? "s" : ""})
        </h2>

        {!selectedAdvertiser ? (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            Sélectionne d'abord un annonceur pour afficher ses médias
            approuvés.
          </div>
        ) : availableMedia.length === 0 ? (
          <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
            Aucun média approuvé n'est disponible pour cet annonceur.
            Ajoute et approuve un média avant de créer la campagne.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {availableMedia.map((item) => (
              <label
                key={item.id}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition ${
                  selectedMedia.includes(item.id)
                    ? "border-primary-500 bg-primary-50"
                    : "border-gray-200 hover:border-gray-300"
                } ${isSubmitting ? "cursor-not-allowed opacity-60" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={selectedMedia.includes(item.id)}
                  disabled={isSubmitting}
                  onChange={() => toggleMedia(item.id)}
                  className="h-4 w-4 rounded text-primary-600 focus:ring-primary-500"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {item.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {item.fileType} · {item.durationSeconds}s
                  </p>
                </div>
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-xl border bg-white p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Monitor className="h-5 w-5 text-primary-600" />
          Sélection des écrans ({selectedScreens.length} sélectionné
          {selectedScreens.length > 1 ? "s" : ""})
        </h2>

        {screens.length === 0 ? (
          <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
            Aucun écran disponible.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {screens.map((screen) => (
              <label
                key={screen.id}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition ${
                  selectedScreens.includes(screen.id)
                    ? "border-primary-500 bg-primary-50"
                    : "border-gray-200 hover:border-gray-300"
                } ${isSubmitting ? "cursor-not-allowed opacity-60" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={selectedScreens.includes(screen.id)}
                  disabled={isSubmitting}
                  onChange={() => toggleScreen(screen.id)}
                  className="h-4 w-4 rounded text-primary-600 focus:ring-primary-500"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {screen.name || screen.screenCode}
                  </p>
                  <p className="text-xs text-gray-500">
                    {screen.location?.name || "Emplacement inconnu"} ·{" "}
                    {screen.zone?.name || "Sans zone"}
                  </p>
                </div>
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-primary-200 bg-primary-50 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-primary-800">
          <Calculator className="h-5 w-5" />
          Prix estimé
        </h2>

        <div className="mt-4 text-3xl font-bold text-primary-700">
          {hasPricingError
            ? "Tarif non configuré"
            : formatPrice(estimatedPrice)}
        </div>

        <p className="mt-2 text-sm text-primary-600">
          {selectedScreens.length} écran
          {selectedScreens.length > 1 ? "s" : ""} · {numberOfDays} jour
          {numberOfDays > 1 ? "s" : ""} · {spotDuration}s · fréquence{" "}
          {frequency}
        </p>

        <p className="mt-1 text-xs text-primary-600">
          Le prix final doit être recalculé et validé côté serveur.
        </p>
      </section>

      <div className="flex gap-4">
        <Button type="submit" size="lg" disabled={!canSubmit}>
          {isSubmitting ? "Création en cours..." : "Créer la campagne"}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isSubmitting}
          onClick={() => window.history.back()}
        >
          Annuler
        </Button>
      </div>
    </form>
  );
}
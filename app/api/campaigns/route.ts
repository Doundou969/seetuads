import { NextResponse } from "next/server";
import { requireAdvertiser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

class CampaignValidationError extends Error {}

function parseIdList(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    throw new CampaignValidationError(
      `La sélection des ${label} est invalide.`,
    );
  }

  const ids = value.filter(
    (item): item is string =>
      typeof item === "string" && item.trim().length > 0,
  );

  if (ids.length !== value.length) {
    throw new CampaignValidationError(
      `La sélection des ${label} est invalide.`,
    );
  }

  return [...new Set(ids.map((id) => id.trim()))];
}

export async function GET() {
  try {
    const { advertiser } = await requireAdvertiser();

    const campaigns = await prisma.campaign.findMany({
      where: {
        advertiserId: advertiser.id,
      },
      include: {
        campaignScreens: {
          include: {
            screen: {
              select: {
                name: true,
                screenCode: true,
              },
            },
          },
        },
        campaignMedia: {
          include: {
            media: {
              select: {
                name: true,
                fileType: true,
                mimeType: true,
                fileUrl: true,
                durationSeconds: true,
                status: true,
              },
            },
          },
        },
        payments: {
          select: {
            status: true,
            amount: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(campaigns);
  } catch (error) {
    console.error("CAMPAIGNS GET ERROR:", error);

    return NextResponse.json(
      { error: "Impossible de récupérer les campagnes." },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const { advertiser } = await requireAdvertiser();

    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Le contenu envoyé est invalide." },
        { status: 400 },
      );
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Le contenu envoyé est invalide." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;

    // Sans intent, le comportement historique reste une soumission à examen.
    const intent =
      input.intent === undefined ? "SUBMIT" : input.intent;

    if (intent !== "DRAFT" && intent !== "SUBMIT") {
      return NextResponse.json(
        { error: "L’action demandée est invalide." },
        { status: 400 },
      );
    }

    const name =
      typeof input.name === "string" ? input.name.trim() : "";

    const objective =
      typeof input.objective === "string" ? input.objective.trim() : "";

    const startDateValue =
      typeof input.startDate === "string" ? input.startDate.trim() : "";

    const endDateValue =
      typeof input.endDate === "string" ? input.endDate.trim() : "";

    const spotDuration = Number(input.spotDuration ?? 15);
    const frequencyPerLoop = Number(input.frequencyPerLoop ?? 1);

    if (!name) {
      return NextResponse.json(
        { error: "Le nom de la campagne est requis." },
        { status: 400 },
      );
    }

    if (
      !DATE_REGEX.test(startDateValue) ||
      !DATE_REGEX.test(endDateValue)
    ) {
      return NextResponse.json(
        { error: "Les dates de la campagne sont invalides." },
        { status: 400 },
      );
    }

    const parsedStartDate = new Date(`${startDateValue}T00:00:00`);
    const parsedEndDate = new Date(`${endDateValue}T00:00:00`);

    if (
      Number.isNaN(parsedStartDate.getTime()) ||
      Number.isNaN(parsedEndDate.getTime())
    ) {
      return NextResponse.json(
        { error: "Les dates de la campagne sont invalides." },
        { status: 400 },
      );
    }

    if (parsedEndDate <= parsedStartDate) {
      return NextResponse.json(
        {
          error:
            "La date de fin doit être postérieure à la date de début.",
        },
        { status: 400 },
      );
    }

    if (
      !Number.isInteger(spotDuration) ||
      spotDuration < 5 ||
      spotDuration > 60
    ) {
      return NextResponse.json(
        {
          error:
            "La durée du spot doit être comprise entre 5 et 60 secondes.",
        },
        { status: 400 },
      );
    }

    if (
      !Number.isInteger(frequencyPerLoop) ||
      frequencyPerLoop < 1 ||
      frequencyPerLoop > 10
    ) {
      return NextResponse.json(
        {
          error:
            "La fréquence par boucle doit être comprise entre 1 et 10.",
        },
        { status: 400 },
      );
    }

    let screenIds: string[];
    let mediaIds: string[];

    try {
      screenIds = parseIdList(input.screenIds, "écrans");
      mediaIds = parseIdList(input.mediaIds, "médias");
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "La sélection est invalide.",
        },
        { status: 400 },
      );
    }

    if (screenIds.length === 0) {
      return NextResponse.json(
        { error: "La campagne doit contenir au moins un écran." },
        { status: 400 },
      );
    }

    if (mediaIds.length === 0) {
      return NextResponse.json(
        { error: "La campagne doit contenir au moins un média." },
        { status: 400 },
      );
    }

    const numberOfDays = Math.floor(
      (parsedEndDate.getTime() - parsedStartDate.getTime()) /
        (24 * 60 * 60 * 1000),
    );

    const result = await prisma.$transaction(async (tx) => {
      const advertiserRecord = await tx.advertiser.findFirst({
        where: {
          id: advertiser.id,
          status: "ACTIVE",
        },
        select: {
          id: true,
        },
      });

      if (!advertiserRecord) {
        throw new CampaignValidationError(
          "Votre compte annonceur doit être actif pour créer une campagne.",
        );
      }

      const approvedMedia = await tx.media.findMany({
        where: {
          id: { in: mediaIds },
          advertiserId: advertiser.id,
          status: "APPROVED",
        },
        select: { id: true },
      });

      if (approvedMedia.length !== mediaIds.length) {
        throw new CampaignValidationError(
          "Un ou plusieurs médias sélectionnés sont introuvables, n'appartiennent pas à votre compte ou ne sont pas approuvés.",
        );
      }

      const validScreens = await tx.screen.findMany({
        where: { id: { in: screenIds } },
        select: {
          id: true,
          zoneId: true,
        },
      });

      if (validScreens.length !== screenIds.length) {
        throw new CampaignValidationError(
          "Un ou plusieurs écrans sélectionnés sont introuvables.",
        );
      }

      // Un brouillon ne réserve pas les écrans.
      // Les conflits sont donc vérifiés lors de la soumission à examen.
      if (intent === "SUBMIT") {
        const conflictingScreens = await tx.campaignScreen.findMany({
          where: {
            screenId: { in: screenIds },
            status: "ACTIVE",
            campaign: {
              status: {
                in: [
                  "PENDING_REVIEW",
                  "AWAITING_PAYMENT",
                  "SCHEDULED",
                  "ACTIVE",
                ],
              },
              startDate: { lt: parsedEndDate },
              endDate: { gt: parsedStartDate },
            },
          },
          select: { screenId: true },
        });

        if (conflictingScreens.length > 0) {
          throw new CampaignValidationError(
            "Un ou plusieurs écrans sélectionnés sont déjà réservés sur cette période.",
          );
        }
      }

      const zoneIds = [
        ...new Set(
          validScreens
            .map((screen) => screen.zoneId)
            .filter((zoneId): zoneId is string => Boolean(zoneId)),
        ),
      ];

      const pricingRules = await tx.pricingRule.findMany({
        where: {
          active: true,
          OR:
            zoneIds.length > 0
              ? [
                  { screenId: { in: screenIds } },
                  { zoneId: { in: zoneIds } },
                ]
              : [{ screenId: { in: screenIds } }],
        },
        orderBy: { createdAt: "desc" },
        select: {
          screenId: true,
          zoneId: true,
          basePrice: true,
          durationMultiplier: true,
          frequencyMultiplier: true,
          zoneMultiplier: true,
        },
      });

      let totalPrice = 0;

      for (const screen of validScreens) {
        const screenRule = pricingRules.find(
          (rule) => rule.screenId === screen.id,
        );

        const zoneRule = screen.zoneId
          ? pricingRules.find((rule) => rule.zoneId === screen.zoneId)
          : undefined;

        const rule = screenRule ?? zoneRule;

        if (!rule) {
          throw new CampaignValidationError(
            "Aucune règle de tarification active n'est définie pour un écran sélectionné.",
          );
        }

        totalPrice +=
          Number(rule.basePrice) *
          Number(rule.durationMultiplier) *
          Number(rule.frequencyMultiplier) *
          Number(rule.zoneMultiplier) *
          numberOfDays;
      }

      const estimatedPrice = Math.round(totalPrice * 100) / 100;

      const campaign = await tx.campaign.create({
        data: {
          advertiserId: advertiser.id,
          name,
          objective: objective || null,
          startDate: parsedStartDate,
          endDate: parsedEndDate,
          spotDuration,
          frequencyPerLoop,
          estimatedPrice,
          status: intent === "DRAFT" ? "DRAFT" : "PENDING_REVIEW",
        },
      });

      await tx.campaignScreen.createMany({
        data: screenIds.map((screenId) => ({
          campaignId: campaign.id,
          screenId,
          reservedSeconds: spotDuration * frequencyPerLoop,
          status: intent === "DRAFT" ? "INACTIVE" : "ACTIVE",
        })),
      });

      await tx.campaignMedia.createMany({
        data: mediaIds.map((mediaId, index) => ({
          campaignId: campaign.id,
          mediaId,
          displayOrder: index + 1,
          durationSeconds: spotDuration,
        })),
      });

      return campaign;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("CAMPAIGN POST ERROR:", error);

    if (error instanceof CampaignValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Impossible de créer la campagne." },
      { status: 500 },
    );
  }
}
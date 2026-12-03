import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdvertiser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { calculateScreenCampaignPrice } from "@/lib/campaign-pricing";
import {
  assertCampaignCapacity,
  CapacityError,
  isSerializationConflict,
} from "@/lib/campaign-capacity";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

class CampaignValidationError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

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

function parseDateOnly(value: unknown, label: string): Date {
  if (typeof value !== "string" || !DATE_REGEX.test(value)) {
    throw new CampaignValidationError(
      `${label} doit être au format AAAA-MM-JJ.`,
    );
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new CampaignValidationError(`${label} est invalide.`);
  }

  return date;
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
    const body: unknown = await req.json().catch(() => null);

    if (!isRecord(body)) {
      throw new CampaignValidationError(
        "Les données de la campagne sont invalides.",
      );
    }

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    if (!name) {
      throw new CampaignValidationError(
        "Le nom de la campagne est obligatoire.",
      );
    }

    const objective =
      typeof body.objective === "string" && body.objective.trim()
        ? body.objective.trim()
        : null;

    const startDate = parseDateOnly(
      body.startDate,
      "La date de début",
    );

    const endDate = parseDateOnly(
      body.endDate,
      "La date de fin",
    );

    // La date de fin reste exclusive, comme dans le formulaire
    // et le calcul de capacité existants.
    if (endDate <= startDate) {
      throw new CampaignValidationError(
        "La date de fin doit être postérieure à la date de début.",
      );
    }

    const spotDuration =
      body.spotDuration === undefined ? 15 : body.spotDuration;

    const frequencyPerLoop =
      body.frequencyPerLoop === undefined
        ? 1
        : body.frequencyPerLoop;

    if (
      typeof spotDuration !== "number" ||
      !Number.isInteger(spotDuration) ||
      spotDuration < 5 ||
      spotDuration > 60
    ) {
      throw new CampaignValidationError(
        "La durée du spot doit être un nombre entier compris entre 5 et 60 secondes.",
      );
    }

    if (
      typeof frequencyPerLoop !== "number" ||
      !Number.isInteger(frequencyPerLoop) ||
      frequencyPerLoop < 1 ||
      frequencyPerLoop > 10
    ) {
      throw new CampaignValidationError(
        "La fréquence par boucle doit être un nombre entier compris entre 1 et 10.",
      );
    }

    const intent =
      body.intent === undefined ? "SUBMIT" : body.intent;

    if (intent !== "DRAFT" && intent !== "SUBMIT") {
      throw new CampaignValidationError(
        "L’action demandée pour la campagne est invalide.",
      );
    }

    const screenIds = parseIdList(body.screenIds, "écrans");
    const mediaIds = parseIdList(body.mediaIds, "médias");

    if (screenIds.length === 0) {
      throw new CampaignValidationError(
        "Sélectionnez au moins un écran.",
      );
    }

    if (mediaIds.length === 0) {
      throw new CampaignValidationError(
        "Sélectionnez au moins un média.",
      );
    }

    const requestedSeconds =
      spotDuration * frequencyPerLoop;

    const createdCampaign = await prisma.$transaction(
      async (tx) => {
        if (intent === "SUBMIT") {
          const activeAdvertiser =
            await tx.advertiser.findFirst({
              where: {
                id: advertiser.id,
                status: "ACTIVE",
              },
              select: { id: true },
            });

          if (!activeAdvertiser) {
            throw new CampaignValidationError(
              "Votre compte annonceur doit être actif pour soumettre une campagne.",
            );
          }
        }

        const screens = await tx.screen.findMany({
          where: {
            id: { in: screenIds },
          },
          select: {
            id: true,
            name: true,
            screenCode: true,
            zoneId: true,
            inventoryLoopSeconds: true,
          },
        });

        if (screens.length !== screenIds.length) {
          throw new CampaignValidationError(
            "Un ou plusieurs écrans sélectionnés sont introuvables.",
          );
        }

        const media = await tx.media.findMany({
          where: {
            id: { in: mediaIds },
            advertiserId: advertiser.id,
            status: "APPROVED",
          },
          select: { id: true },
        });

        if (media.length !== mediaIds.length) {
          throw new CampaignValidationError(
            "Un ou plusieurs médias ne vous appartiennent pas ou ne sont plus approuvés.",
          );
        }

        if (intent === "SUBMIT") {
          await assertCampaignCapacity(tx, {
            screens,
            startDate,
            endDate,
            requestedSeconds,
          });
        }

        const zoneIds = [
          ...new Set(
            screens
              .map((screen) => screen.zoneId)
              .filter(
                (zoneId): zoneId is string => Boolean(zoneId),
              ),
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

        const numberOfDays = Math.floor(
          (endDate.getTime() - startDate.getTime()) /
            (24 * 60 * 60 * 1000),
        );

        if (numberOfDays <= 0) {
          throw new CampaignValidationError(
            "La période de campagne doit durer au moins un jour.",
          );
        }

        let totalPrice = 0;

        for (const screen of screens) {
          const screenRule = pricingRules.find(
            (rule) => rule.screenId === screen.id,
          );

          const zoneRule = screen.zoneId
            ? pricingRules.find(
                (rule) => rule.zoneId === screen.zoneId,
              )
            : undefined;

          const rule = screenRule ?? zoneRule;

          if (!rule) {
            throw new CampaignValidationError(
              "Aucune règle de tarification active n’est définie pour un écran sélectionné.",
            );
          }

          totalPrice += calculateScreenCampaignPrice(
            rule,
            numberOfDays,
            spotDuration,
            frequencyPerLoop,
          );
        }

        const estimatedPrice = Math.round(totalPrice);

        if (
          !Number.isFinite(estimatedPrice) ||
          estimatedPrice <= 0
        ) {
          throw new CampaignValidationError(
            "Le prix de la campagne n’a pas pu être calculé. Vérifiez les règles de tarification.",
          );
        }

        return tx.campaign.create({
          data: {
            advertiserId: advertiser.id,
            name,
            objective,
            startDate,
            endDate,
            spotDuration,
            frequencyPerLoop,
            status:
              intent === "DRAFT" ? "DRAFT" : "PENDING_REVIEW",
            estimatedPrice,
            campaignScreens: {
              create: screens.map((screen) => ({
                screenId: screen.id,
                status:
                  intent === "DRAFT" ? "INACTIVE" : "ACTIVE",
                reservedSeconds: requestedSeconds,
              })),
            },
            campaignMedia: {
              create: mediaIds.map((mediaId, index) => ({
                mediaId,
                displayOrder: index + 1,
                durationSeconds: spotDuration,
              })),
            },
          },
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    return NextResponse.json(createdCampaign, { status: 201 });
  } catch (error) {
    console.error("CAMPAIGNS POST ERROR:", error);

    if (error instanceof CapacityError) {
      return NextResponse.json(
        { error: error.message },
        { status: 409 },
      );
    }

    if (error instanceof CampaignValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    if (isSerializationConflict(error)) {
      return NextResponse.json(
        {
          error:
            "La disponibilité d’un écran vient de changer. Actualisez puis réessayez.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "Impossible de créer la campagne." },
      { status: 500 },
    );
  }
}
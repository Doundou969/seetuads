import { NextResponse } from "next/server";
import { requireAdvertiser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

class CampaignValidationError extends Error {}
class CampaignNotFoundError extends Error {}

function parseDateOnly(value: unknown, label: string): Date {
  if (typeof value !== "string" || !DATE_REGEX.test(value)) {
    throw new CampaignValidationError(`${label} est invalide.`);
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

function dateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

const campaignInclude = {
  campaignScreens: {
    include: {
      screen: {
        select: {
          id: true,
          name: true,
          screenCode: true,
          status: true,
          zoneId: true,
        },
      },
    },
  },
  campaignMedia: {
    include: {
      media: {
        select: {
          id: true,
          name: true,
          fileUrl: true,
          fileType: true,
          durationSeconds: true,
        },
      },
    },
    orderBy: {
      displayOrder: "asc" as const,
    },
  },
  payments: true,
};

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _req: Request,
  { params }: RouteContext,
) {
  try {
    const { advertiser } = await requireAdvertiser();
    const { id } = await params;

    const campaign = await prisma.campaign.findFirst({
      where: {
        id,
        advertiserId: advertiser.id,
      },
      include: campaignInclude,
    });

    if (!campaign) {
      return NextResponse.json(
        { error: "Campagne non trouvée." },
        { status: 404 },
      );
    }

    return NextResponse.json(campaign);
  } catch (error) {
    console.error("CAMPAIGN GET ERROR:", error);

    return NextResponse.json(
      { error: "Impossible de récupérer cette campagne." },
      { status: 403 },
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: RouteContext,
) {
  try {
    const { advertiser } = await requireAdvertiser();
    const { id } = await params;

    let body: unknown;

    try {
      body = await req.json();
    } catch {
      throw new CampaignValidationError(
        "Le contenu envoyé est invalide.",
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      throw new CampaignValidationError(
        "Le contenu envoyé est invalide.",
      );
    }

    const input = body as Record<string, unknown>;

    const updatedCampaign = await prisma.$transaction(async (tx) => {
      const campaign = await tx.campaign.findFirst({
        where: {
          id,
          advertiserId: advertiser.id,
        },
        include: {
          campaignScreens: {
            include: {
              screen: {
                select: {
                  id: true,
                  zoneId: true,
                },
              },
            },
          },
          campaignMedia: {
            select: {
              id: true,
            },
          },
        },
      });

      if (!campaign) {
        throw new CampaignNotFoundError("Campagne non trouvée.");
      }

      if (campaign.status !== "DRAFT") {
        throw new CampaignValidationError(
          "Seules les campagnes en brouillon peuvent être modifiées.",
        );
      }

      const updateData: {
        name?: string;
        objective?: string | null;
        startDate?: Date;
        endDate?: Date;
        spotDuration?: number;
        frequencyPerLoop?: number;
        estimatedPrice?: number | null;
      } = {};

      if ("name" in input) {
        if (typeof input.name !== "string" || !input.name.trim()) {
          throw new CampaignValidationError(
            "Le nom de la campagne est requis.",
          );
        }

        updateData.name = input.name.trim();
      }

      if ("objective" in input) {
        if (
          input.objective !== null &&
          typeof input.objective !== "string"
        ) {
          throw new CampaignValidationError(
            "L’objectif de la campagne est invalide.",
          );
        }

        updateData.objective =
          typeof input.objective === "string" &&
          input.objective.trim()
            ? input.objective.trim()
            : null;
      }

      const newStartDate =
        "startDate" in input
          ? parseDateOnly(input.startDate, "La date de début")
          : campaign.startDate;

      const newEndDate =
        "endDate" in input
          ? parseDateOnly(input.endDate, "La date de fin")
          : campaign.endDate;

      const newSpotDuration =
        "spotDuration" in input
          ? Number(input.spotDuration)
          : campaign.spotDuration;

      const newFrequencyPerLoop =
        "frequencyPerLoop" in input
          ? Number(input.frequencyPerLoop)
          : campaign.frequencyPerLoop;

      if (newEndDate <= newStartDate) {
        throw new CampaignValidationError(
          "La date de fin doit être postérieure à la date de début.",
        );
      }

      if (
        !Number.isInteger(newSpotDuration) ||
        newSpotDuration < 5 ||
        newSpotDuration > 60
      ) {
        throw new CampaignValidationError(
          "La durée du spot doit être comprise entre 5 et 60 secondes.",
        );
      }

      if (
        !Number.isInteger(newFrequencyPerLoop) ||
        newFrequencyPerLoop < 1 ||
        newFrequencyPerLoop > 10
      ) {
        throw new CampaignValidationError(
          "La fréquence par boucle doit être comprise entre 1 et 10.",
        );
      }

      const pricingChanged =
        dateOnly(newStartDate) !== dateOnly(campaign.startDate) ||
        dateOnly(newEndDate) !== dateOnly(campaign.endDate) ||
        newSpotDuration !== campaign.spotDuration ||
        newFrequencyPerLoop !== campaign.frequencyPerLoop;

      if ("startDate" in input) {
        updateData.startDate = newStartDate;
      }

      if ("endDate" in input) {
        updateData.endDate = newEndDate;
      }

      if ("spotDuration" in input) {
        updateData.spotDuration = newSpotDuration;
      }

      if ("frequencyPerLoop" in input) {
        updateData.frequencyPerLoop = newFrequencyPerLoop;
      }

      if (pricingChanged) {
        const screens = campaign.campaignScreens.map(
          (item) => item.screen,
        );

        if (screens.length === 0) {
          updateData.estimatedPrice = null;
        } else {
          const screenIds = screens.map((screen) => screen.id);
          const zoneIds = [
            ...new Set(
              screens
                .map((screen) => screen.zoneId)
                .filter((zoneId): zoneId is string =>
                  Boolean(zoneId),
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
            orderBy: {
              createdAt: "desc",
            },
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
            (newEndDate.getTime() - newStartDate.getTime()) /
              (24 * 60 * 60 * 1000),
          );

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

            totalPrice +=
              Number(rule.basePrice) *
              Number(rule.durationMultiplier) *
              Number(rule.frequencyMultiplier) *
              Number(rule.zoneMultiplier) *
              numberOfDays;
          }

          updateData.estimatedPrice =
            Math.round(totalPrice * 100) / 100;
        }

        if (
          newSpotDuration !== campaign.spotDuration ||
          newFrequencyPerLoop !== campaign.frequencyPerLoop
        ) {
          await tx.campaignScreen.updateMany({
            where: { campaignId: campaign.id },
            data: {
              reservedSeconds:
                newSpotDuration * newFrequencyPerLoop,
            },
          });
        }

        if (newSpotDuration !== campaign.spotDuration) {
          await tx.campaignMedia.updateMany({
            where: { campaignId: campaign.id },
            data: {
              durationSeconds: newSpotDuration,
            },
          });
        }
      }

      await tx.campaign.update({
        where: { id: campaign.id },
        data: updateData,
      });

      return tx.campaign.findFirst({
        where: {
          id: campaign.id,
          advertiserId: advertiser.id,
        },
        include: campaignInclude,
      });
    });

    if (!updatedCampaign) {
      return NextResponse.json(
        { error: "Campagne non trouvée." },
        { status: 404 },
      );
    }

    return NextResponse.json(updatedCampaign);
  } catch (error) {
    console.error("CAMPAIGN PATCH ERROR:", error);

    if (error instanceof CampaignNotFoundError) {
      return NextResponse.json(
        { error: error.message },
        { status: 404 },
      );
    }

    if (error instanceof CampaignValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Impossible de modifier cette campagne." },
      { status: 403 },
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: RouteContext,
) {
  try {
    const { advertiser } = await requireAdvertiser();
    const { id } = await params;

    const campaign = await prisma.campaign.findFirst({
      where: {
        id,
        advertiserId: advertiser.id,
      },
    });

    if (!campaign) {
      return NextResponse.json(
        { error: "Campagne non trouvée." },
        { status: 404 },
      );
    }

    if (campaign.status !== "DRAFT") {
      return NextResponse.json(
        {
          error:
            "Seules les campagnes en brouillon peuvent être supprimées.",
        },
        { status: 400 },
      );
    }

    await prisma.campaign.delete({
      where: { id: campaign.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("CAMPAIGN DELETE ERROR:", error);

    return NextResponse.json(
      { error: "Impossible de supprimer cette campagne." },
      { status: 403 },
    );
  }
}
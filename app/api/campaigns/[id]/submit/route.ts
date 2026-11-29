import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdvertiser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  assertCampaignCapacity,
  CapacityError,
  isSerializationConflict,
} from "@/lib/campaign-capacity";

class SubmitError extends Error {}
class NotFoundError extends Error {}

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(
  _req: Request,
  { params }: RouteContext,
) {
  try {
    const { advertiser } = await requireAdvertiser();
    const { id } = await params;

    const submittedCampaign = await prisma.$transaction(
      async (tx) => {
        const activeAdvertiser = await tx.advertiser.findFirst({
          where: {
            id: advertiser.id,
            status: "ACTIVE",
          },
          select: { id: true },
        });

        if (!activeAdvertiser) {
          throw new SubmitError(
            "Votre compte annonceur doit être actif pour soumettre une campagne.",
          );
        }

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
                    name: true,
                    screenCode: true,
                    zoneId: true,
                    inventoryLoopSeconds: true,
                  },
                },
              },
            },
            campaignMedia: {
              include: {
                media: {
                  select: {
                    id: true,
                    advertiserId: true,
                    status: true,
                  },
                },
              },
            },
          },
        });

        if (!campaign) {
          throw new NotFoundError("Campagne non trouvée.");
        }

        if (campaign.status !== "DRAFT") {
          throw new SubmitError(
            "Seuls les brouillons peuvent être soumis à examen.",
          );
        }

        if (campaign.endDate <= campaign.startDate) {
          throw new SubmitError(
            "La date de fin doit être postérieure à la date de début.",
          );
        }

        if (
          campaign.spotDuration < 5 ||
          campaign.spotDuration > 60
        ) {
          throw new SubmitError(
            "La durée du spot doit être comprise entre 5 et 60 secondes.",
          );
        }

        if (
          campaign.frequencyPerLoop < 1 ||
          campaign.frequencyPerLoop > 10
        ) {
          throw new SubmitError(
            "La fréquence par boucle doit être comprise entre 1 et 10.",
          );
        }

        const screens = campaign.campaignScreens.map(
          (item) => item.screen,
        );
        const mediaItems = campaign.campaignMedia.map(
          (item) => item.media,
        );

        if (screens.length === 0) {
          throw new SubmitError(
            "Ajoutez au moins un écran avant de soumettre la campagne.",
          );
        }

        if (mediaItems.length === 0) {
          throw new SubmitError(
            "Ajoutez au moins un média avant de soumettre la campagne.",
          );
        }

        const hasInvalidMedia = mediaItems.some(
          (media) =>
            media.advertiserId !== advertiser.id ||
            media.status !== "APPROVED",
        );

        if (hasInvalidMedia) {
          throw new SubmitError(
            "Un média n’appartient pas à votre compte ou n’est plus approuvé.",
          );
        }

        const requestedSeconds =
          campaign.spotDuration * campaign.frequencyPerLoop;

        await assertCampaignCapacity(tx, {
          screens,
          startDate: campaign.startDate,
          endDate: campaign.endDate,
          requestedSeconds,
          excludeCampaignId: campaign.id,
        });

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
          (campaign.endDate.getTime() -
            campaign.startDate.getTime()) /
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
            throw new SubmitError(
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

        const estimatedPrice =
          Math.round(totalPrice * 100) / 100;

        await tx.campaignScreen.updateMany({
          where: { campaignId: campaign.id },
          data: {
            status: "ACTIVE",
            reservedSeconds: requestedSeconds,
          },
        });

        await tx.campaignMedia.updateMany({
          where: { campaignId: campaign.id },
          data: {
            durationSeconds: campaign.spotDuration,
          },
        });

        return tx.campaign.update({
          where: { id: campaign.id },
          data: {
            status: "PENDING_REVIEW",
            estimatedPrice,
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    return NextResponse.json(submittedCampaign);
  } catch (error) {
    console.error("CAMPAIGN SUBMIT ERROR:", error);

    if (error instanceof NotFoundError) {
      return NextResponse.json(
        { error: error.message },
        { status: 404 },
      );
    }

    if (error instanceof CapacityError) {
      return NextResponse.json(
        { error: error.message },
        { status: 409 },
      );
    }

    if (error instanceof SubmitError) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    if (isSerializationConflict(error)) {
      return NextResponse.json(
        {
          error:
            "La disponibilité de l’écran vient de changer. Actualisez la page puis réessayez.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "Impossible de soumettre cette campagne." },
      { status: 500 },
    );
  }
}
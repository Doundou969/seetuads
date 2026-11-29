import { NextResponse } from "next/server";
import { requireAdvertiser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const RESERVING_STATUSES = [
  "PENDING_REVIEW",
  "AWAITING_PAYMENT",
  "SCHEDULED",
  "ACTIVE",
  "PAUSED",
] as const;

type Booking = {
  startDate: Date;
  endDate: Date;
  reservedSeconds: number;
};

function parseDateOnly(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date;
}

function getPeakOccupiedSeconds(
  rangeStart: Date,
  rangeEnd: Date,
  bookings: Booking[],
): number {
  const rangeStartMs = rangeStart.getTime();
  const rangeEndMs = rangeEnd.getTime();
  const events: Array<{ time: number; delta: number }> = [];

  for (const booking of bookings) {
    const startMs = Math.max(rangeStartMs, booking.startDate.getTime());
    const endMs = Math.min(rangeEndMs, booking.endDate.getTime());

    if (
      endMs <= startMs ||
      !Number.isInteger(booking.reservedSeconds) ||
      booking.reservedSeconds <= 0
    ) {
      continue;
    }

    events.push(
      { time: startMs, delta: booking.reservedSeconds },
      { time: endMs, delta: -booking.reservedSeconds },
    );
  }

  events.sort((a, b) => a.time - b.time);

  let usedSeconds = 0;
  let peakSeconds = 0;
  let index = 0;

  while (index < events.length) {
    const eventTime = events[index].time;
    let combinedDelta = 0;

    while (index < events.length && events[index].time === eventTime) {
      combinedDelta += events[index].delta;
      index += 1;
    }

    usedSeconds += combinedDelta;

    if (eventTime >= rangeStartMs && eventTime < rangeEndMs) {
      peakSeconds = Math.max(peakSeconds, usedSeconds);
    }
  }

  return peakSeconds;
}

export async function GET(req: Request) {
  try {
    const { advertiser } = await requireAdvertiser();
    const url = new URL(req.url);

    const startParam = url.searchParams.get("startDate");
    const endParam = url.searchParams.get("endDate");

    let rangeStart: Date | null = null;
    let rangeEnd: Date | null = null;

    if (startParam || endParam) {
      rangeStart = parseDateOnly(startParam);
      rangeEnd = parseDateOnly(endParam);

      if (!rangeStart || !rangeEnd || rangeEnd <= rangeStart) {
        return NextResponse.json(
          { error: "La période choisie est invalide." },
          { status: 400 },
        );
      }
    }

    const screens = await prisma.screen.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        location: true,
        zone: true,
      },
    });

    const [pricingRules, media, reservations] = await Promise.all([
      prisma.pricingRule.findMany({
        where: { active: true },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          zoneId: true,
          screenId: true,
          basePrice: true,
          durationMultiplier: true,
          frequencyMultiplier: true,
          zoneMultiplier: true,
        },
      }),

      prisma.media.findMany({
        where: {
          advertiserId: advertiser.id,
          status: "APPROVED",
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          fileType: true,
          mimeType: true,
          durationSeconds: true,
        },
      }),

      rangeStart && rangeEnd && screens.length > 0
        ? prisma.campaignScreen.findMany({
            where: {
              screenId: { in: screens.map((screen) => screen.id) },
              status: "ACTIVE",
              campaign: {
                status: { in: [...RESERVING_STATUSES] },
                startDate: { lt: rangeEnd },
                endDate: { gt: rangeStart },
              },
            },
            select: {
              screenId: true,
              campaign: {
                select: {
                  startDate: true,
                  endDate: true,
                  spotDuration: true,
                  frequencyPerLoop: true,
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const mappedScreens = screens.map((screen) => {
      const bookings: Booking[] =
        rangeStart && rangeEnd
          ? reservations
              .filter((item) => item.screenId === screen.id)
              .map((item) => ({
                startDate: item.campaign.startDate,
                endDate: item.campaign.endDate,
                reservedSeconds:
                  item.campaign.spotDuration *
                  item.campaign.frequencyPerLoop,
              }))
          : [];

      const reservedPeakSeconds =
        rangeStart && rangeEnd
          ? getPeakOccupiedSeconds(rangeStart, rangeEnd, bookings)
          : null;

      return {
        id: screen.id,
        screenCode: screen.screenCode,
        name: screen.name,
        status: screen.status,
        inventoryLoopSeconds: screen.inventoryLoopSeconds,
        reservedPeakSeconds,
        availableSeconds:
          reservedPeakSeconds === null
            ? null
            : Math.max(
                0,
                screen.inventoryLoopSeconds - reservedPeakSeconds,
              ),
        location: screen.location
          ? { name: screen.location.name }
          : null,
        zone: screen.zone
          ? {
              id: screen.zone.id,
              name: screen.zone.name,
            }
          : null,
      };
    });

    return NextResponse.json({
      screens: mappedScreens,
      pricingRules: pricingRules.map((rule) => ({
        id: rule.id,
        zoneId: rule.zoneId,
        screenId: rule.screenId,
        basePrice: Number(rule.basePrice),
        durationMultiplier: Number(rule.durationMultiplier),
        frequencyMultiplier: Number(rule.frequencyMultiplier),
        zoneMultiplier: Number(rule.zoneMultiplier),
      })),
      media: media.map((item) => ({
        id: item.id,
        name: item.name,
        fileType: item.fileType,
        mimeType: item.mimeType,
        durationSeconds: item.durationSeconds,
      })),
    });
  } catch (error) {
    console.error("CAMPAIGN OPTIONS GET ERROR:", error);

    return NextResponse.json(
      { error: "Impossible de récupérer les options de campagne." },
      { status: 403 },
    );
  }
}
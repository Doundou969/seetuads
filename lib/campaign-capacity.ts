import type { Prisma } from "@prisma/client";

export class CapacityError extends Error {}

export interface CapacityScreen {
  id: string;
  screenCode: string;
  name: string | null;
  inventoryLoopSeconds: number;
}

interface CapacityBooking {
  startDate: Date;
  endDate: Date;
  reservedSeconds: number;
}

const CAPACITY_HOLD_STATUSES = [
  "PENDING_REVIEW",
  "AWAITING_PAYMENT",
  "SCHEDULED",
  "ACTIVE",
  "PAUSED",
] as const;

export function getPeakReservedSeconds({
  requestedStart,
  requestedEnd,
  requestedSeconds,
  bookings,
}: {
  requestedStart: Date;
  requestedEnd: Date;
  requestedSeconds: number;
  bookings: CapacityBooking[];
}): number {
  const requestStartMs = requestedStart.getTime();
  const requestEndMs = requestedEnd.getTime();

  if (
    !Number.isFinite(requestStartMs) ||
    !Number.isFinite(requestEndMs) ||
    requestEndMs <= requestStartMs ||
    !Number.isInteger(requestedSeconds) ||
    requestedSeconds <= 0
  ) {
    return Number.POSITIVE_INFINITY;
  }

  const events: Array<{ time: number; delta: number }> = [];

  function addInterval(start: Date, end: Date, seconds: number) {
    const startMs = Math.max(requestStartMs, start.getTime());
    const endMs = Math.min(requestEndMs, end.getTime());

    if (
      !Number.isFinite(startMs) ||
      !Number.isFinite(endMs) ||
      endMs <= startMs ||
      !Number.isInteger(seconds) ||
      seconds <= 0
    ) {
      return;
    }

    events.push(
      { time: startMs, delta: seconds },
      { time: endMs, delta: -seconds },
    );
  }

  addInterval(requestedStart, requestedEnd, requestedSeconds);

  for (const booking of bookings) {
    addInterval(
      booking.startDate,
      booking.endDate,
      booking.reservedSeconds,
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

    if (eventTime >= requestStartMs && eventTime < requestEndMs) {
      peakSeconds = Math.max(peakSeconds, usedSeconds);
    }
  }

  return peakSeconds;
}

export async function assertCampaignCapacity(
  tx: Prisma.TransactionClient,
  {
    screens,
    startDate,
    endDate,
    requestedSeconds,
    excludeCampaignId,
  }: {
    screens: CapacityScreen[];
    startDate: Date;
    endDate: Date;
    requestedSeconds: number;
    excludeCampaignId?: string;
  },
): Promise<void> {
  if (screens.length === 0) {
    throw new CapacityError("Sélectionnez au moins un écran.");
  }

  if (!Number.isInteger(requestedSeconds) || requestedSeconds <= 0) {
    throw new CapacityError(
      "La consommation de la campagne est invalide.",
    );
  }

  const screenIds = screens.map((screen) => screen.id);

  const existingCampaignScreens = await tx.campaignScreen.findMany({
    where: {
      screenId: { in: screenIds },
      status: "ACTIVE",
      campaign: {
        ...(excludeCampaignId
          ? { id: { not: excludeCampaignId } }
          : {}),
        status: { in: [...CAPACITY_HOLD_STATUSES] },
        startDate: { lt: endDate },
        endDate: { gt: startDate },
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
  });

  for (const screen of screens) {
    const capacity = screen.inventoryLoopSeconds;

    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new CapacityError(
        `La capacité de l’écran ${screen.screenCode} est invalide.`,
      );
    }

    const bookings = existingCampaignScreens
      .filter((item) => item.screenId === screen.id)
      .map((item) => ({
        startDate: item.campaign.startDate,
        endDate: item.campaign.endDate,
        reservedSeconds:
          item.campaign.spotDuration *
          item.campaign.frequencyPerLoop,
      }));

    const peakSeconds = getPeakReservedSeconds({
      requestedStart: startDate,
      requestedEnd: endDate,
      requestedSeconds,
      bookings,
    });

    if (peakSeconds > capacity) {
      const screenName = screen.name?.trim() || screen.screenCode;

      throw new CapacityError(
        `Capacité insuffisante sur l’écran ${screenName} (${screen.screenCode}) : ` +
          `${peakSeconds} s seraient utilisées simultanément sur ${capacity} s disponibles par boucle.`,
      );
    }
  }
}

export function isSerializationConflict(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2034"
  );
}
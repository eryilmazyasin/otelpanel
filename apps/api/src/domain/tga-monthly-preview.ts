import type { CompletedStay, TgaMonthlyPreviewBlocker, TgaMonthlyReportInput } from "@otelpanel/contracts";

export type TgaPreviewRoomRow = { id: string; bookingId: string; startedOn: string; endedOn: string | null };
export type TgaPreviewGuestRow = { id: string; bookingId: string; bookingGuestId: string; actualStaySegmentId: string; nationalityCode: string | null; startedOn: string; endedOn: string | null };
export type TgaPreviewProperty = { facilityId: string | null; provinceCode: string | null; districtCode: string | null; officialRoomCount: number | null; officialBedCount: number | null; isEnabled: boolean };

const day = (value: string) => Date.parse(`${value}T00:00:00Z`);
const nextMonth = (month: string) => { const value = new Date(day(`${month}-01`)); value.setUTCMonth(value.getUTCMonth() + 1); return value.toISOString().slice(0, 10); };
const overlap = (startedOn: string, endedOn: string | null, month: string) => startedOn < nextMonth(month) && (endedOn === null || endedOn > `${month}-01`);
const blocker = (code: TgaMonthlyPreviewBlocker["code"], message: string, bookingId?: string): TgaMonthlyPreviewBlocker => ({ code, message, ...(bookingId ? { bookingId } : {}) });

export type TgaPreviewAssembly = {
  stays: TgaMonthlyReportInput["stays"];
  blockers: TgaMonthlyPreviewBlocker[];
  sourceSummary: { completedStayCount: number; roomSegmentCount: number; guestSegmentCount: number };
};

export const assembleTgaMonthlyStays = (month: string, roomRows: TgaPreviewRoomRow[], guestRows: TgaPreviewGuestRow[]): TgaPreviewAssembly => {
  const bookingIds = new Set([...roomRows, ...guestRows].map((row) => row.bookingId));
  const blockers: TgaMonthlyPreviewBlocker[] = [];
  const stays: CompletedStay[] = [];

  for (const bookingId of bookingIds) {
    const rooms = roomRows.filter((row) => row.bookingId === bookingId);
    const guests = guestRows.filter((row) => row.bookingId === bookingId);
    let invalid = false;
    for (const guest of [...guests].sort((left, right) => left.startedOn.localeCompare(right.startedOn))) {
      if (!guest.nationalityCode || !/^[A-Z]{3}$/.test(guest.nationalityCode)) {
        blockers.push(blocker("INVALID_NATIONALITY", "TGA için misafir ülke kodu eksik veya geçersiz.", bookingId));
        invalid = true;
      }
      if (guest.endedOn === null) blockers.push(blocker("OPEN_GUEST_SEGMENT", "Fiilî misafir segmenti henüz kapanmamış.", bookingId));
    }
    for (const room of rooms) if (room.endedOn === null) blockers.push(blocker("OPEN_ROOM_SEGMENT", "Fiilî oda segmenti henüz kapanmamış.", bookingId));
    if (invalid || rooms.some((room) => room.endedOn === null) || guests.some((guest) => guest.endedOn === null) || rooms.length === 0) continue;

    const arrivals = new Map<string, { isoCode: string; arrivedOn: string }>();
    for (const guest of guests) {
      if (!arrivals.has(guest.bookingGuestId)) arrivals.set(guest.bookingGuestId, { isoCode: guest.nationalityCode!, arrivedOn: guest.startedOn });
    }
    // Same-day check-in/out creates an arrival but no sellable room night.
    const roomSegments = rooms.filter((room) => room.endedOn !== room.startedOn && overlap(room.startedOn, room.endedOn, month)).map((room) => {
      const allocations = new Map<string, Record<string, number>>();
      for (let cursor = day(`${month}-01`); cursor < day(nextMonth(month)); cursor += 86_400_000) {
        const date = new Date(cursor).toISOString().slice(0, 10);
        if (date < room.startedOn || date >= room.endedOn!) continue;
        const countries = new Set(guests.filter((guest) => guest.actualStaySegmentId === room.id && guest.startedOn <= date && guest.endedOn! > date).map((guest) => guest.nationalityCode!));
        if (countries.size === 0) blockers.push(blocker("MISSING_ROOM_NIGHT_COUNTRY", "Oda-gece için ülke tahsisi bulunamadı.", bookingId));
        if (countries.size > 1) blockers.push(blocker("AMBIGUOUS_ROOM_NIGHT_COUNTRY", "Oda-gece birden fazla ülkeye bağlanıyor.", bookingId));
        if (countries.size === 1) { const iso = [...countries][0]!; const byDate = allocations.get(iso) ?? {}; byDate[date] = 1; allocations.set(iso, byDate); }
      }
      return { roomStaySegmentId: room.id, startedOn: room.startedOn, endedOn: room.endedOn!, roomNightAllocations: [...allocations].map(([isoCode, roomNightsByDate]) => ({ isoCode, roomNightsByDate })) };
    });
    const guestNightSegments = guests.filter((guest) => guest.endedOn !== guest.startedOn && overlap(guest.startedOn, guest.endedOn, month)).map((guest) => ({ guestStayId: guest.bookingGuestId, roomStaySegmentId: guest.actualStaySegmentId, isoCode: guest.nationalityCode!, startedOn: guest.startedOn, endedOn: guest.endedOn! }));
    const completedOn = [...rooms.map((room) => room.endedOn!), ...guests.map((guest) => guest.endedOn!)].sort().at(-1)!;
    if (roomSegments.length > 0 && roomSegments.every((room) => room.roomNightAllocations.length > 0)) stays.push({ stayId: bookingId, completedOn, guestArrivals: [...arrivals].map(([guestStayId, value]) => ({ guestStayId, ...value })), guestNightSegments, roomStaySegments: roomSegments });
    else if (rooms.every((room) => room.endedOn === room.startedOn)) stays.push({ stayId: bookingId, completedOn, guestArrivals: [...arrivals].map(([guestStayId, value]) => ({ guestStayId, ...value })), guestNightSegments: [], roomStaySegments: [] });
  }
  return { stays, blockers, sourceSummary: { completedStayCount: stays.length, roomSegmentCount: roomRows.length, guestSegmentCount: guestRows.length } };
};

export const getTgaConfigBlockers = (property: TgaPreviewProperty | undefined): TgaMonthlyPreviewBlocker[] => {
  if (!property) return [blocker("TGA_CONFIG_MISSING", "TGA ayarları bulunamadı.")];
  if (!property.isEnabled) return [blocker("TGA_CONFIG_DISABLED", "TGA raporlaması etkin değil.")];
  if (!property.facilityId || !property.provinceCode || !property.districtCode || property.officialRoomCount === null || property.officialBedCount === null) return [blocker("TGA_CONFIG_MISSING", "TGA için resmî tesis bilgileri eksik.")];
  return [];
};

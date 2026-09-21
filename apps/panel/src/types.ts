import type { BookingSource, BookingStatus, CancellationReason, HousekeepingStatus, Role, SessionContext } from "@otelpanel/contracts";

export type ApiEnvelope<T> = { data: T; meta: { requestId: string } };

export type Room = {
  id: string;
  name: string;
  floor: string | null;
  roomTypeId: string;
  roomTypeName: string;
  capacityAdults: number;
  capacityChildren: number;
  defaultNightlyRateMinor: string;
  isActive: boolean;
  housekeepingStatus: HousekeepingStatus | null;
  housekeepingNote: string | null;
  housekeepingUpdatedAt: string | null;
  housekeepingChangedByName: string | null;
};

export type BookingRoom = {
  id: string;
  roomId: string;
  roomName: string;
  roomTypeName?: string;
  checkIn: string;
  checkOut: string;
  nightlyRateMinor: string;
  baseNightlyRateMinor: string;
  rateSource: "room_type_default" | "seasonal_rate" | "manual_override" | "legacy";
  occupancyStatus: BookingStatus;
};

export type BookingGuest = {
  id: string;
  customerId: string;
  roomId: string;
  isPrimary: boolean;
  occupancyType: "adult" | "child";
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  identityType: "national_id" | "passport" | "other" | null;
  hasIdentityNumber: boolean;
};

export type Booking = {
  id: string;
  confirmationCode: string;
  status: BookingStatus;
  currency: string;
  source: BookingSource;
  notes: string | null;
  isImportantNote: boolean;
  cancellationReason: CancellationReason | null;
  cancellationNote: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  version: number;
  primaryGuest: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    identityType: "national_id" | "passport" | "other" | null;
    hasIdentityNumber: boolean;
  } | null;
  guests: BookingGuest[];
  rooms: BookingRoom[];
  folioId: string | null;
};

export type FolioEntry = {
  id: string;
  type: "room_charge" | "extra" | "discount" | "payment" | "refund" | "reversal";
  amountMinor: string;
  description: string;
  category: "room" | "minibar" | "restaurant" | "other" | null;
  paymentMethod: "cash" | "credit_card" | "bank_transfer" | "other" | null;
  reversesEntryId: string | null;
  isReversed: boolean;
  createdByName: string;
  createdAt: string;
};

export type Folio = {
  id: string;
  currency: string;
  timezone: string;
  isClosed: boolean;
  balanceMinor: string;
  refundableMinor: string;
  entries: FolioEntry[];
};

export type AuthState = {
  session: SessionContext | null;
  isBootstrapping: boolean;
  setSession: (session: SessionContext | null) => void;
  setBootstrapping: (value: boolean) => void;
};

export type CalendarSelection = { roomId: string; checkIn: string } | null;
export type CalendarView = "tape" | "rooms";

export type CalendarUiState = {
  fromIso: string;
  view: CalendarView;
  roomStatusFilter: "all" | "occupied" | "arriving" | "available" | "attention";
  roomSearch: string;
  setFromIso: (fromIso: string) => void;
  setView: (view: CalendarView) => void;
  setRoomStatusFilter: (roomStatusFilter: CalendarUiState["roomStatusFilter"]) => void;
  setRoomSearch: (roomSearch: string) => void;
};

export type ReservationDrawerProps = {
  booking: Booking | null;
  selection: CalendarSelection;
  rooms: Room[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export type FolioPanelProps = { folioId: string; bookingId: string; bookingStatus: BookingStatus };
export type RoleLabelMap = Record<Role, string>;

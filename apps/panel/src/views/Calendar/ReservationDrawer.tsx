import { zodResolver } from "@hookform/resolvers/zod";
import * as Popover from "@radix-ui/react-popover";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { tr } from "date-fns/locale";
import { ArrowRightLeft, BedDouble, CalendarMinus, CalendarPlus, ChevronDown, CircleAlert, ExternalLink, Mail, MessageCircle, MoreHorizontal, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";

import { getBusinessDate } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { CollapsibleSection } from "../../components/ui/CollapsibleSection.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { IdentityInput } from "../../components/ui/IdentityInput.js";
import { IdentityReveal } from "../../components/ui/IdentityReveal.js";
import { MoneyInput } from "../../components/ui/MoneyInput.js";
import { Select } from "../../components/ui/Select.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { ApiClientError, apiRequest } from "../../lib/api.js";
import { bookingSourceOptions, getBookingSourceLabel } from "../../lib/bookingSource.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Folio, ReservationDrawerProps } from "../../types.js";
import { CustomerCombobox } from "../Customers/CustomerCombobox.js";
import type { CustomerSuggestion } from "../Customers/Customers.types.js";
import type { BookingActionInput, ReservationFormValues } from "./Calendar.types.js";
import { BookingHistoryPanel } from "./BookingHistoryPanel.js";
import { BookingStayEditor } from "./BookingStayEditor.js";
import { CancellationDialog } from "./CancellationDialog.js";
import { CheckoutConfirmationDialog } from "./CheckoutConfirmationDialog.js";
import { FolioPanel } from "./FolioPanel.js";
import { NoShowDialog } from "./NoShowDialog.js";
import { RoomMoveDialog } from "./RoomMoveDialog.js";
import type { RoomMoveInput } from "./RoomMoveDialog.types.js";
import { StayExtensionDialog } from "./StayExtensionDialog.js";
import type { StayExtensionRoomInput } from "./StayExtensionDialog.types.js";
import { StayShorteningDialog } from "./StayShorteningDialog.js";
import type { StayShorteningInput } from "./StayShorteningDialog.types.js";
import { cancelledBookingStyles } from "./bookingStatusStyles.js";
import { getBookingArrivalAttention } from "./bookingArrival.js";
import { cancellationReasonLabels } from "./cancellationReason.js";
import { getFolioBalanceSummary } from "./folioBalance.js";
import type { AvailableRoom } from "./RoomMoveDialog.types.js";
import { reservationFormSchema } from "./reservationForm.js";
import { getReservationRoomOptions, hasValidReservationDates, isReservationRoomVerified, reservationAvailabilityQueryKey } from "./reservationAvailability.js";
import { getReservationShareLinks } from "./reservationShare.js";

const statusLabels = {
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
} as const;

const formatStayDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy, EEE", { locale: tr });

export function ReservationDrawer({ booking, selection, rooms, open, onOpenChange }: ReservationDrawerProps) {
  const session = useAuthStore((state) => state.session);
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const [isEditingStay, setIsEditingStay] = useState(false);
  const [isStayEditorDirty, setIsStayEditorDirty] = useState(false);
  const [cancellationDialogOpen, setCancellationDialogOpen] = useState(false);
  const [noShowDialogOpen, setNoShowDialogOpen] = useState(false);
  const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [checkoutDialogAction, setCheckoutDialogAction] = useState<"check-in" | "check-out">("check-out");
  const [stayExtensionDialogOpen, setStayExtensionDialogOpen] = useState(false);
  const [roomMoveDialogOpen, setRoomMoveDialogOpen] = useState(false);
  const [stayShorteningDialogOpen, setStayShorteningDialogOpen] = useState(false);
  const [stayActionsMenuOpen, setStayActionsMenuOpen] = useState(false);
  const [shareActionsMenuOpen, setShareActionsMenuOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSuggestion | null>(null);
  const [selectedAdditionalCustomers, setSelectedAdditionalCustomers] = useState<Record<string, CustomerSuggestion>>({});
  const [roomAvailabilityWarnings, setRoomAvailabilityWarnings] = useState<Record<number, string>>({});
  const today = format(new Date(), "yyyy-MM-dd");
  const businessDate = session
    ? getBusinessDate(new Date(), session.property.timezone, session.property.businessDayCutoff)
    : today;
  const form = useForm<ReservationFormValues>({
    resolver: zodResolver(reservationFormSchema),
    defaultValues: {
      source: "direct",
      customerId: "",
      primaryRoomId: "",
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      identityType: "national_id",
      identityNumber: "",
      additionalGuests: [],
      notes: "",
      isImportantNote: false,
      rooms: [{ roomId: "", checkIn: today, checkOut: format(addDays(new Date(), 1), "yyyy-MM-dd"), nightlyRate: 0 }],
    },
  });
  const fields = useFieldArray({ control: form.control, name: "rooms" });
  const watchedRooms = useWatch({ control: form.control, name: "rooms" });
  const [rateOverrides, setRateOverrides] = useState<Record<number, boolean>>({});
  const [suggestedRates, setSuggestedRates] = useState<Record<number, string>>({});
  const requestedQuoteKeys = useRef<Record<number, string>>({});
  const quoteRequestVersion = useRef(0);
  const guestFields = useFieldArray({ control: form.control, name: "additionalGuests" });
  const isCreateDirty = form.formState.isDirty;
  const defaultRoomId = selection?.roomId ?? "";
  const defaultNightlyRate = Number(rooms.find((room) => room.id === defaultRoomId)?.defaultNightlyRateMinor ?? 0) / 100;
  const folioQuery = useQuery({
    queryKey: ["folio", booking?.folioId],
    queryFn: () => apiRequest<Folio>(`/folios/${booking?.folioId}`),
    enabled: Boolean(booking?.folioId),
  });
  const reservationAvailabilityQueries = useQueries({
    queries: watchedRooms.map((room) => {
      const hasValidDates = hasValidReservationDates(room.checkIn, room.checkOut);
      const propertyId = session?.property.id ?? "";
      return {
        queryKey: reservationAvailabilityQueryKey(propertyId, room.checkIn, room.checkOut),
        queryFn: () => apiRequest<AvailableRoom[]>(`/rooms/availability?${new URLSearchParams({ propertyId, from: room.checkIn, to: room.checkOut }).toString()}`),
        enabled: !booking && open && Boolean(propertyId) && hasValidDates,
      };
    }),
  });

  useEffect(() => {
    if (!open || booking) return;
    const checkIn = selection?.checkIn ?? today;
    form.reset({
      source: "direct",
      customerId: "",
      primaryRoomId: defaultRoomId,
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      identityType: "national_id",
      identityNumber: "",
      additionalGuests: [],
      notes: "",
      isImportantNote: false,
      rooms: [{
        roomId: defaultRoomId,
        checkIn,
        checkOut: format(addDays(new Date(`${checkIn}T12:00:00`), 1), "yyyy-MM-dd"),
        nightlyRate: defaultNightlyRate,
      }],
    });
    setSelectedCustomer(null);
    setSelectedAdditionalCustomers({});
    setRateOverrides({});
    setSuggestedRates({});
    setRoomAvailabilityWarnings({});
    requestedQuoteKeys.current = {};
  }, [booking, defaultNightlyRate, defaultRoomId, form, open, selection, today]);

  useEffect(() => {
    if (!open || booking) return;
    watchedRooms.forEach((room, index) => {
      const availabilityQuery = reservationAvailabilityQueries[index];
      if (!room.roomId || !hasValidReservationDates(room.checkIn, room.checkOut) || !availabilityQuery?.isSuccess) return;
      if (isReservationRoomVerified(room.roomId, availabilityQuery.data)) return;

      quoteRequestVersion.current += 1;
      form.setValue(`rooms.${index}.roomId`, "", { shouldDirty: true, shouldValidate: true });
      form.setValue(`rooms.${index}.nightlyRate`, 0, { shouldDirty: true, shouldValidate: true });
      setRateOverrides((current) => {
        const next = { ...current };
        delete next[index];
        return next;
      });
      setSuggestedRates((current) => {
        const next = { ...current };
        delete next[index];
        return next;
      });
      delete requestedQuoteKeys.current[index];
      setRoomAvailabilityWarnings((current) => ({ ...current, [index]: "Seçilen oda bu tarihlerde artık müsait değil; lütfen başka bir oda seçin." }));
    });
  }, [booking, form, open, reservationAvailabilityQueries, watchedRooms]);

  useEffect(() => {
    if (!open || booking || !session?.property.id) return;
    const version = quoteRequestVersion.current + 1;
    quoteRequestVersion.current = version;
    void Promise.all(watchedRooms.map(async (room, index) => {
      if (!room.roomId || !room.checkIn || !room.checkOut || room.checkOut <= room.checkIn || rateOverrides[index]) return;
      const key = `${room.roomId}:${room.checkIn}:${room.checkOut}`;
      if (requestedQuoteKeys.current[index] === key) return;
      requestedQuoteKeys.current[index] = key;
      const params = new URLSearchParams({ propertyId: session.property.id, roomId: room.roomId, from: room.checkIn, to: room.checkOut });
      const quote = await apiRequest<{ nightlyRateMinor: string }>(`/seasonal-rates/quote?${params.toString()}`);
      if (quoteRequestVersion.current !== version || rateOverrides[index]) return;
      setSuggestedRates((current) => ({ ...current, [index]: quote.nightlyRateMinor }));
      form.setValue(`rooms.${index}.nightlyRate`, Number(quote.nightlyRateMinor) / 100, { shouldDirty: true, shouldValidate: true });
    })).catch(() => undefined);
  }, [booking, form, open, rateOverrides, session?.property.id, watchedRooms]);

  const closeSafely = async (nextOpen: boolean) => {
    if (!nextOpen && isCreateDirty && !booking && !await confirm({
      title: "Yeni rezervasyondan çık",
      description: "Kaydedilmemiş rezervasyon bilgileri silinecektir.",
      confirmLabel: "Değişiklikleri sil",
      variant: "danger",
    })) return;
    onOpenChange(nextOpen);
  };
  const closeExistingSafely = async (nextOpen: boolean) => {
    if (!nextOpen && isEditingStay && isStayEditorDirty && !await confirm({
      title: "Düzenlemeden çık",
      description: "Rezervasyondaki kaydedilmemiş değişiklikler silinecektir.",
      confirmLabel: "Değişiklikleri sil",
      variant: "danger",
    })) return;
    if (!nextOpen) {
      setIsEditingStay(false);
      setIsStayEditorDirty(false);
    }
    onOpenChange(nextOpen);
  };

  const createMutation = useMutation({
    mutationFn: (values: ReservationFormValues) => apiRequest("/bookings", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        propertyId: session?.property.id,
        currency: session?.property.currency,
        source: values.source ?? "direct",
        notes: values.notes || undefined,
        isImportantNote: values.isImportantNote,
        primaryGuest: {
          customerId: values.customerId || undefined,
          roomId: values.primaryRoomId,
          occupancyType: "adult",
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email || undefined,
          phone: values.phone || undefined,
          identityType: values.identityNumber ? values.identityType : undefined,
          identityNumber: values.identityNumber || undefined,
        },
        additionalGuests: values.additionalGuests.map((guest) => ({
          customerId: guest.customerId || undefined,
          roomId: guest.roomId,
          occupancyType: guest.occupancyType,
          firstName: guest.firstName,
          lastName: guest.lastName,
          email: guest.email || undefined,
          phone: guest.phone || undefined,
          identityType: guest.identityNumber ? guest.identityType : undefined,
          identityNumber: guest.identityNumber || undefined,
        })),
        rooms: values.rooms.map((room) => ({
          roomId: room.roomId,
          checkIn: room.checkIn,
          checkOut: room.checkOut,
          nightlyRateMinor: Math.round(Number(room.nightlyRate) * 100).toString(),
        })),
      }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booking-operations"] }),
        queryClient.invalidateQueries({ queryKey: ["open-balances"] }),
        queryClient.invalidateQueries({ queryKey: ["source-performance"] }),
      ]);
      form.reset();
      setSelectedCustomer(null);
      setSelectedAdditionalCustomers({});
      onOpenChange(false);
    },
    onError: (error) => {
      if (error instanceof ApiClientError && error.status === 409 && session?.property.id) {
        void queryClient.refetchQueries({ queryKey: ["reservation-room-availability", session.property.id], type: "active" });
      }
    },
  });

  const actionMutation = useMutation({
    mutationFn: (input: BookingActionInput) => apiRequest(`/bookings/${booking?.id}/${input.action}`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        version: booking?.version,
        ...(input.action === "cancel" ? {
          cancellationReason: input.cancellationReason,
          cancellationNote: input.cancellationNote,
        } : {}),
        ...((input.action === "cancel" || input.action === "no-show") ? {
          folioDisposition: input.folioDisposition,
        } : {}),
      }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booking-operations"] }),
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["open-balances"] }),
        queryClient.invalidateQueries({ queryKey: ["source-performance"] }),
      ]);
      setCancellationDialogOpen(false);
      setNoShowDialogOpen(false);
      setCheckoutDialogOpen(false);
      onOpenChange(false);
    },
  });

  const stayExtensionMutation = useMutation({
    mutationFn: (extensionRooms: StayExtensionRoomInput[]) => apiRequest(`/bookings/${booking?.id}/extend`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ version: booking?.version, rooms: extensionRooms }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booking-operations"] }),
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["folio", booking?.folioId] }),
        queryClient.invalidateQueries({ queryKey: ["open-balances"] }),
        queryClient.invalidateQueries({ queryKey: ["source-performance"] }),
      ]);
      setStayExtensionDialogOpen(false);
      onOpenChange(false);
    },
  });

  const roomMoveMutation = useMutation({
    mutationFn: (input: RoomMoveInput) => apiRequest(`/bookings/${booking?.id}/move-room`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ version: booking?.version, ...input }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booking-operations"] }),
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["open-balances"] }),
        queryClient.invalidateQueries({ queryKey: ["source-performance"] }),
      ]);
      setRoomMoveDialogOpen(false);
      onOpenChange(false);
    },
  });

  const stayShorteningMutation = useMutation({
    mutationFn: (input: StayShorteningInput) => apiRequest(`/bookings/${booking?.id}/shorten`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ version: booking?.version, ...input }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booking-operations"] }),
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["folio", booking?.folioId] }),
        queryClient.invalidateQueries({ queryKey: ["open-balances"] }),
        queryClient.invalidateQueries({ queryKey: ["source-performance"] }),
      ]);
      setStayShorteningDialogOpen(false);
      onOpenChange(false);
    },
  });

  const selectedRoomIds = form.watch("rooms").map((room) => room.roomId);
  const selectedRooms = rooms.filter((room) => selectedRoomIds.includes(room.id));
  const availabilityBlocksSave = watchedRooms.some((room, index) => {
    const availabilityQuery = reservationAvailabilityQueries[index];
    if (!hasValidReservationDates(room.checkIn, room.checkOut)) return false;
    if (!availabilityQuery || availabilityQuery.isPending || availabilityQuery.isFetching || availabilityQuery.isError || !availabilityQuery.isSuccess) return true;
    if (!room.roomId) return false;
    return !isReservationRoomVerified(room.roomId, availabilityQuery.data);
  });
  const additionalGuests = form.watch("additionalGuests");
  const primaryRoomId = form.watch("primaryRoomId");
  const roomOccupancies = selectedRooms.map((room) => {
    const adultCount = (primaryRoomId === room.id ? 1 : 0)
      + additionalGuests.filter((guest) => guest.roomId === room.id && guest.occupancyType === "adult").length;
    const childCount = additionalGuests.filter((guest) => guest.roomId === room.id && guest.occupancyType === "child").length;
    return { room, adultCount, childCount };
  });
  const allSelectedRoomsFull = roomOccupancies.every(({ room, adultCount, childCount }) => (
    adultCount >= room.capacityAdults && childCount >= room.capacityChildren
  ));

  useEffect(() => {
    if (booking) return;
    if (selectedRooms.length === 0) {
      if (primaryRoomId) form.setValue("primaryRoomId", "");
      additionalGuests.forEach((guest, index) => {
        if (guest.roomId) form.setValue(`additionalGuests.${index}.roomId`, "");
      });
      return;
    }
    if (!selectedRoomIds.includes(primaryRoomId)) {
      form.setValue("primaryRoomId", selectedRooms[0]?.id ?? "");
    }
    additionalGuests.forEach((guest, index) => {
      if (!selectedRoomIds.includes(guest.roomId)) {
        form.setValue(`additionalGuests.${index}.roomId`, selectedRooms[0]?.id ?? "");
      }
    });
  }, [additionalGuests, booking, form, primaryRoomId, selectedRoomIds, selectedRooms]);

  if (booking) {
    const arrivalAttention = getBookingArrivalAttention(booking, businessDate);
    const hasFutureArrival = booking.rooms.some((room) => room.checkIn > businessDate);
    const guestsWithoutIdentity = booking.guests.filter((guest) => !guest.hasIdentityNumber);
    const checkInBlocked = hasFutureArrival || guestsWithoutIdentity.length > 0;
    const isEarlyCheckout = booking.rooms.some((room) => room.occupancyStatus === "checked_in" && room.checkOut > businessDate);
    const folioSummary = getFolioBalanceSummary(folioQuery.data?.balanceMinor ?? null, booking.currency);
    const shareLinks = session ? getReservationShareLinks({
      propertyName: session.property.name,
      primaryGuestName: booking.primaryGuest ? `${booking.primaryGuest.firstName} ${booking.primaryGuest.lastName}` : booking.confirmationCode,
      confirmationCode: booking.confirmationCode,
      status: booking.status,
      primaryGuestEmail: booking.primaryGuest?.email,
      rooms: booking.rooms,
    }) : null;
    const checkout = () => {
      actionMutation.reset();
      setCheckoutDialogAction("check-out");
      setCheckoutDialogOpen(true);
    };
    const checkIn = () => {
      actionMutation.reset();
      setCheckoutDialogAction("check-in");
      setCheckoutDialogOpen(true);
    };

    return (<>
      <Drawer
        title={booking.primaryGuest ? `${booking.primaryGuest.firstName} ${booking.primaryGuest.lastName}` : booking.confirmationCode}
        description={`${booking.confirmationCode} · ${statusLabels[booking.status]} · ${getBookingSourceLabel(booking.source)}`}
        headerActions={shareLinks ? <Popover.Root open={shareActionsMenuOpen} onOpenChange={setShareActionsMenuOpen}>
          <Popover.Trigger asChild><Button size="sm" className="size-9 p-0" variant="ghost" aria-label="Rezervasyonun diğer işlemleri" title="Diğer işlemler"><MoreHorizontal size={18} /></Button></Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={6} collisionPadding={8} className="z-[80] w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl focus:outline-none" role="menu">
              <button type="button" role="menuitem" onClick={() => { setShareActionsMenuOpen(false); window.open(`/reservations/${booking.id}/confirmation`, "_blank", "noopener,noreferrer"); }} className="focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"><ExternalLink size={16} className="text-slate-400" /><span>Rezervasyon belgesini aç</span></button>
              <a href={shareLinks.whatsappUrl} target="_blank" rel="noreferrer" role="menuitem" onClick={() => setShareActionsMenuOpen(false)} className="focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"><MessageCircle size={16} className="text-slate-400" /><span>WhatsApp ile paylaş</span></a>
              <a href={shareLinks.emailUrl} role="menuitem" onClick={() => setShareActionsMenuOpen(false)} className="focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"><Mail size={16} className="text-slate-400" /><span>E-posta ile paylaş</span></a>
              <Popover.Arrow className="fill-white" />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root> : undefined}
        open={open}
        onOpenChange={closeExistingSafely}
      >
        {isEditingStay ? <BookingStayEditor booking={booking} rooms={rooms} onCancel={() => setIsEditingStay(false)} onDirtyChange={setIsStayEditorDirty} onSaved={() => { setIsEditingStay(false); onOpenChange(false); }} /> : <>
        <div className="space-y-2">
          {booking.rooms.map((room) => (
            <div key={room.id} className="grid grid-cols-2 items-center gap-x-4 gap-y-2 rounded-lg border border-slate-200 px-3 py-2.5 sm:grid-cols-[minmax(64px,0.55fr)_minmax(120px,1fr)_minmax(120px,1fr)_auto]">
              <div><p className="m-0 text-[11px] text-slate-400">Oda</p><p className="mb-0 mt-0.5 text-sm font-semibold text-slate-900">{room.roomName}{booking.status === "checked_in" && room.occupancyStatus === "checked_out" && <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">Önceki oda</span>}</p></div>
              <dl className="contents text-xs">
                <div><dt className="text-[11px] text-slate-400">Giriş</dt><dd className="m-0 mt-0.5 whitespace-nowrap font-medium text-slate-700">{formatStayDate(room.checkIn)}</dd></div>
                <div><dt className="text-[11px] text-slate-400">Çıkış</dt><dd className="m-0 mt-0.5 whitespace-nowrap font-medium text-slate-700">{formatStayDate(room.checkOut)}</dd></div>
              </dl>
              <p className="col-span-2 m-0 justify-self-start whitespace-nowrap rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 sm:col-span-1 sm:justify-self-end">
                {differenceInCalendarDays(new Date(`${room.checkOut}T12:00:00`), new Date(`${room.checkIn}T12:00:00`))} gece
              </p>
            </div>
          ))}
        </div>
        {arrivalAttention && <div role="status" className={cn(
          "mt-4 flex items-start gap-3 rounded-lg border px-3 py-3",
          arrivalAttention.kind === "overdue" ? "border-orange-200 bg-orange-50 text-orange-900" : "border-amber-200 bg-amber-50 text-amber-900",
        )}>
          <CircleAlert size={18} className="mt-0.5 shrink-0" />
          <div><p className="m-0 text-sm font-semibold">{arrivalAttention.kind === "overdue" ? "Check-in işlemi gecikmiş" : "Bugün check-in yapılmalı"}</p><p className="mb-0 mt-1 text-xs leading-5">{arrivalAttention.kind === "overdue" ? `Planlanan giriş ${formatStayDate(arrivalAttention.checkIn)} tarihindeydi. Rezervasyonu kontrol edip işlemi tamamlayın.` : "Oda ve konaklayan bilgilerini kontrol ederek check-in işlemini tamamlayın."}</p></div>
        </div>}
        {booking.guests.length > 0 && <section className="mt-4 rounded-lg border border-slate-200">
          <div className="border-b border-slate-100 px-3 py-2.5"><h3 className="m-0 text-sm font-semibold text-slate-900">Konaklayanlar <span className="font-normal text-slate-400">({booking.guests.length})</span></h3></div>
          <ul className="m-0 divide-y divide-slate-100 p-0">
            {booking.guests.map((guest) => <li key={guest.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5 text-sm">
              <span className="min-w-0"><strong className="block truncate font-medium text-slate-800">{guest.firstName} {guest.lastName}{guest.isPrimary ? <span className="ml-1.5 text-[11px] font-normal text-teal-700">Ana misafir</span> : null}</strong><span className="mt-0.5 block text-xs text-slate-500">{guest.occupancyType === "adult" ? "Yetişkin" : "Çocuk"}</span></span>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2"><IdentityReveal revealPath={`/bookings/${booking.id}/guests/${guest.id}/identity/reveal`} hasIdentityNumber={guest.hasIdentityNumber} /><span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">Oda {booking.rooms.find((room) => room.roomId === guest.roomId)?.roomName ?? "—"}</span></div>
            </li>)}
          </ul>
        </section>}
        {booking.notes && <div className={cn("mt-4 rounded-lg border p-3", booking.isImportantNote ? "border-orange-200 bg-orange-50 text-orange-950" : "border-amber-100 bg-amber-50 text-amber-900")}>
          <p className="m-0 text-xs font-semibold">{booking.isImportantNote ? "Önemli resepsiyon notu" : "Resepsiyon notu"}</p>
          <p className="mb-0 mt-1 whitespace-pre-wrap text-sm leading-5">{booking.notes}</p>
        </div>}
        {booking.status === "cancelled" && <section className={cn("mt-4 rounded-lg border border-rose-200 p-3 text-sm", cancelledBookingStyles.panel, cancelledBookingStyles.strongText)}>
          <p className="m-0 font-semibold">İptal bilgisi</p>
          <p className="mb-0 mt-1 text-xs leading-5">Neden: {booking.cancellationReason ? cancellationReasonLabels[booking.cancellationReason] : "Kaydedilmemiş"}</p>
          {booking.cancellationNote && <p className="mb-0 mt-1 text-xs leading-5">Açıklama: {booking.cancellationNote}</p>}
          {booking.cancelledAt && <p className="mb-0 mt-1 text-xs leading-5">İptal zamanı: {format(new Date(booking.cancelledAt), "d MMM yyyy, HH:mm", { locale: tr })}</p>}
        </section>}
        <div className="mt-5 flex flex-wrap gap-1.5">
          {(booking.status === "confirmed" || booking.status === "checked_in") && <Button size="sm" className="whitespace-nowrap" variant="secondary" onClick={() => setIsEditingStay(true)}><Pencil size={13} /> {booking.status === "checked_in" ? "Misafir ve notları düzenle" : "Rezervasyonu düzenle"}</Button>}
          {booking.status === "checked_in" && <Popover.Root open={stayActionsMenuOpen} onOpenChange={setStayActionsMenuOpen}>
            <Popover.Trigger asChild><Button size="sm" className="whitespace-nowrap" variant="secondary"><BedDouble size={13} /> Konaklama işlemleri <ChevronDown size={13} /></Button></Popover.Trigger>
            <Popover.Portal>
              <Popover.Content align="start" sideOffset={6} collisionPadding={8} className="z-[80] w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl focus:outline-none" role="menu">
                <button type="button" role="menuitem" onClick={() => { setStayActionsMenuOpen(false); stayExtensionMutation.reset(); setStayExtensionDialogOpen(true); }} className="focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"><CalendarPlus size={16} className="text-slate-400" /><span><strong className="block font-medium text-slate-800">Konaklamayı uzat</strong><span className="mt-0.5 block text-xs text-slate-400">Çıkış tarihini ileri al</span></span></button>
                <button type="button" role="menuitem" onClick={() => { setStayActionsMenuOpen(false); stayShorteningMutation.reset(); setStayShorteningDialogOpen(true); }} className="focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"><CalendarMinus size={16} className="text-slate-400" /><span><strong className="block font-medium text-slate-800">Konaklamayı kısalt</strong><span className="mt-0.5 block text-xs text-slate-400">Çıkış tarihini erkene al</span></span></button>
                <button type="button" role="menuitem" onClick={() => { setStayActionsMenuOpen(false); roomMoveMutation.reset(); setRoomMoveDialogOpen(true); }} className="focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"><ArrowRightLeft size={16} className="text-slate-400" /><span><strong className="block font-medium text-slate-800">Oda değiştir</strong><span className="mt-0.5 block text-xs text-slate-400">Konaklayanları başka odaya taşı</span></span></button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>}
          {booking.status === "confirmed" && <Button size="sm" className="whitespace-nowrap" loading={actionMutation.isPending} disabled={checkInBlocked} title={hasFutureArrival ? "Planlanan giriş tarihinden önce check-in yapılamaz." : guestsWithoutIdentity.length > 0 ? "Tüm konaklayanların kimlik bilgilerini tamamlayın." : undefined} onClick={checkIn}>Check-in yap</Button>}
          {booking.status === "checked_in" && <Button size="sm" className="whitespace-nowrap" loading={folioQuery.isFetching || actionMutation.isPending} onClick={checkout}>Check-out yap</Button>}
          {booking.status === "confirmed" && !hasFutureArrival && <Button size="sm" className="whitespace-nowrap" variant="secondary" onClick={() => { actionMutation.reset(); setNoShowDialogOpen(true); }}>Gelmedi</Button>}
          {booking.status === "confirmed" && <Button size="sm" className="whitespace-nowrap" variant="danger" onClick={() => { actionMutation.reset(); setCancellationDialogOpen(true); }}>İptal et</Button>}
        </div>
        {hasFutureArrival && booking.status === "confirmed" && <p className="mt-2 text-xs text-amber-700">Planlanan giriş tarihinden önce check-in yapılamaz.</p>}
        {booking.status === "confirmed" && guestsWithoutIdentity.length > 0 && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">Check-in öncesinde kimlik bilgisi tamamlanmalı: {guestsWithoutIdentity.map((guest) => `${guest.firstName} ${guest.lastName}`).join(", ")}. “Rezervasyonu düzenle” ile bilgileri girebilirsiniz.</p>}
        {actionMutation.error && <p className="text-sm text-red-600">{actionMutation.error.message}</p>}
        {session && <BookingHistoryPanel bookingId={booking.id} currency={booking.currency} timezone={session.property.timezone} />}
        {booking.folioId && <FolioPanel folioId={booking.folioId} bookingId={booking.id} bookingStatus={booking.status} />}
        </>}
      </Drawer>
      <CancellationDialog
        booking={booking}
        open={cancellationDialogOpen}
        isPending={actionMutation.isPending}
        errorMessage={actionMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) actionMutation.reset(); setCancellationDialogOpen(nextOpen); }}
        onConfirm={(input) => actionMutation.mutate({ action: "cancel", ...input })}
      />
      <NoShowDialog
        roomNames={booking.rooms.map((room) => room.roomName)}
        open={noShowDialogOpen}
        isPending={actionMutation.isPending}
        errorMessage={actionMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) actionMutation.reset(); setNoShowDialogOpen(nextOpen); }}
        onConfirm={(input) => actionMutation.mutate({ action: "no-show", ...input })}
      />
      <CheckoutConfirmationDialog
        action={checkoutDialogAction}
        guestName={booking.primaryGuest ? `${booking.primaryGuest.firstName} ${booking.primaryGuest.lastName}` : booking.confirmationCode}
        confirmationCode={booking.confirmationCode}
        roomNames={booking.rooms.map((room) => room.roomName)}
        isEarlyCheckout={isEarlyCheckout}
        folioSummary={folioSummary}
        open={checkoutDialogOpen}
        isPending={actionMutation.isPending}
        errorMessage={actionMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) actionMutation.reset(); setCheckoutDialogOpen(nextOpen); }}
        onConfirm={() => actionMutation.mutate({ action: checkoutDialogAction })}
      />
      <StayExtensionDialog
        booking={booking}
        rooms={rooms}
        open={stayExtensionDialogOpen}
        isPending={stayExtensionMutation.isPending}
        errorMessage={stayExtensionMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) stayExtensionMutation.reset(); setStayExtensionDialogOpen(nextOpen); }}
        onConfirm={(extensionRooms) => stayExtensionMutation.mutate(extensionRooms)}
      />
      <RoomMoveDialog
        booking={booking}
        rooms={rooms}
        propertyId={session?.property.id ?? ""}
        businessDate={businessDate}
        open={roomMoveDialogOpen}
        isPending={roomMoveMutation.isPending}
        errorMessage={roomMoveMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) roomMoveMutation.reset(); setRoomMoveDialogOpen(nextOpen); }}
        onConfirm={(input) => roomMoveMutation.mutate(input)}
      />
      <StayShorteningDialog
        booking={booking}
        businessDate={businessDate}
        open={stayShorteningDialogOpen}
        isPending={stayShorteningMutation.isPending}
        errorMessage={stayShorteningMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) stayShorteningMutation.reset(); setStayShorteningDialogOpen(nextOpen); }}
        onConfirm={(input) => stayShorteningMutation.mutate(input)}
      />
    </>);
  }

  return (
    <Drawer title="Yeni rezervasyon" description="Misafir ve konaklama bilgilerini kontrol ederek kaydedin." open={open} onOpenChange={closeSafely}>
      <form onSubmit={form.handleSubmit((values) => { if (availabilityBlocksSave) return; createMutation.mutate(values); })} className="space-y-6">
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-semibold text-slate-900">Ana misafir</legend>
          <p className="m-0 text-xs leading-5 text-slate-500 sm:col-span-2">Rezervasyonun iletişim kurulacak sorumlu kişisi. Daha önce konaklayan birini kayıtlı misafirlerden seçebilir veya yeni kişi bilgilerini girebilirsiniz.</p>
          <CollapsibleSection
            title="Kayıtlı misafirden seç"
            summary={selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName} seçildi` : "Daha önce konaklayan bir misafiri bul"}
            className="sm:col-span-2"
          >
            <CustomerCombobox
              label="Misafir ara"
              propertyId={session?.property.id ?? ""}
              selectedCustomer={selectedCustomer}
              onSelect={(customer) => {
                setSelectedCustomer(customer);
                form.setValue("customerId", customer?.id ?? "", { shouldDirty: true });
                form.setValue("firstName", customer?.firstName ?? "", { shouldDirty: true });
                form.setValue("lastName", customer?.lastName ?? "", { shouldDirty: true });
                form.setValue("phone", customer?.phone ?? "", { shouldDirty: true });
                form.setValue("email", customer?.email ?? "", { shouldDirty: true });
                form.setValue("identityType", customer?.identityType ?? "national_id", { shouldDirty: true });
                form.setValue("identityNumber", "", { shouldDirty: true });
              }}
            />
            <p className="mb-0 mt-1.5 text-[11px] leading-5 text-slate-400">Bir kayıt seçerseniz aşağıdaki alanlar otomatik doldurulur. Seçim yapmazsanız girdiğiniz kişi yeni misafir olarak kaydedilir.</p>
          </CollapsibleSection>
          <label className="text-xs font-medium text-slate-600">Ad<input {...form.register("firstName")} aria-invalid={Boolean(form.formState.errors.firstName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.firstName && <span className="mt-1 block text-red-600">{form.formState.errors.firstName.message}</span>}</label>
          <label className="text-xs font-medium text-slate-600">Soyad<input {...form.register("lastName")} aria-invalid={Boolean(form.formState.errors.lastName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.lastName && <span className="mt-1 block text-red-600">{form.formState.errors.lastName.message}</span>}</label>
          <label className="text-xs font-medium text-slate-600">Telefon<input {...form.register("phone")} aria-invalid={Boolean(form.formState.errors.phone)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.phone && <span className="mt-1 block text-red-600">{form.formState.errors.phone.message}</span>}</label>
          <label className="text-xs font-medium text-slate-600">E-posta<input {...form.register("email")} type="email" aria-invalid={Boolean(form.formState.errors.email)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.email && <span className="mt-1 block text-red-600">{form.formState.errors.email.message}</span>}</label>
          <div className="text-xs font-medium text-slate-600"><label htmlFor="primary-identity-type">Belge türü</label><Controller control={form.control} name="identityType" render={({ field }) => <Select id="primary-identity-type" name={field.name} value={field.value} onValueChange={field.onChange} options={[{ value: "national_id", label: "T.C. kimlik" }, { value: "passport", label: "Pasaport" }, { value: "other", label: "Diğer" }]} ariaLabel="Ana misafir belge türü" disabled={Boolean(selectedCustomer?.hasIdentityNumber)} className="mt-1.5" />} /></div>
          <IdentityInput key={selectedCustomer?.id ?? "new-primary-identity"} {...form.register("identityNumber")} label={selectedCustomer?.hasIdentityNumber ? "Kimlik / pasaport numarası" : "Kimlik / pasaport no (zorunlu)"} hasStoredIdentity={Boolean(selectedCustomer?.hasIdentityNumber)} revealPath={selectedCustomer ? `/guests/${selectedCustomer.id}/identity/reveal?propertyId=${session?.property.id ?? ""}` : undefined} readOnly={Boolean(selectedCustomer?.hasIdentityNumber)} aria-invalid={Boolean(form.formState.errors.identityNumber)} placeholder="Numara girin" errorMessage={form.formState.errors.identityNumber?.message} />
        </fieldset>

        <fieldset>
          <div className="mb-3 flex items-start justify-between gap-4"><div><legend className="text-sm font-semibold text-slate-900">Konaklama detayları</legend><p className="mb-0 mt-1 text-xs leading-5 text-slate-500">Rezervasyonda bloke edilecek oda, konaklama tarihleri ve gecelik fiyat.</p></div><Button type="button" size="sm" variant="ghost" onClick={() => fields.append({ roomId: "", checkIn: today, checkOut: format(addDays(new Date(), 1), "yyyy-MM-dd"), nightlyRate: 0 })}><Plus size={14} /> Oda ekle</Button></div>
          <div className="space-y-3">
            {fields.fields.map((field, index) => {
              const room = watchedRooms[index];
              const availabilityQuery = reservationAvailabilityQueries[index];
              const hasValidDates = hasValidReservationDates(room?.checkIn ?? "", room?.checkOut ?? "");
              const roomOptions = getReservationRoomOptions({
                rooms,
                availableRooms: availabilityQuery?.data ?? [],
                selectedRoomIds,
                currentRoomId: room?.roomId ?? "",
              });
              const roomSelectDisabled = createMutation.isPending || !hasValidDates || Boolean(availabilityQuery?.isPending || availabilityQuery?.isFetching || availabilityQuery?.isError || !availabilityQuery?.isSuccess);
              const roomPlaceholder = !hasValidDates
                ? "Önce geçerli tarihleri seçin"
                : availabilityQuery?.isError
                  ? "Müsaitlik yüklenemedi"
                  : availabilityQuery?.isPending || availabilityQuery?.isFetching
                    ? "Müsait odalar kontrol ediliyor…"
                    : "Müsait oda seçin";
              return (
              <div key={field.id} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                <div className="text-xs font-medium text-slate-600"><label htmlFor={`booking-room-${index}`}>Oda</label><Controller control={form.control} name={`rooms.${index}.roomId`} render={({ field: roomField }) => <Select id={`booking-room-${index}`} name={roomField.name} value={roomField.value} onValueChange={(roomId) => { roomField.onChange(roomId); setRoomAvailabilityWarnings((current) => { const next = { ...current }; delete next[index]; return next; }); setRateOverrides((current) => ({ ...current, [index]: false })); requestedQuoteKeys.current[index] = ""; form.setValue(`rooms.${index}.nightlyRate`, Number(rooms.find((room) => room.id === roomId)?.defaultNightlyRateMinor ?? 0) / 100, { shouldDirty: true, shouldValidate: true }); }} options={roomOptions} placeholder={roomPlaceholder} ariaLabel={`${index + 1}. oda`} disabled={roomSelectDisabled} invalid={Boolean(form.formState.errors.rooms?.[index]?.roomId)} className="mt-1.5" />} />{form.formState.errors.rooms?.[index]?.roomId && <span className="mt-1 block text-red-600">{form.formState.errors.rooms[index]?.roomId?.message}</span>}{roomAvailabilityWarnings[index] && <p role="alert" className="mb-0 mt-1 text-red-600">{roomAvailabilityWarnings[index]}</p>}{hasValidDates && availabilityQuery?.isError && <button type="button" className="focus-ring mt-1 text-teal-700 underline" onClick={() => void availabilityQuery.refetch()} disabled={availabilityQuery.isFetching}>Tekrar dene</button>}{hasValidDates && availabilityQuery?.isSuccess && roomOptions.length === 0 && !roomAvailabilityWarnings[index] && <p className="mb-0 mt-1 text-amber-700">Bu tarihlerde seçilebilir müsait oda bulunamadı.</p>}</div>
                <label className="text-xs font-medium text-slate-600">Gecelik fiyat<Controller control={form.control} name={`rooms.${index}.nightlyRate`} render={({ field: rateField }) => <MoneyInput ref={rateField.ref} name={rateField.name} value={rateField.value} currency={session?.property.currency ?? "TRY"} aria-invalid={Boolean(form.formState.errors.rooms?.[index]?.nightlyRate)} className="mt-1.5" onBlur={rateField.onBlur} onValueChange={(value) => { setRateOverrides((current) => ({ ...current, [index]: true })); rateField.onChange(value); }} />} />{form.formState.errors.rooms?.[index]?.nightlyRate && <span className="mt-1 block text-red-600">{form.formState.errors.rooms[index]?.nightlyRate?.message}</span>}<span className="mt-1 block font-normal leading-4 text-slate-400">Oda ve tarihe göre önerilir; değiştirirseniz bu rezervasyona özel fiyat korunur.</span>{rateOverrides[index] && suggestedRates[index] && <button type="button" className="mt-1 text-teal-700 underline" onClick={() => { setRateOverrides((current) => ({ ...current, [index]: false })); form.setValue(`rooms.${index}.nightlyRate`, Number(suggestedRates[index]) / 100, { shouldDirty: true, shouldValidate: true }); }}>Önerilene dön</button>}</label>
                <div className="text-xs font-medium text-slate-600"><label htmlFor={`booking-check-in-${index}`}>Giriş</label><Controller control={form.control} name={`rooms.${index}.checkIn`} render={({ field: dateField }) => <DatePicker id={`booking-check-in-${index}`} value={dateField.value} onValueChange={(value) => { dateField.onChange(value); setRoomAvailabilityWarnings((current) => { const next = { ...current }; delete next[index]; return next; }); }} ariaLabel={`${index + 1}. oda giriş tarihi`} invalid={Boolean(form.formState.errors.rooms?.[index]?.checkIn)} className="mt-1.5" />} />{form.formState.errors.rooms?.[index]?.checkIn && <span className="mt-1 block text-red-600">{form.formState.errors.rooms[index]?.checkIn?.message}</span>}</div>
                <div className="text-xs font-medium text-slate-600"><label htmlFor={`booking-check-out-${index}`}>Çıkış</label><Controller control={form.control} name={`rooms.${index}.checkOut`} render={({ field: dateField }) => <DatePicker id={`booking-check-out-${index}`} value={dateField.value} onValueChange={(value) => { dateField.onChange(value); setRoomAvailabilityWarnings((current) => { const next = { ...current }; delete next[index]; return next; }); }} ariaLabel={`${index + 1}. oda çıkış tarihi`} invalid={Boolean(form.formState.errors.rooms?.[index]?.checkOut)} className="mt-1.5" />} />{form.formState.errors.rooms?.[index]?.checkOut && <span className="mt-1 block text-red-600">{form.formState.errors.rooms[index]?.checkOut?.message}</span>}</div>
                {fields.fields.length > 1 && <Button type="button" size="sm" variant="ghost" className="justify-self-start text-red-600" onClick={() => { fields.remove(index); setRoomAvailabilityWarnings({}); }}><Trash2 size={14} /> Odayı çıkar</Button>}
              </div>
              );
            })}
          </div>
        </fieldset>

        {selectedRooms.length > 1 && <fieldset className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <legend className="px-1 text-sm font-semibold text-slate-900">Oda dağılımı</legend>
          <div className="mt-1 text-xs font-medium text-slate-600"><label htmlFor="primary-guest-room">Ana misafirin kalacağı oda</label><Controller control={form.control} name="primaryRoomId" render={({ field }) => <Select id="primary-guest-room" name={field.name} value={field.value} onValueChange={field.onChange} options={selectedRooms.map((room) => ({ value: room.id, label: `${room.name} · ${room.roomTypeName} · ${room.capacityAdults} yetişkin${room.capacityChildren ? ` + ${room.capacityChildren} çocuk` : ""}` }))} ariaLabel="Ana misafirin kalacağı oda" invalid={Boolean(form.formState.errors.primaryRoomId)} className="mt-1.5" />} />{form.formState.errors.primaryRoomId && <span className="mt-1 block text-red-600">{form.formState.errors.primaryRoomId.message}</span>}<span className="mt-1 block font-normal text-slate-400">Birden fazla oda seçildiği için kişilerin hangi odada kalacağını belirtin.</span></div>
        </fieldset>}

        <fieldset>
          <div className="mb-3">
            <div><legend className="text-sm font-semibold text-slate-900">Diğer konaklayanlar</legend><p className="mb-0 mt-1 text-xs leading-5 text-slate-500">Seçtiğiniz odalarda kalacak diğer yetişkin ve çocukları ayrı ayrı ekleyin.</p></div>
          </div>
          <div className="space-y-3">
            {roomOccupancies.length > 0 && <div className="grid gap-2 sm:grid-cols-2">
              {roomOccupancies.map(({ room, adultCount, childCount }) => (
                <div key={room.id} className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div><strong className="block text-xs font-semibold text-slate-800">Oda {room.name}</strong><span className="mt-0.5 block text-[11px] text-slate-400">{room.roomTypeName}</span></div>
                    <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{adultCount + childCount}/{room.capacityAdults + room.capacityChildren} kişi</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={adultCount >= room.capacityAdults}
                      aria-label={`Oda ${room.name} için yetişkin ekle`}
                      onClick={() => guestFields.append({ customerId: "", roomId: room.id, occupancyType: "adult", firstName: "", lastName: "", phone: "", email: "", identityType: "national_id", identityNumber: "" })}
                    ><UserPlus size={13} /> Yetişkin <span className="text-[10px] opacity-60">{adultCount}/{room.capacityAdults}</span></Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={childCount >= room.capacityChildren}
                      aria-label={`Oda ${room.name} için çocuk ekle`}
                      onClick={() => guestFields.append({ customerId: "", roomId: room.id, occupancyType: "child", firstName: "", lastName: "", phone: "", email: "", identityType: "national_id", identityNumber: "" })}
                    ><UserPlus size={13} /> Çocuk <span className="text-[10px] opacity-60">{childCount}/{room.capacityChildren}</span></Button>
                  </div>
                </div>
              ))}
            </div>}
            {guestFields.fields.map((guestField, index) => {
              const assignedRoom = rooms.find((room) => room.id === form.watch(`additionalGuests.${index}.roomId`));
              const otherAssignedGuests = additionalGuests.filter((_, guestIndex) => guestIndex !== index);
              const assignedAdultCount = (assignedRoom && primaryRoomId === assignedRoom.id ? 1 : 0)
                + otherAssignedGuests.filter((guest) => guest.roomId === assignedRoom?.id && guest.occupancyType === "adult").length;
              const assignedChildCount = otherAssignedGuests.filter((guest) => guest.roomId === assignedRoom?.id && guest.occupancyType === "child").length;
              return (
                <div key={guestField.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="mb-3 flex items-center justify-between"><strong className="text-xs text-slate-700">{index + 2}. konaklayan</strong><Button type="button" size="sm" variant="ghost" className="text-red-600" onClick={() => { guestFields.remove(index); setSelectedAdditionalCustomers((current) => { const next = { ...current }; delete next[guestField.id]; return next; }); }}><Trash2 size={14} /> Çıkar</Button></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <CollapsibleSection title="Kayıtlı konaklayandan seç" summary={selectedAdditionalCustomers[guestField.id] ? `${selectedAdditionalCustomers[guestField.id]?.firstName} ${selectedAdditionalCustomers[guestField.id]?.lastName} seçildi` : "Daha önce konaklayan bir misafiri bul"} className="sm:col-span-2"><CustomerCombobox id={`additional-customer-${guestField.id}`} label="Misafir ara" propertyId={session?.property.id ?? ""} selectedCustomer={selectedAdditionalCustomers[guestField.id] ?? null} onSelect={(customer) => {
                      setSelectedAdditionalCustomers((current) => { const next = { ...current }; if (customer) next[guestField.id] = customer; else delete next[guestField.id]; return next; });
                      form.setValue(`additionalGuests.${index}.customerId`, customer?.id ?? "", { shouldDirty: true });
                      form.setValue(`additionalGuests.${index}.firstName`, customer?.firstName ?? "", { shouldDirty: true });
                      form.setValue(`additionalGuests.${index}.lastName`, customer?.lastName ?? "", { shouldDirty: true });
                      form.setValue(`additionalGuests.${index}.phone`, customer?.phone ?? "", { shouldDirty: true });
                      form.setValue(`additionalGuests.${index}.email`, customer?.email ?? "", { shouldDirty: true });
                      form.setValue(`additionalGuests.${index}.identityType`, customer?.identityType ?? "national_id", { shouldDirty: true });
                      form.setValue(`additionalGuests.${index}.identityNumber`, "", { shouldDirty: true });
                    }} /></CollapsibleSection>
                    {selectedRooms.length > 1 && <div className="text-xs font-medium text-slate-600"><label htmlFor={`guest-room-${index}`}>Kalacağı oda</label><Controller control={form.control} name={`additionalGuests.${index}.roomId`} render={({ field }) => <Select id={`guest-room-${index}`} name={field.name} value={field.value} onValueChange={field.onChange} options={selectedRooms.map((room) => ({ value: room.id, label: `${room.name} · ${room.roomTypeName}` }))} ariaLabel={`${index + 2}. konaklayanın odası`} invalid={Boolean(form.formState.errors.additionalGuests?.[index]?.roomId)} className="mt-1.5" />} />{form.formState.errors.additionalGuests?.[index]?.roomId && <span className="mt-1 block text-red-600">{form.formState.errors.additionalGuests[index]?.roomId?.message}</span>}</div>}
                    <div className={`text-xs font-medium text-slate-600 ${selectedRooms.length === 1 ? "sm:col-span-2" : ""}`}><label htmlFor={`guest-type-${index}`}>Konaklayan türü</label><Controller control={form.control} name={`additionalGuests.${index}.occupancyType`} render={({ field }) => <Select id={`guest-type-${index}`} name={field.name} value={field.value} onValueChange={field.onChange} options={[{ value: "adult", label: `Yetişkin${assignedRoom ? ` · kapasite ${assignedRoom.capacityAdults}` : ""}`, disabled: Boolean(assignedRoom && assignedAdultCount >= assignedRoom.capacityAdults && field.value !== "adult") }, { value: "child", label: `Çocuk${assignedRoom ? ` · kapasite ${assignedRoom.capacityChildren}` : ""}`, disabled: Boolean(assignedRoom && assignedChildCount >= assignedRoom.capacityChildren && field.value !== "child") }]} ariaLabel={`${index + 2}. konaklayan türü`} className="mt-1.5" />} /></div>
                    <label className="text-xs font-medium text-slate-600">Ad<input {...form.register(`additionalGuests.${index}.firstName`)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" />{form.formState.errors.additionalGuests?.[index]?.firstName && <span className="mt-1 block text-red-600">{form.formState.errors.additionalGuests[index]?.firstName?.message}</span>}</label>
                    <label className="text-xs font-medium text-slate-600">Soyad<input {...form.register(`additionalGuests.${index}.lastName`)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" />{form.formState.errors.additionalGuests?.[index]?.lastName && <span className="mt-1 block text-red-600">{form.formState.errors.additionalGuests[index]?.lastName?.message}</span>}</label>
                    <label className="text-xs font-medium text-slate-600">Telefon <span className="font-normal text-slate-400">(isteğe bağlı)</span><input {...form.register(`additionalGuests.${index}.phone`)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
                    <label className="text-xs font-medium text-slate-600">E-posta <span className="font-normal text-slate-400">(isteğe bağlı)</span><input {...form.register(`additionalGuests.${index}.email`)} type="email" className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
                    <div className="text-xs font-medium text-slate-600"><label htmlFor={`guest-identity-type-${index}`}>Belge türü</label><Controller control={form.control} name={`additionalGuests.${index}.identityType`} render={({ field }) => <Select id={`guest-identity-type-${index}`} name={field.name} value={field.value} onValueChange={field.onChange} options={[{ value: "national_id", label: "T.C. kimlik" }, { value: "passport", label: "Pasaport" }, { value: "other", label: "Diğer" }]} ariaLabel={`${index + 2}. konaklayan belge türü`} disabled={Boolean(selectedAdditionalCustomers[guestField.id]?.hasIdentityNumber)} className="mt-1.5" />} /></div>
                    <IdentityInput key={selectedAdditionalCustomers[guestField.id]?.id ?? `${guestField.id}-identity`} {...form.register(`additionalGuests.${index}.identityNumber`)} label={selectedAdditionalCustomers[guestField.id]?.hasIdentityNumber ? "Kimlik / pasaport numarası" : "Kimlik / pasaport no (zorunlu)"} hasStoredIdentity={Boolean(selectedAdditionalCustomers[guestField.id]?.hasIdentityNumber)} revealPath={selectedAdditionalCustomers[guestField.id] ? `/guests/${selectedAdditionalCustomers[guestField.id]?.id}/identity/reveal?propertyId=${session?.property.id ?? ""}` : undefined} readOnly={Boolean(selectedAdditionalCustomers[guestField.id]?.hasIdentityNumber)} placeholder="Numara girin" errorMessage={form.formState.errors.additionalGuests?.[index]?.identityNumber?.message} />
                  </div>
                </div>
              );
            })}
            {selectedRooms.length === 0 && <p className="m-0 rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">Konaklayan eklemek için önce konaklama odasını seçin.</p>}
            {selectedRooms.length > 0 && guestFields.fields.length === 0 && <p className="m-0 rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">Tek kişi konaklayacaksa ekleme yapmanız gerekmez.</p>}
            {allSelectedRoomsFull && selectedRooms.length > 0 && <p className="m-0 text-xs font-medium text-amber-700">Seçilen odaların yetişkin ve çocuk kapasitesi doldu.</p>}
          </div>
        </fieldset>
        <div className="text-xs font-medium text-slate-600"><label htmlFor="reservation-source">Rezervasyon kaynağı</label><Controller control={form.control} name="source" render={({ field }) => <Select id="reservation-source" name={field.name} value={field.value ?? "direct"} onValueChange={field.onChange} options={bookingSourceOptions} ariaLabel="Rezervasyon kaynağı" className="mt-1.5" />} /></div>
        <label className="block text-xs font-medium text-slate-600">Resepsiyon notu<textarea {...form.register("notes")} rows={3} aria-invalid={Boolean(form.formState.errors.notes)} placeholder="Örn. Geç giriş, bebek yatağı, sessiz oda talebi" className="focus-ring mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.notes && <span className="mt-1 block text-red-600">{form.formState.errors.notes.message}</span>}</label>
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-orange-100 bg-orange-50/60 px-3 py-2.5 text-xs leading-5 text-orange-950"><input type="checkbox" {...form.register("isImportantNote")} className="mt-0.5 size-4 accent-orange-600" /><span><strong className="block font-semibold">Önemli not</strong>Operasyon ekranında ve rezervasyon listesinde öne çıkar.</span></label>
        {createMutation.error && <p className="text-sm text-red-600">{createMutation.error.message}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-5"><Button type="button" variant="secondary" onClick={() => closeSafely(false)}>Vazgeç</Button><Button loading={createMutation.isPending} disabled={availabilityBlocksSave}>Rezervasyonu kaydet</Button></div>
      </form>
    </Drawer>
  );
}

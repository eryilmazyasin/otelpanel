import * as Dialog from "@radix-ui/react-dialog";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { BedDouble, CircleAlert, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import type { StayExtensionDialogProps, StayExtensionRoomState } from "./StayExtensionDialog.types.js";

const addOneDay = (date: string) => format(addDays(new Date(`${date}T12:00:00`), 1), "yyyy-MM-dd");

const formatMoney = (amountMinor: bigint, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
}).format(Number(amountMinor) / 100);

export function StayExtensionDialog({ booking, open, isPending, errorMessage, onOpenChange, onConfirm }: StayExtensionDialogProps) {
  const [roomStates, setRoomStates] = useState<Record<string, StayExtensionRoomState>>({});
  const activeRooms = useMemo(() => booking.rooms.filter((room) => room.occupancyStatus === "checked_in"), [booking.rooms]);

  useEffect(() => {
    if (!open) return;
    setRoomStates(Object.fromEntries(activeRooms.map((room) => [room.id, {
      selected: activeRooms.length === 1,
      checkOut: addOneDay(room.checkOut),
    }])));
  }, [activeRooms, open]);

  const selectedRooms = activeRooms.filter((room) => roomStates[room.id]?.selected);
  const totalAddedCharge = selectedRooms.reduce((total, room) => {
    const nextCheckOut = roomStates[room.id]?.checkOut ?? room.checkOut;
    const addedNights = Math.max(0, differenceInCalendarDays(new Date(`${nextCheckOut}T12:00:00`), new Date(`${room.checkOut}T12:00:00`)));
    return total + BigInt(room.nightlyRateMinor) * BigInt(addedNights);
  }, 0n);

  const submit = () => {
    onConfirm(selectedRooms.map((room) => ({
      bookingRoomId: room.id,
      checkOut: roomStates[room.id]?.checkOut ?? addOneDay(room.checkOut),
    })));
  };

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !isPending && onOpenChange(nextOpen)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-900">Konaklamayı uzat</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">Uzatılacak odaları ve yeni çıkış tarihlerini seçin.</Dialog.Description>
            </div>
            <Dialog.Close className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100" aria-label="Kapat" disabled={isPending}><X size={18} /></Dialog.Close>
          </div>

          <div className="mt-5 space-y-3">
            {activeRooms.map((room) => {
              const state = roomStates[room.id] ?? { selected: false, checkOut: addOneDay(room.checkOut) };
              const addedNights = Math.max(0, differenceInCalendarDays(new Date(`${state.checkOut}T12:00:00`), new Date(`${room.checkOut}T12:00:00`)));
              const addedCharge = BigInt(room.nightlyRateMinor) * BigInt(addedNights);
              return <div key={room.id} className="rounded-xl border border-slate-200 p-3">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={state.selected}
                    disabled={isPending}
                    onChange={(event) => setRoomStates((current) => ({ ...current, [room.id]: { ...state, selected: event.target.checked } }))}
                    className="mt-1 size-4 accent-teal-700"
                  />
                  <span className="flex min-w-0 flex-1 items-start gap-2">
                    <BedDouble size={17} className="mt-0.5 shrink-0 text-slate-400" />
                    <span><strong className="block text-sm text-slate-900">Oda {room.roomName}</strong><span className="mt-0.5 block text-xs text-slate-500">Mevcut çıkış: {room.checkOut}</span></span>
                  </span>
                </label>
                {state.selected && <div className="mt-3 border-t border-slate-100 pt-3">
                  <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor={`extension-${room.id}`}>Yeni çıkış tarihi</label>
                  <DatePicker
                    id={`extension-${room.id}`}
                    value={state.checkOut}
                    minDate={addOneDay(room.checkOut)}
                    showTodayShortcut={false}
                    ariaLabel={`Oda ${room.roomName} yeni çıkış tarihi`}
                    disabled={isPending}
                    onValueChange={(checkOut) => setRoomStates((current) => ({ ...current, [room.id]: { ...state, checkOut } }))}
                  />
                  <p className="mb-0 mt-2 text-xs text-slate-500">{addedNights} ek gece · <strong className="text-slate-700">{formatMoney(addedCharge, booking.currency)}</strong></p>
                </div>}
              </div>;
            })}
          </div>

          <div className="mt-4 flex gap-3 rounded-xl border border-teal-100 bg-teal-50 p-3 text-teal-950">
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <p className="m-0 text-sm leading-5">Seçilen odaların müsaitliği kaydederken kontrol edilir. Ek konaklama bedeli folyo hareketlerine <strong>{formatMoney(totalAddedCharge, booking.currency)}</strong> olarak eklenir.</p>
          </div>
          {errorMessage && <p className="mb-0 mt-4 text-sm text-red-600">{errorMessage}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>Vazgeç</Button>
            <Button type="button" onClick={submit} disabled={isPending || selectedRooms.length === 0}>{isPending ? "Uzatılıyor…" : "Konaklamayı uzat"}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

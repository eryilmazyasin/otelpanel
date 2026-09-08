import * as Dialog from "@radix-ui/react-dialog";
import { addDays, differenceInCalendarDays, format, subDays } from "date-fns";
import { BedDouble, CircleAlert, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { StayShorteningFolioAdjustment } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import type { StayShorteningDialogProps, StayShorteningRoomState } from "./StayShorteningDialog.types.js";

const changeDay = (date: string, amount: number) => format(
  amount > 0 ? addDays(new Date(`${date}T12:00:00`), amount) : subDays(new Date(`${date}T12:00:00`), Math.abs(amount)),
  "yyyy-MM-dd",
);

const formatMoney = (amountMinor: bigint, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
}).format(Number(amountMinor) / 100);

export function StayShorteningDialog({ booking, businessDate, open, isPending, errorMessage, onOpenChange, onConfirm }: StayShorteningDialogProps) {
  const eligibleRooms = useMemo(() => booking.rooms.filter((room) => (
    room.occupancyStatus === "checked_in" && room.checkOut > changeDay(businessDate, 1)
  )), [booking.rooms, businessDate]);
  const [roomStates, setRoomStates] = useState<Record<string, StayShorteningRoomState>>({});
  const [folioAdjustment, setFolioAdjustment] = useState<StayShorteningFolioAdjustment | "">("");

  useEffect(() => {
    if (!open) return;
    setRoomStates(Object.fromEntries(eligibleRooms.map((room) => [room.id, {
      selected: eligibleRooms.length === 1,
      checkOut: changeDay(room.checkOut, -1),
    }])));
    setFolioAdjustment("");
  }, [eligibleRooms, open]);

  const selectedRooms = eligibleRooms.filter((room) => roomStates[room.id]?.selected);
  const totalRemovedCharge = selectedRooms.reduce((total, room) => {
    const nextCheckOut = roomStates[room.id]?.checkOut ?? room.checkOut;
    const removedNights = Math.max(0, differenceInCalendarDays(new Date(`${room.checkOut}T12:00:00`), new Date(`${nextCheckOut}T12:00:00`)));
    return total + BigInt(room.nightlyRateMinor) * BigInt(removedNights);
  }, 0n);
  const hasRemovableCharge = totalRemovedCharge > 0n;

  const submit = () => {
    const effectiveFolioAdjustment = hasRemovableCharge ? folioAdjustment : "keep_charges";
    if (!effectiveFolioAdjustment) return;
    onConfirm({
      folioAdjustment: effectiveFolioAdjustment,
      rooms: selectedRooms.map((room) => ({
        bookingRoomId: room.id,
        checkOut: roomStates[room.id]?.checkOut ?? changeDay(room.checkOut, -1),
      })),
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !isPending && onOpenChange(nextOpen)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-900">Konaklamayı kısalt</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">Odaları ve daha erken planlanan çıkış tarihlerini seçin.</Dialog.Description>
            </div>
            <Dialog.Close className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100" aria-label="Kapat" disabled={isPending}><X size={18} /></Dialog.Close>
          </div>

          {eligibleRooms.length === 0 ? <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">Çıkışı yarından sonraya planlanmış, kısaltılabilir aktif oda bulunmuyor. Bugünkü ayrılış için check-out işlemini kullanın.</div> : <div className="mt-5 space-y-3">
            {eligibleRooms.map((room) => {
              const state = roomStates[room.id] ?? { selected: false, checkOut: changeDay(room.checkOut, -1) };
              const removedNights = Math.max(0, differenceInCalendarDays(new Date(`${room.checkOut}T12:00:00`), new Date(`${state.checkOut}T12:00:00`)));
              const removedCharge = BigInt(room.nightlyRateMinor) * BigInt(removedNights);
              const hasRoomCharge = BigInt(room.nightlyRateMinor) > 0n;
              return <div key={room.id} className="rounded-xl border border-slate-200 p-3">
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={state.selected} disabled={isPending} onChange={(event) => setRoomStates((current) => ({ ...current, [room.id]: { ...state, selected: event.target.checked } }))} className="mt-1 size-4 accent-teal-700" />
                  <span className="flex min-w-0 flex-1 items-start gap-2"><BedDouble size={17} className="mt-0.5 shrink-0 text-slate-400" /><span><strong className="block text-sm text-slate-900">Oda {room.roomName}</strong><span className="mt-0.5 block text-xs text-slate-500">Mevcut çıkış: {room.checkOut}</span></span></span>
                </label>
                {state.selected && <div className="mt-3 border-t border-slate-100 pt-3">
                  <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor={`shortening-${room.id}`}>Yeni çıkış tarihi</label>
                  <DatePicker id={`shortening-${room.id}`} value={state.checkOut} minDate={changeDay(businessDate, 1)} maxDate={changeDay(room.checkOut, -1)} showTodayShortcut={false} ariaLabel={`Oda ${room.roomName} yeni çıkış tarihi`} disabled={isPending} onValueChange={(checkOut) => setRoomStates((current) => ({ ...current, [room.id]: { ...state, checkOut } }))} />
                  <p className="mb-0 mt-2 text-xs text-slate-500">{removedNights} gece azalır · {hasRoomCharge ? <strong className="text-slate-700">{formatMoney(removedCharge, booking.currency)}</strong> : <strong className="text-amber-700">Kayıtlı oda ücreti yok</strong>}</p>
                </div>}
              </div>;
            })}
          </div>}

          {eligibleRooms.length > 0 && selectedRooms.length > 0 && hasRemovableCharge && <fieldset className="mt-5 space-y-2">
            <legend className="mb-2 text-sm font-semibold text-slate-900">Kullanılmayan gece ücretleri</legend>
            <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3 has-[:checked]:border-teal-500 has-[:checked]:bg-teal-50"><input type="radio" name="folio-adjustment" value="remove_unused_nights" checked={folioAdjustment === "remove_unused_nights"} onChange={() => setFolioAdjustment("remove_unused_nights")} disabled={isPending} className="mt-1 accent-teal-700" /><span><strong className="block text-sm text-slate-900">Folyodan düş</strong><span className="mt-0.5 block text-xs leading-5 text-slate-500">{formatMoney(totalRemovedCharge, booking.currency)} tutarında indirim hareketi oluşturulur.</span></span></label>
            <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3 has-[:checked]:border-teal-500 has-[:checked]:bg-teal-50"><input type="radio" name="folio-adjustment" value="keep_charges" checked={folioAdjustment === "keep_charges"} onChange={() => setFolioAdjustment("keep_charges")} disabled={isPending} className="mt-1 accent-teal-700" /><span><strong className="block text-sm text-slate-900">Mevcut ücreti koru</strong><span className="mt-0.5 block text-xs leading-5 text-slate-500">Çıkış tarihi değişir ancak folyo bakiyesi değiştirilmez.</span></span></label>
          </fieldset>}

          {selectedRooms.length > 0 && !hasRemovableCharge && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900"><strong className="block">Düşülecek oda ücreti bulunmuyor.</strong>Seçilen odalarda kayıtlı gecelik fiyat olmadığı için yalnız çıkış tarihi değiştirilecek; folyo bakiyesi etkilenmeyecek.</div>}

          {selectedRooms.length > 0 && hasRemovableCharge && folioAdjustment && <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950"><CircleAlert size={18} className="mt-0.5 shrink-0" /><p className="m-0 text-sm leading-5">Seçilen odalar yeni çıkış tarihinde envantere açılır. {folioAdjustment === "remove_unused_nights" ? `${formatMoney(totalRemovedCharge, booking.currency)} folyodan düşülür.` : "Mevcut folyo ücreti korunur."}</p></div>}
          {errorMessage && <p className="mb-0 mt-4 text-sm text-red-600">{errorMessage}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>Vazgeç</Button>
            <Button type="button" onClick={submit} disabled={isPending || selectedRooms.length === 0 || hasRemovableCharge && !folioAdjustment}>{isPending ? "Kısaltılıyor…" : "Konaklamayı kısalt"}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

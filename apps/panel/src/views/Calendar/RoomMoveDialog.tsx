import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CircleAlert, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { RoomMoveReason } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { Select } from "../../components/ui/Select.js";
import { apiRequest } from "../../lib/api.js";
import type { AvailableRoom, RoomMoveDialogProps, RoomMoveReasonOption } from "./RoomMoveDialog.types.js";
import { isComplimentaryUpgradeEligible } from "./roomMove.js";

const reasonOptions: RoomMoveReasonOption[] = [
  { value: "guest_request", label: "Misafir talebi" },
  { value: "maintenance", label: "Bakım ihtiyacı" },
  { value: "room_issue", label: "Oda sorunu" },
  { value: "operational", label: "Operasyonel neden" },
  { value: "complimentary_upgrade", label: "Ücretsiz upgrade" },
  { value: "other", label: "Diğer" },
];

export function RoomMoveDialog({ booking, rooms, propertyId, businessDate, open, isPending, errorMessage, onOpenChange, onConfirm }: RoomMoveDialogProps) {
  const activeRooms = useMemo(() => booking.rooms.filter((room) => room.occupancyStatus === "checked_in"), [booking.rooms]);
  const [bookingRoomId, setBookingRoomId] = useState("");
  const [targetRoomId, setTargetRoomId] = useState("");
  const [reason, setReason] = useState<RoomMoveReason | "">("");
  const [note, setNote] = useState("");
  const sourceRoom = activeRooms.find((room) => room.id === bookingRoomId);
  const sourceInventoryRoom = rooms.find((room) => room.id === sourceRoom?.roomId);
  const targetRoom = rooms.find((room) => room.id === targetRoomId);
  const isHigherRoomType = isComplimentaryUpgradeEligible(sourceInventoryRoom, targetRoom);
  const availabilityQuery = useQuery({
    queryKey: ["room-move-availability", propertyId, businessDate, sourceRoom?.checkOut],
    queryFn: () => apiRequest<AvailableRoom[]>(`/rooms/availability?${new URLSearchParams({ propertyId, from: businessDate, to: sourceRoom?.checkOut ?? businessDate }).toString()}`),
    enabled: open && Boolean(sourceRoom && sourceRoom.checkOut > businessDate),
  });

  useEffect(() => {
    if (!open) return;
    setBookingRoomId(activeRooms[0]?.id ?? "");
    setTargetRoomId("");
    setReason("");
    setNote("");
  }, [activeRooms, open]);

  useEffect(() => {
    setTargetRoomId("");
  }, [bookingRoomId]);

  useEffect(() => {
    if (reason === "complimentary_upgrade" && !isHigherRoomType) setReason("");
  }, [isHigherRoomType, reason]);

  const assignedGuests = sourceRoom ? booking.guests.filter((guest) => guest.roomId === sourceRoom.roomId) : [];
  const adultCount = assignedGuests.filter((guest) => guest.occupancyType === "adult").length;
  const childCount = assignedGuests.filter((guest) => guest.occupancyType === "child").length;
  const availableIds = new Set((availabilityQuery.data ?? []).map((room) => room.id));
  const targetOptions = rooms.filter((room) => room.id !== sourceRoom?.roomId && availableIds.has(room.id)).map((room) => {
    const isReady = room.housekeepingStatus === "clean" || room.housekeepingStatus === "inspected";
    const hasCapacity = room.capacityAdults >= adultCount && room.capacityChildren >= childCount;
    const detail = !isReady ? " · Hazır değil" : !hasCapacity ? " · Kapasite yetersiz" : ` · ${room.roomTypeName}`;
    return { value: room.id, label: `Oda ${room.name}${detail}`, disabled: !isReady || !hasCapacity };
  });

  const submit = () => {
    if (!bookingRoomId || !targetRoomId || !reason) return;
    onConfirm({ bookingRoomId, targetRoomId, reason, ...(note.trim() ? { note: note.trim() } : {}) });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !isPending && onOpenChange(nextOpen)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-900">Oda değiştir</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">Konaklayanları kalan konaklama süresi için başka bir odaya taşıyın.</Dialog.Description>
            </div>
            <Dialog.Close className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100" aria-label="Kapat" disabled={isPending}><X size={18} /></Dialog.Close>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">Değiştirilecek oda</label>
              <Select value={bookingRoomId} onValueChange={setBookingRoomId} options={activeRooms.map((room) => ({ value: room.id, label: `Oda ${room.roomName} · Çıkış ${room.checkOut}` }))} ariaLabel="Değiştirilecek oda" disabled={isPending || activeRooms.length === 1} />
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              <div className="rounded-lg bg-slate-50 px-3 py-2"><span className="block text-[11px] text-slate-400">Mevcut oda</span><strong className="block text-sm text-slate-800">{sourceRoom ? `Oda ${sourceRoom.roomName}` : "—"}</strong><span className="mt-0.5 block text-[11px] text-slate-500">{sourceInventoryRoom?.roomTypeName ?? "Oda tipi yok"}</span></div>
              <ArrowRight className="mb-3 text-slate-400" size={18} />
              <div className="rounded-lg bg-teal-50 px-3 py-2"><span className="block text-[11px] text-teal-600">Yeni oda</span><strong className="block text-sm text-teal-900">{targetRoom ? `Oda ${targetRoom.name}` : "Seçilmedi"}</strong><span className="mt-0.5 block text-[11px] text-teal-700">{targetRoom?.roomTypeName ?? "Oda tipi seçilmedi"}</span></div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">Yeni oda</label>
              <Select value={targetRoomId} onValueChange={setTargetRoomId} options={targetOptions} placeholder={availabilityQuery.isLoading ? "Müsait odalar yükleniyor…" : "Müsait oda seçin"} ariaLabel="Yeni oda" disabled={isPending || availabilityQuery.isLoading || !sourceRoom} />
              {isHigherRoomType && <p className="mb-0 mt-1.5 text-xs font-medium text-teal-700">Daha yüksek fiyatlı oda tipi seçildi; ücretsiz upgrade olarak kaydedilebilir.</p>}
              {!availabilityQuery.isLoading && sourceRoom && targetOptions.length === 0 && <p className="mb-0 mt-1.5 text-xs text-amber-700">Kalan konaklama süresi için uygun ve müsait oda bulunamadı.</p>}
              {availabilityQuery.error && <p className="mb-0 mt-1.5 text-xs text-red-600">Müsait odalar yüklenemedi.</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">Değişiklik nedeni</label>
              <Select value={reason} onValueChange={(value) => setReason(value as RoomMoveReason)} options={reasonOptions.map((option) => option.value === "complimentary_upgrade" ? { ...option, disabled: !isHigherRoomType } : option)} placeholder="Neden seçin" ariaLabel="Oda değişikliği nedeni" disabled={isPending} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="room-move-note">Açıklama <span className="font-normal text-slate-400">(isteğe bağlı)</span></label>
              <textarea id="room-move-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={3} disabled={isPending} placeholder="Oda değişikliğine ilişkin kısa bir not ekleyin" className="focus-ring w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50" />
            </div>
          </div>

          <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <p className="m-0 text-sm leading-5">Bu odadaki {assignedGuests.length} konaklayan birlikte taşınır. Tarihler, gecelik fiyat ve folyo değişmez; mevcut oda temizlik için <strong>Kirli</strong> durumuna alınır.</p>
          </div>
          {errorMessage && <p className="mb-0 mt-4 text-sm text-red-600">{errorMessage}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>Vazgeç</Button>
            <Button type="button" onClick={submit} disabled={isPending || !targetRoomId || !reason}>{isPending ? "Taşınıyor…" : "Odayı değiştir"}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

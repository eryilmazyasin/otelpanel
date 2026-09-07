import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BedDouble, CircleAlert, DoorOpen, Pencil, Plus, Users } from "lucide-react";
import { useState } from "react";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Room } from "../../types.js";
import { RoomFormDrawer } from "./RoomFormDrawer.js";
import { RoomTypeFormDrawer } from "./RoomTypeFormDrawer.js";
import type { RoomType } from "./Rooms.types.js";

export function RoomsPage() {
  const property = useAuthStore((state) => state.session?.property);
  const propertyId = property?.id;
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [selectedRoomType, setSelectedRoomType] = useState<RoomType | null>(null);
  const [roomDrawerOpen, setRoomDrawerOpen] = useState(false);
  const [roomTypeDrawerOpen, setRoomTypeDrawerOpen] = useState(false);

  const roomTypesQuery = useQuery({
    queryKey: ["room-types", propertyId],
    queryFn: () => apiRequest<RoomType[]>(`/room-types?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId, "inventory"],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}&includeInactive=true`),
    enabled: Boolean(propertyId),
  });
  const statusMutation = useMutation({
    mutationFn: ({ roomId, isActive }: { roomId: string; isActive: boolean }) => apiRequest(`/rooms/${roomId}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["rooms", propertyId] }),
        queryClient.invalidateQueries({ queryKey: ["bookings", propertyId] }),
      ]);
    },
  });

  const roomTypes = roomTypesQuery.data ?? [];
  const rooms = roomsQuery.data ?? [];
  const activeRoomCount = rooms.filter((room) => room.isActive).length;

  const openNewRoom = () => {
    setSelectedRoom(null);
    setRoomDrawerOpen(true);
  };
  const openRoom = (room: Room) => {
    setSelectedRoom(room);
    setRoomDrawerOpen(true);
  };
  const openNewRoomType = () => {
    setSelectedRoomType(null);
    setRoomTypeDrawerOpen(true);
  };
  const openRoomType = (roomType: RoomType) => {
    setSelectedRoomType(roomType);
    setRoomTypeDrawerOpen(true);
  };
  const changeRoomStatus = async (room: Room) => {
    if (room.isActive && !await confirm({
      title: `${room.name} odasını pasife al`,
      description: "Oda yeni rezervasyonlarda gösterilmeyecektir. Aktif rezervasyonu varsa işlem reddedilir.",
      confirmLabel: "Pasife al",
      variant: "danger",
    })) return;
    statusMutation.mutate({ roomId: room.id, isActive: !room.isActive });
  };

  return (
    <PageContainer className="flex flex-col gap-6 pb-24 lg:pb-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-sm font-medium text-teal-700">Ayarlar</p>
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Oda ve envanter</h1>
          <p className="mb-0 mt-2 text-sm text-slate-500">Oda tiplerini, fiziksel odaları ve satış durumlarını yönetin.</p>
        </div>
        <Button onClick={openNewRoom} disabled={roomTypes.length === 0}><Plus size={16} /> Yeni oda</Button>
      </div>

      {statusMutation.error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <CircleAlert size={17} /> {statusMutation.error.message}
        </div>
      )}

      <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[320px_1fr]">
        <section className="h-fit rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="m-0 text-base font-semibold text-slate-900">Oda tipleri</h2>
              <p className="mb-0 mt-1 text-xs text-slate-500">{roomTypes.length} kategori</p>
            </div>
            <Button size="sm" variant="secondary" onClick={openNewRoomType}><Plus size={14} /> Ekle</Button>
          </div>
          <div className="divide-y divide-slate-100">
            {roomTypes.map((roomType) => (
              <button key={roomType.id} onClick={() => openRoomType(roomType)} className="focus-ring flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50">
                <div>
                  <p className="m-0 text-sm font-medium text-slate-900">{roomType.name}</p>
                  <p className="mb-0 mt-1 flex items-center gap-1 text-xs text-slate-500"><Users size={13} /> {roomType.capacityAdults} yetişkin{roomType.capacityChildren > 0 ? ` + ${roomType.capacityChildren} çocuk` : ""}</p>
                  <p className="mb-0 mt-1 text-xs font-medium text-slate-600">{new Intl.NumberFormat("tr-TR", { style: "currency", currency: property?.currency ?? "TRY" }).format(Number(roomType.defaultNightlyRateMinor) / 100)} / gece</p>
                </div>
                <Pencil size={15} className="text-slate-400" />
              </button>
            ))}
            {!roomTypesQuery.isLoading && roomTypes.length === 0 && <p className="m-0 p-5 text-sm text-slate-500">Önce ilk oda tipinizi oluşturun.</p>}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="m-0 text-base font-semibold text-slate-900">Odalar</h2>
              <p className="mb-0 mt-1 text-xs text-slate-500">{activeRoomCount} aktif · {rooms.length - activeRoomCount} pasif</p>
            </div>
            <DoorOpen size={19} className="text-slate-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                <tr><th className="px-5 py-3">Oda</th><th className="px-5 py-3">Tip</th><th className="px-5 py-3">Kat</th><th className="px-5 py-3">Durum</th><th className="px-5 py-3 text-right">İşlem</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rooms.map((room) => (
                  <tr key={room.id} className={cn(!room.isActive && "bg-slate-50/70 text-slate-500")}>
                    <td className="px-5 py-4"><span className="flex items-center gap-2 font-medium"><BedDouble size={16} className="text-teal-700" /> {room.name}</span></td>
                    <td className="px-5 py-4">{room.roomTypeName}</td>
                    <td className="px-5 py-4">{room.floor || "—"}</td>
                    <td className="px-5 py-4"><span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", room.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600")}>{room.isActive ? "Aktif" : "Pasif"}</span></td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => openRoom(room)}><Pencil size={14} /> Düzenle</Button>
                        <Button size="sm" variant="secondary" disabled={statusMutation.isPending} onClick={() => changeRoomStatus(room)}>{room.isActive ? "Pasife al" : "Aktifleştir"}</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!roomsQuery.isLoading && rooms.length === 0 && <div className="p-10 text-center text-sm text-slate-500">Henüz oda eklenmemiş.</div>}
        </section>
      </div>

      <RoomFormDrawer room={selectedRoom} roomTypes={roomTypes} open={roomDrawerOpen} onOpenChange={setRoomDrawerOpen} />
      <RoomTypeFormDrawer roomType={selectedRoomType} open={roomTypeDrawerOpen} onOpenChange={setRoomTypeDrawerOpen} />
    </PageContainer>
  );
}

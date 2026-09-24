import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { BedDouble, CalendarDays, CalendarOff, DoorOpen, MoreHorizontal, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useState } from "react";

import { getBusinessDate, type RoomOutOfService } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
import { ActionMenu } from "../../components/ui/ActionMenu.js";
import { Button } from "../../components/ui/Button.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { TabBar } from "../../components/ui/TabBar.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Room } from "../../types.js";
import { RoomFormDrawer } from "./RoomFormDrawer.js";
import { RoomOutOfServiceDialog } from "./RoomOutOfServiceDialog.js";
import { RoomTypeFormDrawer } from "./RoomTypeFormDrawer.js";
import { SeasonalRateFormDrawer } from "./SeasonalRateFormDrawer.js";
import type { RoomInventoryTab, RoomType, SeasonalRate } from "./Rooms.types.js";

const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });

export function RoomsPage() {
  const property = useAuthStore((state) => state.session?.property);
  const propertyId = property?.id;
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [selectedRoomType, setSelectedRoomType] = useState<RoomType | null>(null);
  const [selectedSeasonalRate, setSelectedSeasonalRate] = useState<SeasonalRate | null>(null);
  const [roomDrawerOpen, setRoomDrawerOpen] = useState(false);
  const [roomTypeDrawerOpen, setRoomTypeDrawerOpen] = useState(false);
  const [seasonalRateDrawerOpen, setSeasonalRateDrawerOpen] = useState(false);
  const [outOfServiceRoom, setOutOfServiceRoom] = useState<Room | null>(null);
  const [activeTab, setActiveTab] = useState<RoomInventoryTab>("rooms");

  const roomTypesQuery = useQuery({
    queryKey: ["room-types", propertyId],
    queryFn: () => apiRequest<RoomType[]>(`/room-types?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId, "inventory"],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}&includeInactive=true`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const outOfServiceQuery = useQuery({
    queryKey: ["room-out-of-service", propertyId],
    queryFn: () => apiRequest<RoomOutOfService[]>(`/rooms/out-of-service?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const seasonalRatesQuery = useQuery({
    queryKey: ["seasonal-rates", propertyId],
    queryFn: () => apiRequest<SeasonalRate[]>(`/seasonal-rates?propertyId=${propertyId}`),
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
  const cancelOutOfServiceMutation = useMutation({
    mutationFn: (entryId: string) => apiRequest<RoomOutOfService>(`/rooms/out-of-service/${entryId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["room-out-of-service", propertyId] }),
        queryClient.invalidateQueries({ queryKey: ["room-move-availability", propertyId] }),
      ]);
    },
  });
  const deleteSeasonalRateMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/seasonal-rates/${id}`, { method: "DELETE" }),
    onSuccess: async () => { await seasonalRatesQuery.refetch(); },
  });

  const roomTypes = roomTypesQuery.data ?? [];
  const rooms = roomsQuery.data ?? [];
  const outOfServiceEntries = outOfServiceQuery.data ?? [];
  const seasonalRates = seasonalRatesQuery.data ?? [];
  const inventoryLoading = roomTypesQuery.isLoading || roomsQuery.isLoading;
  const isInventoryEmpty = roomTypesQuery.isSuccess && roomsQuery.isSuccess && roomTypes.length === 0 && rooms.length === 0;
  const activeRoomCount = rooms.filter((room) => room.isActive).length;
  const businessDate = property ? getBusinessDate(new Date(), property.timezone, property.businessDayCutoff) : "";
  const activeOutOfServiceCount = outOfServiceEntries.filter((entry) => !entry.cancelledAt && entry.endsOn > businessDate).length;
  const inventoryTabs = [
    { value: "rooms" as const, label: "Odalar ve oda tipleri", icon: DoorOpen, panelId: "inventory-rooms" },
    { value: "seasonalRates" as const, label: "Sezon fiyatları", icon: CalendarDays, panelId: "inventory-seasonalRates" },
    { value: "outOfService" as const, label: "Satış dışı dönemler", icon: CalendarOff, panelId: "inventory-outOfService" },
  ];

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
    if (room.isActive) {
      const statusChanged = await confirm({
        title: `${room.name} odasını pasife al`,
        description: "Oda yeni rezervasyonlarda gösterilmeyecektir. Onaylanmış veya devam eden rezervasyon varsa önce rezervasyonu taşımanız, iptal etmeniz ya da konaklamayı tamamlamanız gerekir.",
        confirmLabel: "Pasife al",
        variant: "danger",
        onConfirm: async () => {
          await statusMutation.mutateAsync({ roomId: room.id, isActive: false });
        },
      });
      if (!statusChanged) statusMutation.reset();
      return;
    }
    statusMutation.mutate({ roomId: room.id, isActive: !room.isActive });
  };
  const cancelOutOfService = async (entry: RoomOutOfService) => {
    if (!await confirm({
      title: "Satış dışı kaydı iptal et",
      description: `Oda ${entry.roomName}, ${formatDate(entry.startsOn)}–${formatDate(entry.endsOn)} tarihleri için yeniden rezervasyona açılacaktır. Geçmiş işlem kaydı korunur.`,
      confirmLabel: "Kaydı iptal et",
      variant: "danger",
    })) return;
    cancelOutOfServiceMutation.mutate(entry.id);
  };
  const deleteSeasonalRate = async (entry: SeasonalRate) => {
    if (!await confirm({
      title: "Sezon fiyatını sil",
      description: `${entry.roomTypeName} için ${entry.startsOn}–${entry.endsOn} dönemindeki fiyat kaydı silinecek. Rezervasyonlardaki kayıtlı fiyatlar korunur.`,
      confirmLabel: "Sil",
      variant: "danger",
    })) return;
    deleteSeasonalRateMutation.mutate(entry.id);
  };

  return (
    <PageContainer className="flex flex-col gap-6 pb-24 lg:pb-0">
      <PageHeader title="Oda ve envanter" description="Oda tiplerini, fiziksel odaları ve satış durumlarını yönetin." icon={<DoorOpen size={21} />} />

      {(statusMutation.error || cancelOutOfServiceMutation.error || deleteSeasonalRateMutation.error || roomTypesQuery.error || roomsQuery.error || outOfServiceQuery.error || seasonalRatesQuery.error) && <ErrorState
        message={(statusMutation.error ?? cancelOutOfServiceMutation.error ?? deleteSeasonalRateMutation.error ?? roomTypesQuery.error ?? roomsQuery.error ?? outOfServiceQuery.error ?? seasonalRatesQuery.error)?.message}
        onAction={() => {
          statusMutation.reset();
          cancelOutOfServiceMutation.reset();
          void Promise.all([roomTypesQuery.refetch(), roomsQuery.refetch(), outOfServiceQuery.refetch(), seasonalRatesQuery.refetch()]);
        }}
      />}

      {inventoryLoading ? <LoadingState label="Odalar yükleniyor…" className="min-h-64" /> : isInventoryEmpty ? <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-200/50 sm:p-8">
        <div className="flex max-w-2xl flex-col gap-5">
          <div>
            <span className="inline-flex rounded-lg bg-teal-50 p-2 text-teal-700"><BedDouble size={21} /></span>
            <h2 className="mb-0 mt-4 text-lg font-semibold text-slate-900">Önce odalarınızı hazırlayın</h2>
            <p className="mb-0 mt-2 text-sm leading-6 text-slate-600">Takvimde odaların görünmesi ve rezervasyon alabilmeniz için önce bir oda tipi, ardından fiziksel odalarınızı ekleyin.</p>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2">
            <li className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
              <span className="text-xs font-semibold text-teal-700">1. ADIM</span>
              <p className="mb-0 mt-1 text-sm font-semibold text-slate-900">Oda tipi oluşturun</p>
              <p className="mb-0 mt-1 text-xs leading-5 text-slate-600">Örneğin Standart veya Deluxe; kapasiteyi ve varsayılan gecelik fiyatı belirleyin.</p>
            </li>
            <li className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <span className="text-xs font-semibold text-slate-500">2. ADIM</span>
              <p className="mb-0 mt-1 text-sm font-semibold text-slate-900">Odaları ekleyin</p>
              <p className="mb-0 mt-1 text-xs leading-5 text-slate-600">Oda numarası veya adıyla fiziksel odaları ilgili tipe bağlayın.</p>
            </li>
          </ol>
          <div><Button onClick={openNewRoomType}><Plus size={16} /> İlk oda tipini ekle</Button></div>
        </div>
      </section> : <>
      <TabBar tabs={inventoryTabs} value={activeTab} onValueChange={setActiveTab} ariaLabel="Envanter bölümü" />

      {activeTab === "rooms" && <div id="inventory-rooms" role="tabpanel" aria-label="Odalar ve oda tipleri" className="grid min-w-0 items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="m-0 text-base font-semibold text-slate-900">Odalar</h2>
              <p className="mb-0 mt-1 text-xs text-slate-500">{activeRoomCount} aktif · {rooms.length - activeRoomCount} pasif</p>
            </div>
            <Button size="sm" onClick={openNewRoom} disabled={roomTypes.length === 0}><Plus size={14} /> Yeni oda</Button>
          </div>
          {roomsQuery.isLoading && <LoadingState embedded label="Odalar yükleniyor…" />}
          {rooms.length > 0 && <>
            <div className="hidden lg:block">
            <table className="w-full table-fixed border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                <tr><th className="w-[18%] px-4 py-3">Oda</th><th className="w-[22%] px-4 py-3">Tip</th><th className="w-[10%] px-4 py-3">Kat</th><th className="w-[14%] px-4 py-3">Durum</th><th className="w-[36%] px-4 py-3 text-right">İşlem</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rooms.map((room) => (
                  <tr key={room.id} className={cn(!room.isActive && "bg-slate-50/70 text-slate-500")}>
                    <td className="px-4 py-4"><span className="flex items-center gap-2 font-medium"><BedDouble size={16} className="shrink-0 text-teal-700" /><span className="truncate">{room.name}</span></span></td>
                    <td className="truncate px-4 py-4" title={room.roomTypeName}>{room.roomTypeName}</td>
                    <td className="truncate px-4 py-4">{room.floor || "—"}</td>
                    <td className="px-4 py-4"><span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", room.isActive ? "bg-teal-50 text-teal-700" : "bg-slate-200 text-slate-600")}>{room.isActive ? "Aktif" : "Pasif"}</span></td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" className="size-8 shrink-0 p-0 2xl:w-auto 2xl:px-2" aria-label={`${room.name} odasını düzenle`} title="Düzenle" onClick={() => openRoom(room)}><Pencil size={14} /><span className="hidden 2xl:inline">Düzenle</span></Button>
                        <Button size="sm" variant="ghost" className="size-8 shrink-0 p-0 2xl:w-auto 2xl:px-2" aria-label={`${room.name} odasını satış dışı bırak`} title="Satış dışı bırak" disabled={!room.isActive} onClick={() => setOutOfServiceRoom(room)}><CalendarOff size={14} /><span className="hidden 2xl:inline">Satış dışı</span></Button>
                        <Button size="sm" variant="secondary" className="w-24 shrink-0 whitespace-nowrap" disabled={statusMutation.isPending} onClick={() => changeRoomStatus(room)}>{room.isActive ? "Pasife al" : "Aktifleştir"}</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            <div className="divide-y divide-slate-100 lg:hidden">
              {rooms.map((room) => <article key={room.id} className={cn("flex items-center justify-between gap-3 px-4 py-3", !room.isActive && "bg-slate-50/70")}>
                <div className="min-w-0 flex-1">
                  <p className="m-0 flex items-center gap-2 text-sm font-semibold text-slate-900"><BedDouble size={16} className="shrink-0 text-teal-700" /><span className="truncate">Oda {room.name}</span></p>
                  <p className="mb-0 mt-1 truncate text-xs text-slate-500" title={room.roomTypeName}>{room.roomTypeName}{room.floor ? ` · ${room.floor}. kat` : ""}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", room.isActive ? "bg-teal-50 text-teal-700" : "bg-slate-200 text-slate-600")}>{room.isActive ? "Aktif" : "Pasif"}</span>
                  <ActionMenu
                    trigger={<Button type="button" size="sm" variant="secondary" className="size-9 p-0" aria-label={`${room.name} oda işlemleri`} title="Oda işlemleri"><MoreHorizontal size={18} /></Button>}
                    ariaLabel={`${room.name} oda işlemleri`}
                    items={[
                      { label: "Düzenle", icon: <Pencil size={15} />, onSelect: () => openRoom(room) },
                      { label: "Satış dışı bırak", icon: <CalendarOff size={15} />, disabled: !room.isActive, onSelect: () => setOutOfServiceRoom(room) },
                      { label: room.isActive ? "Pasife al" : "Aktifleştir", icon: <DoorOpen size={15} />, separatorBefore: true, disabled: statusMutation.isPending, onSelect: () => { void changeRoomStatus(room); } },
                    ]}
                  />
                </div>
              </article>)}
            </div>
          </>}
          {!roomsQuery.isLoading && rooms.length === 0 && <EmptyState embedded title="Henüz oda eklenmemiş" description={roomTypes.length > 0 ? "Oda tipiniz hazır. Şimdi ilk fiziksel odayı ekleyin." : "Önce oda tipinizi oluşturun, ardından fiziksel odalarınızı ekleyin."} icon={<DoorOpen size={28} />} actions={roomTypes.length > 0 ? <Button size="sm" variant="secondary" onClick={openNewRoom}><Plus size={14} />Oda ekle</Button> : undefined} />}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white 2xl:sticky 2xl:top-16">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="m-0 text-base font-semibold text-slate-900">Oda tipleri</h2>
              <p className="mb-0 mt-1 text-xs text-slate-500">{roomTypes.length} kategori</p>
            </div>
            <Button size="sm" onClick={openNewRoomType}><Plus size={14} /> Yeni oda tipi</Button>
          </div>
          {roomTypesQuery.isLoading && <LoadingState embedded className="min-h-32" label="Oda tipleri yükleniyor…" />}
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
      </div>}

      {activeTab === "seasonalRates" && <section id="inventory-seasonalRates" role="tabpanel" aria-label="Sezon fiyatları" className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div><h2 className="m-0 text-base font-semibold text-slate-900">Sezon fiyatları</h2><p className="mb-0 mt-1 text-xs text-slate-500">Tarih aralığına göre oda tipi gecelik fiyatları</p></div>
          <Button size="sm" onClick={() => { setSelectedSeasonalRate(null); setSeasonalRateDrawerOpen(true); }} disabled={roomTypes.length === 0}><Plus size={14} /> Yeni sezon fiyatı</Button>
        </div>
        {seasonalRatesQuery.isLoading && <LoadingState embedded label="Sezon fiyatları yükleniyor…" />}
        {seasonalRates.length > 0 && <div className="divide-y divide-slate-100">
          {seasonalRates.map((entry) => <article key={entry.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="m-0 text-sm font-semibold text-slate-900">{entry.name}</p><p className="mb-0 mt-1 text-xs text-slate-500">{entry.roomTypeName} · {entry.startsOn} – {entry.endsOn} (bitiş hariç)</p><p className="mb-0 mt-1 text-xs text-slate-600">Hafta içi {new Intl.NumberFormat("tr-TR", { style: "currency", currency: property?.currency ?? "TRY" }).format(Number(entry.weekdayNightlyRateMinor) / 100)} · Cuma/Cumartesi {new Intl.NumberFormat("tr-TR", { style: "currency", currency: property?.currency ?? "TRY" }).format(Number(entry.weekendNightlyRateMinor) / 100)}</p></div>
            <div className="flex items-center justify-end gap-1"><Button size="sm" variant="ghost" onClick={() => { setSelectedSeasonalRate(entry); setSeasonalRateDrawerOpen(true); }}><Pencil size={14} /> Düzenle</Button><Button size="sm" variant="ghost" className="text-red-600" onClick={() => deleteSeasonalRate(entry)} disabled={deleteSeasonalRateMutation.isPending}><Trash2 size={14} /> Sil</Button></div>
          </article>)}
        </div>}
        {!seasonalRatesQuery.isLoading && seasonalRates.length === 0 && <EmptyState embedded className="p-8" title="Sezon fiyatı bulunmuyor" description="Oda tipi ve tarih aralığı belirleyerek ilk sezon fiyatınızı ekleyin." icon={<CalendarOff size={26} />} />}
      </section>}

      {activeTab === "outOfService" && <section id="inventory-outOfService" role="tabpanel" aria-label="Satış dışı dönemler" className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div><h2 className="m-0 text-base font-semibold text-slate-900">Satış dışı dönemler</h2><p className="mb-0 mt-1 text-xs text-slate-500">Bakım veya operasyon nedeniyle rezervasyona kapatılan oda tarihleri</p></div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{activeOutOfServiceCount} aktif</span>
        </div>
        {outOfServiceQuery.isLoading && <LoadingState embedded label="Satış dışı dönemler yükleniyor…" />}
        {outOfServiceEntries.length > 0 && <>
          <div className="hidden lg:block">
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="px-5 py-3">Oda</th><th className="px-5 py-3">Tarih aralığı</th><th className="px-5 py-3">Neden</th><th className="px-5 py-3">Durum</th><th className="px-5 py-3 text-right">İşlem</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {outOfServiceEntries.map((entry) => {
                const status = entry.cancelledAt ? "İptal edildi" : entry.endsOn <= businessDate ? "Tamamlandı" : entry.startsOn <= businessDate ? "Devam ediyor" : "Planlandı";
                const statusClass = entry.cancelledAt ? "bg-slate-100 text-slate-500" : entry.endsOn <= businessDate ? "bg-slate-100 text-slate-600" : entry.startsOn <= businessDate ? "bg-orange-100 text-orange-800" : "bg-orange-50 text-orange-700";
                const canCancel = !entry.cancelledAt && entry.endsOn > businessDate;
                return <tr key={entry.id} className={cn(entry.cancelledAt && "opacity-60")}><td className="px-5 py-3 font-medium text-slate-900">Oda {entry.roomName}</td><td className="px-5 py-3 text-slate-600">{formatDate(entry.startsOn)} – {formatDate(entry.endsOn)}</td><td className="max-w-sm px-5 py-3 text-slate-600"><span className="block truncate" title={entry.reason}>{entry.reason}</span></td><td className="px-5 py-3"><span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", statusClass)}>{status}</span></td><td className="px-5 py-3 text-right">{canCancel ? <Button size="sm" variant="ghost" disabled={cancelOutOfServiceMutation.isPending} onClick={() => cancelOutOfService(entry)}>İptal et</Button> : <span className="text-xs text-slate-400">—</span>}</td></tr>;
              })}
            </tbody>
          </table>
          </div>
          <div className="divide-y divide-slate-100 lg:hidden">
            {outOfServiceEntries.map((entry) => {
              const status = entry.cancelledAt ? "İptal edildi" : entry.endsOn <= businessDate ? "Tamamlandı" : entry.startsOn <= businessDate ? "Devam ediyor" : "Planlandı";
              const statusClass = entry.cancelledAt ? "bg-slate-100 text-slate-500" : entry.endsOn <= businessDate ? "bg-slate-100 text-slate-600" : entry.startsOn <= businessDate ? "bg-orange-100 text-orange-800" : "bg-orange-50 text-orange-700";
              const canCancel = !entry.cancelledAt && entry.endsOn > businessDate;
              return <article key={entry.id} className={cn("p-4", entry.cancelledAt && "opacity-60")}>
                <div className="flex items-start justify-between gap-3"><div><p className="m-0 text-sm font-semibold text-slate-900">Oda {entry.roomName}</p><p className="mb-0 mt-1 text-xs text-slate-500">{formatDate(entry.startsOn)} – {formatDate(entry.endsOn)}</p></div><span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", statusClass)}>{status}</span></div>
                <p className="mb-0 mt-3 text-sm leading-5 text-slate-600">{entry.reason}</p>
                {canCancel && <div className="mt-3 border-t border-slate-100 pt-2"><Button size="sm" variant="ghost" disabled={cancelOutOfServiceMutation.isPending} onClick={() => cancelOutOfService(entry)}>Kaydı iptal et</Button></div>}
              </article>;
            })}
          </div>
        </>}
        {!outOfServiceQuery.isLoading && outOfServiceEntries.length === 0 && <EmptyState embedded className="p-8" title="Satış dışı oda bulunmuyor" description="Bakım veya operasyon için kapatılan dönemler burada görünecek." icon={<CalendarOff size={26} />} />}
      </section>}
      </>}

      <RoomFormDrawer room={selectedRoom} roomTypes={roomTypes} open={roomDrawerOpen} onOpenChange={setRoomDrawerOpen} />
      <RoomTypeFormDrawer roomType={selectedRoomType} open={roomTypeDrawerOpen} onOpenChange={setRoomTypeDrawerOpen} />
      <SeasonalRateFormDrawer seasonalRate={selectedSeasonalRate} roomTypes={roomTypes} open={seasonalRateDrawerOpen} onOpenChange={setSeasonalRateDrawerOpen} />
      <RoomOutOfServiceDialog room={outOfServiceRoom} businessDate={businessDate} open={Boolean(outOfServiceRoom)} onOpenChange={(open) => { if (!open) setOutOfServiceRoom(null); }} />
    </PageContainer>
  );
}

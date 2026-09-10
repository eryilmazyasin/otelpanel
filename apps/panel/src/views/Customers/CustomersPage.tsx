import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Mail, Phone, Plus, UserRound } from "lucide-react";
import { useDeferredValue, useState } from "react";

import type { CustomerStayStatus } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
import { Button } from "../../components/ui/Button.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import { CustomerCreateDrawer } from "./CustomerCreateDrawer.js";
import { CustomerDrawer } from "./CustomerDrawer.js";
import type { CustomerListItem, CustomerListResponse } from "./Customers.types.js";
import { customerStatusInfo } from "./customerStatusStyles.js";

const pageSize = 50;
const filterLabels: Record<CustomerStayStatus, string> = { all: "Tümü", occupied: "Konaklıyor", upcoming: "Yaklaşan", past: "Geçmiş", new: "Yeni", archived: "Arşiv" };
const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });

export function CustomersPage() {
  const propertyId = useAuthStore((state) => state.session?.property.id) ?? "";
  const [filter, setFilter] = useState<CustomerStayStatus>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerListItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const deferredSearch = useDeferredValue(search.trim());
  const customersQuery = useQuery({
    queryKey: ["customers", propertyId, deferredSearch, filter, page],
    queryFn: () => {
      const params = new URLSearchParams({ propertyId, search: deferredSearch, status: filter, limit: String(pageSize), offset: String(page * pageSize) });
      return apiRequest<CustomerListResponse>(`/guests?${params.toString()}`);
    },
    enabled: Boolean(propertyId),
  });
  const result = customersQuery.data;
  const items = result?.items ?? [];
  const selectCustomer = (customer: CustomerListItem) => { setSelectedCustomer(customer); setDrawerOpen(true); };
  const changeFilter = (value: CustomerStayStatus) => { setFilter(value); setPage(0); };
  const changeSearch = (value: string) => { setSearch(value); setPage(0); };
  const describeBooking = (customer: CustomerListItem) => {
    const booking = customer.relevantBooking;
    if (!booking) return "Rezervasyon bulunmuyor";
    if (customer.status === "occupied") return `${booking.roomNames.join(", ")} · Çıkış ${formatDate(booking.checkOut)}`;
    if (customer.status === "upcoming") return `${booking.roomNames.join(", ")} · Giriş ${formatDate(booking.checkIn)}`;
    return `${booking.roomNames.join(", ")} · ${formatDate(booking.checkIn)}–${formatDate(booking.checkOut)}`;
  };

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <PageHeader className="mb-5" eyebrow="Misafir ilişkileri" title="Misafirler" description="İletişim bilgilerine ve tesisinizdeki konaklama geçmişine hızlıca ulaşın." icon={<UserRound size={21} />} actions={<Button onClick={() => setCreateDrawerOpen(true)}><Plus size={15} /> Yeni misafir</Button>} />

      <div className="mb-4">
        <FilterToolbar
          options={(Object.keys(filterLabels) as CustomerStayStatus[]).map((status) => ({ value: status, label: filterLabels[status], count: result?.counts[status] ?? 0 }))}
          value={filter}
          onValueChange={changeFilter}
          filterLabel="Misafir konaklama durumu"
          compactFilterLabel="Konaklama"
          countNoun="misafir"
          searchValue={search}
          onSearchChange={changeSearch}
          searchLabel="Misafir ara"
          searchPlaceholder="Ad, telefon veya e-posta ara"
        />
      </div>

      {customersQuery.isLoading && <LoadingState label="Misafirler yükleniyor…" />}
      {customersQuery.error && <ErrorState message={customersQuery.error.message} onAction={() => customersQuery.refetch()} />}

      {!customersQuery.isLoading && !customersQuery.error && items.length > 0 && <>
        <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
          <table className="w-full table-fixed border-collapse text-left">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="w-[24%] px-4 py-3">Misafir</th><th className="w-[22%] px-4 py-3">İletişim</th><th className="w-[14%] px-4 py-3">Durum</th><th className="w-[24%] px-4 py-3">İlgili konaklama</th><th className="w-[12%] px-4 py-3 text-right">Kayıt</th><th className="w-[4%] px-1 py-3"><span className="sr-only">Detay</span></th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((customer) => <tr key={customer.id} onClick={() => selectCustomer(customer)} className="cursor-pointer text-sm transition hover:bg-slate-50">
                <td className="px-4 py-3"><span className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-700"><UserRound size={16} /></span><span className="min-w-0"><strong className="block truncate font-medium text-slate-900">{customer.firstName} {customer.lastName}</strong><span className="mt-0.5 block truncate text-xs text-slate-400">{customer.completedStayCount} tamamlanan konaklama</span></span></span></td>
                <td className="px-4 py-3 text-xs text-slate-600"><span className="block">{customer.phone || "Telefon yok"}</span><span className="mt-1 block truncate text-slate-400">{customer.email || "E-posta yok"}</span></td>
                <td className="px-4 py-3"><span className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs font-medium", customerStatusInfo[customer.status].className)}>{customerStatusInfo[customer.status].label}</span></td>
                <td className="truncate px-4 py-3 text-xs text-slate-600" title={describeBooking(customer)}>{describeBooking(customer)}</td>
                <td className="px-4 py-3 text-right text-sm font-medium text-slate-700">{customer.bookingCount}</td>
                <td className="px-1 py-2 text-right"><Button type="button" variant="ghost" className="size-10 p-0 text-slate-400" aria-label={`${customer.firstName} ${customer.lastName} misafir detayını aç`} onClick={(event) => { event.stopPropagation(); selectCustomer(customer); }}><ChevronRight size={16} aria-hidden="true" /></Button></td>
              </tr>)}
            </tbody>
          </table>
        </div>

        <div className="grid gap-2.5 md:hidden">
          {items.map((customer) => <button key={customer.id} type="button" onClick={() => selectCustomer(customer)} className="focus-ring relative rounded-xl border border-slate-200 bg-white py-4 pl-4 pr-10 text-left">
            <span className="flex items-start justify-between gap-3"><span className="flex items-center gap-2 font-medium text-slate-900"><UserRound size={16} className="text-teal-700" /> {customer.firstName} {customer.lastName}</span><span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-medium", customerStatusInfo[customer.status].className)}>{customerStatusInfo[customer.status].label}</span></span>
            <span className="mt-3 block text-xs text-slate-500">{describeBooking(customer)}</span>
            <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-400">{customer.phone && <span className="flex items-center gap-1"><Phone size={12} /> {customer.phone}</span>}{customer.email && <span className="flex items-center gap-1"><Mail size={12} /> {customer.email}</span>}</span>
            <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} aria-hidden="true" />
          </button>)}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>{result?.total ?? 0} misafir</span>
          <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={14} /> Önceki</Button><Button size="sm" variant="secondary" disabled={(page + 1) * pageSize >= (result?.total ?? 0)} onClick={() => setPage((current) => current + 1)}>Sonraki <ChevronRight size={14} /></Button></div>
        </div>
      </>}

      {!customersQuery.isLoading && !customersQuery.error && items.length === 0 && <EmptyState title="Misafir bulunamadı" description="Arama veya filtre seçiminizi değiştirin." icon={<UserRound size={28} />} />}

      <CustomerDrawer customer={selectedCustomer} propertyId={propertyId} open={drawerOpen} onOpenChange={setDrawerOpen} />
      <CustomerCreateDrawer propertyId={propertyId} open={createDrawerOpen} onOpenChange={setCreateDrawerOpen} />
    </PageContainer>
  );
}

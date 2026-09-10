import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Plus, ShieldCheck, UsersRound } from "lucide-react";
import { useState } from "react";

import type { PropertyMember, Role } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
import { Button } from "../../components/ui/Button.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { Select } from "../../components/ui/Select.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { TeamMemberUpdateVariables } from "./Team.types.js";
import { TeamMemberCreateDrawer } from "./TeamMemberCreateDrawer.js";
import { TeamMemberPasswordDrawer } from "./TeamMemberPasswordDrawer.js";

const roleLabels: Record<Role, string> = {
  owner: "İşletme sahibi",
  manager: "Yönetici",
  reception: "Resepsiyon",
  housekeeping: "Kat hizmetleri",
};
const editableRoleOptions = (["manager", "reception", "housekeeping"] as const).map((role) => ({ value: role, label: roleLabels[role] }));

export function TeamPage() {
  const session = useAuthStore((state) => state.session);
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [passwordMember, setPasswordMember] = useState<PropertyMember | null>(null);
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const membersQuery = useQuery({
    queryKey: ["property-members", session?.property.id],
    queryFn: () => apiRequest<PropertyMember[]>(`/properties/${session?.property.id}/members`),
    enabled: Boolean(session?.property.id),
  });
  const updateMutation = useMutation({
    mutationFn: ({ userId, input }: TeamMemberUpdateVariables) => apiRequest<PropertyMember>(`/properties/${session?.property.id}/members/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["property-members", session?.property.id] }),
  });
  const members = membersQuery.data ?? [];
  const activeMemberCount = members.filter((member) => member.isActive).length;

  const changeRole = async (member: PropertyMember, role: Exclude<Role, "owner">) => {
    if (member.role === role) return;
    await confirm({
      title: `${member.name} kullanıcısının rolünü değiştir`,
      description: `${roleLabels[member.role]} rolü ${roleLabels[role]} olarak değiştirilecektir. Yetkiler sunucuda hemen uygulanır; kullanıcının menüleri sayfa yenilendiğinde güncellenir.`,
      confirmLabel: "Rolü değiştir",
      onConfirm: async () => {
        await updateMutation.mutateAsync({ userId: member.userId, input: { role } });
      },
    });
  };

  const changeAccess = async (member: PropertyMember) => {
    await confirm({
      title: `${member.name} kullanıcısının erişimini ${member.isActive ? "pasife al" : "aktifleştir"}`,
      description: member.isActive
        ? "Kullanıcının bu tesise erişimi hemen durdurulacak ve açık oturumu geçersiz olacaktır. Geçmiş işlem kayıtları korunur."
        : "Kullanıcı mevcut kullanıcı adı ve parolasıyla bu tesise yeniden giriş yapabilecektir.",
      confirmLabel: member.isActive ? "Erişimi pasife al" : "Erişimi aktifleştir",
      variant: member.isActive ? "danger" : "primary",
      onConfirm: async () => {
        await updateMutation.mutateAsync({ userId: member.userId, input: { isActive: !member.isActive } });
      },
    });
  };

  return (
    <PageContainer className="flex flex-col gap-6 pb-24 lg:pb-0">
      <PageHeader eyebrow="Ayarlar" title="Ekip ve yetkiler" description="Bu tesise erişimi bulunan kullanıcıları ve görevlerini yönetin." icon={<UsersRound size={21} />} actions={<Button onClick={() => setCreateDrawerOpen(true)}><Plus size={16} /> Kullanıcı ekle</Button>} />

      {membersQuery.error && <ErrorState message={<>Ekip bilgileri yüklenemedi: {membersQuery.error.message}</>} onAction={() => membersQuery.refetch()} />}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="m-0 text-base font-semibold text-slate-900">Tesis kullanıcıları</h2>
            <p className="mb-0 mt-1 text-xs text-slate-500">{activeMemberCount} aktif kullanıcı</p>
          </div>
          <div className="grid size-10 place-items-center rounded-lg bg-teal-50 text-teal-700"><UsersRound size={19} /></div>
        </div>

        {membersQuery.isLoading && <LoadingState embedded label="Kullanıcılar yükleniyor…" />}
        {!membersQuery.isLoading && members.length === 0 && <EmptyState embedded title="Henüz ekip üyesi bulunmuyor" description="Tesiste görev alacak kullanıcıları davet ederek başlayın." icon={<UsersRound size={28} />} actions={<Button size="sm" variant="secondary" onClick={() => setCreateDrawerOpen(true)}><Plus size={14} />Kullanıcı ekle</Button>} />}
        {members.length > 0 && <>
          <div className="hidden lg:block">
            <table className="w-full table-fixed border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="w-[32%] px-5 py-3">Kullanıcı</th><th className="w-[22%] px-5 py-3">Rol</th><th className="w-[14%] px-5 py-3">Durum</th><th className="w-[32%] px-5 py-3 text-right">İşlem</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => (
                  <tr key={member.userId}>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{member.name.slice(0, 2).toLocaleUpperCase("tr-TR")}</div>
                        <div className="min-w-0"><p className="m-0 flex items-center gap-2 font-medium text-slate-900">{member.name}{member.userId === session?.user.id && <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-700">Siz</span>}</p><p className="mb-0 mt-0.5 text-xs text-slate-500">{member.username}</p></div>
                      </div>
                    </td>
                    <td className="px-5 py-4">{member.role === "owner" ? <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"><ShieldCheck size={13} /> {roleLabels[member.role]}</span> : <Select value={member.role} options={editableRoleOptions} onValueChange={(role) => { void changeRole(member, role as Exclude<Role, "owner">); }} ariaLabel={`${member.name} kullanıcı rolü`} size="sm" disabled={updateMutation.isPending} className="w-40" />}</td>
                    <td className="px-5 py-4"><span className={member.isActive ? "rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700" : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500"}>{member.isActive ? "Aktif" : "Pasif"}</span></td>
                    <td className="px-5 py-4 text-right">{member.role === "owner" ? <span className="text-xs text-slate-400">—</span> : <div className="flex items-center justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setPasswordMember(member)}><KeyRound size={14} /> Parola</Button><Button size="sm" variant={member.isActive ? "secondary" : "primary"} disabled={updateMutation.isPending} onClick={() => { void changeAccess(member); }}>{member.isActive ? "Pasife al" : "Aktifleştir"}</Button></div>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="divide-y divide-slate-100 lg:hidden">
            {members.map((member) => <article key={member.userId} className="p-4">
              <div className="flex items-start gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{member.name.slice(0, 2).toLocaleUpperCase("tr-TR")}</div>
                <div className="min-w-0 flex-1"><p className="m-0 flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-900"><span className="truncate">{member.name}</span>{member.userId === session?.user.id && <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-700">Siz</span>}</p><p className="mb-0 mt-0.5 truncate text-xs text-slate-500">{member.username}</p></div>
                <span className={member.isActive ? "shrink-0 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700" : "shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500"}>{member.isActive ? "Aktif" : "Pasif"}</span>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-3">
                {member.role === "owner" ? <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"><ShieldCheck size={13} />{roleLabels[member.role]}</span> : <Select value={member.role} options={editableRoleOptions} onValueChange={(role) => { void changeRole(member, role as Exclude<Role, "owner">); }} ariaLabel={`${member.name} kullanıcı rolü`} size="sm" disabled={updateMutation.isPending} className="w-full" />}
              </div>
              {member.role !== "owner" && <div className="mt-2 flex items-center justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setPasswordMember(member)}><KeyRound size={14} />Parola</Button><Button size="sm" variant={member.isActive ? "secondary" : "primary"} disabled={updateMutation.isPending} onClick={() => { void changeAccess(member); }}>{member.isActive ? "Pasife al" : "Aktifleştir"}</Button></div>}
            </article>)}
          </div>
        </>}
      </section>
      {session && <TeamMemberCreateDrawer propertyId={session.property.id} open={createDrawerOpen} onOpenChange={setCreateDrawerOpen} />}
      {session && passwordMember && <TeamMemberPasswordDrawer propertyId={session.property.id} member={passwordMember} open onOpenChange={(open) => { if (!open) setPasswordMember(null); }} />}
    </PageContainer>
  );
}

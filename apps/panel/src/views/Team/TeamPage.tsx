import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Plus, ShieldCheck, UsersRound } from "lucide-react";
import { useState } from "react";

import type { PropertyMember, Role } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-sm font-medium text-teal-700">Ayarlar</p>
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Ekip ve yetkiler</h1>
          <p className="mb-0 mt-2 max-w-2xl text-sm leading-6 text-slate-600">Bu tesise erişimi bulunan kullanıcıları ve görevlerini yönetin.</p>
        </div>
        <Button onClick={() => setCreateDrawerOpen(true)}><Plus size={16} /> Kullanıcı ekle</Button>
      </div>

      {membersQuery.error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Ekip bilgileri yüklenemedi: {membersQuery.error.message}</div>}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="m-0 text-base font-semibold text-slate-900">Tesis kullanıcıları</h2>
            <p className="mb-0 mt-1 text-xs text-slate-500">{activeMemberCount} aktif kullanıcı</p>
          </div>
          <div className="grid size-10 place-items-center rounded-lg bg-teal-50 text-teal-700"><UsersRound size={19} /></div>
        </div>

        {membersQuery.isLoading && <p className="m-0 p-8 text-center text-sm text-slate-500">Kullanıcılar yükleniyor…</p>}
        {!membersQuery.isLoading && members.length === 0 && <p className="m-0 p-8 text-center text-sm text-slate-500">Bu tesise bağlı kullanıcı bulunmuyor.</p>}
        {members.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="px-5 py-3">Kullanıcı</th><th className="px-5 py-3">Rol</th><th className="px-5 py-3">Durum</th><th className="px-5 py-3 text-right">İşlem</th></tr></thead>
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
                    <td className="px-5 py-4"><span className={member.isActive ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700" : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500"}>{member.isActive ? "Aktif" : "Pasif"}</span></td>
                    <td className="px-5 py-4 text-right">{member.role === "owner" ? <span className="text-xs text-slate-400">—</span> : <div className="flex items-center justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setPasswordMember(member)}><KeyRound size={14} /> Parola</Button><Button size="sm" variant={member.isActive ? "secondary" : "primary"} disabled={updateMutation.isPending} onClick={() => { void changeAccess(member); }}>{member.isActive ? "Pasife al" : "Aktifleştir"}</Button></div>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {session && <TeamMemberCreateDrawer propertyId={session.property.id} open={createDrawerOpen} onOpenChange={setCreateDrawerOpen} />}
      {session && passwordMember && <TeamMemberPasswordDrawer propertyId={session.property.id} member={passwordMember} open onOpenChange={(open) => { if (!open) setPasswordMember(null); }} />}
    </PageContainer>
  );
}

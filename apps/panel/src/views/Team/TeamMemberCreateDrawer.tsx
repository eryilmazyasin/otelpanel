import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";

import { createPropertyMemberSchema, type CreatePropertyMemberInput, type PropertyMember } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { Select } from "../../components/ui/Select.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import type { TeamMemberCreateDrawerProps } from "./TeamMemberCreateDrawer.types.js";

const roleOptions = [
  { value: "manager", label: "Yönetici" },
  { value: "reception", label: "Resepsiyon" },
  { value: "housekeeping", label: "Kat hizmetleri" },
];

export function TeamMemberCreateDrawer({ propertyId, open, onOpenChange }: TeamMemberCreateDrawerProps) {
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const form = useForm<CreatePropertyMemberInput>({
    resolver: zodResolver(createPropertyMemberSchema),
    defaultValues: { name: "", username: "", role: "reception", password: "" },
  });
  const mutation = useMutation({
    mutationFn: (values: CreatePropertyMemberInput) => apiRequest<PropertyMember>(`/properties/${propertyId}/members`, {
      method: "POST",
      body: JSON.stringify(values),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["property-members", propertyId] });
      form.reset();
      onOpenChange(false);
    },
  });

  const closeSafely = async (nextOpen: boolean) => {
    if (!nextOpen && mutation.isPending) return;
    if (!nextOpen && form.formState.isDirty && !await confirm({
      title: "Yeni kullanıcıdan çık",
      description: "Kaydedilmemiş kullanıcı bilgileri silinecektir.",
      confirmLabel: "Değişiklikleri sil",
      variant: "danger",
    })) return;
    if (!nextOpen) {
      form.reset();
      mutation.reset();
    }
    onOpenChange(nextOpen);
  };

  return (
    <Drawer title="Yeni ekip kullanıcısı" description="Kullanıcı yalnızca aktif tesise erişebilecektir." open={open} onOpenChange={(nextOpen) => { void closeSafely(nextOpen); }}>
      <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="space-y-4">
        <label className="block text-xs font-medium text-slate-600">Ad soyad<input {...form.register("name")} autoFocus autoComplete="name" aria-invalid={Boolean(form.formState.errors.name)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.name && <span className="mt-1 block text-red-600">{form.formState.errors.name.message}</span>}</label>
        <label className="block text-xs font-medium text-slate-600">Kullanıcı adı<input {...form.register("username")} type="text" autoComplete="username" aria-invalid={Boolean(form.formState.errors.username)} placeholder="Örn. resepsiyon.ayse" className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.username && <span className="mt-1 block text-red-600">{form.formState.errors.username.message}</span>}</label>
        <div className="text-xs font-medium text-slate-600"><label htmlFor="team-member-role">Rol</label><Controller control={form.control} name="role" render={({ field }) => <Select id="team-member-role" name={field.name} value={field.value} onValueChange={field.onChange} options={roleOptions} ariaLabel="Kullanıcı rolü" className="mt-1.5" />} />{form.formState.errors.role && <span className="mt-1 block text-red-600">{form.formState.errors.role.message}</span>}</div>
        <label className="block text-xs font-medium text-slate-600">Parola<input {...form.register("password")} type="password" autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.password)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" /><span className="mt-1 block font-normal leading-5 text-slate-400">En az 8 karakter olmalıdır. Kullanıcı giriş yapmak için bu parolayı kullanacaktır.</span>{form.formState.errors.password && <span className="mt-1 block text-red-600">{form.formState.errors.password.message}</span>}</label>
        {mutation.error && <p role="alert" className="m-0 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{mutation.error.message}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-5">
          <Button type="button" variant="secondary" disabled={mutation.isPending} onClick={() => { void closeSafely(false); }}>Vazgeç</Button>
          <Button disabled={mutation.isPending}>{mutation.isPending ? "Oluşturuluyor…" : "Kullanıcı oluştur"}</Button>
        </div>
      </form>
    </Drawer>
  );
}

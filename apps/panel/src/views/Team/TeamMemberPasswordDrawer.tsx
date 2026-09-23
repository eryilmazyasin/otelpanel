import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";

import { resetPropertyMemberPasswordSchema, type ResetPropertyMemberPasswordInput } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import type { TeamMemberPasswordDrawerProps } from "./TeamMemberPasswordDrawer.types.js";

export function TeamMemberPasswordDrawer({ propertyId, member, open, onOpenChange }: TeamMemberPasswordDrawerProps) {
  const confirm = useConfirmDialog();
  const form = useForm<ResetPropertyMemberPasswordInput>({
    resolver: zodResolver(resetPropertyMemberPasswordSchema),
    defaultValues: { newPassword: "", newPasswordConfirmation: "" },
  });
  const mutation = useMutation({
    mutationFn: (values: ResetPropertyMemberPasswordInput) => apiRequest<void>(`/properties/${propertyId}/members/${member.userId}/password`, {
      method: "PATCH",
      body: JSON.stringify(values),
    }),
    onSuccess: () => {
      form.reset();
      onOpenChange(false);
    },
  });

  const closeSafely = async (nextOpen: boolean) => {
    if (!nextOpen && mutation.isPending) return;
    if (!nextOpen && form.formState.isDirty && !await confirm({
      title: "Parola değişikliğinden çık",
      description: "Girdiğiniz yeni parola kaydedilmeyecektir.",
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
    <Drawer title="Personel parolasını değiştir" description={`${member.name} · ${member.username}`} open={open} onOpenChange={(nextOpen) => { void closeSafely(nextOpen); }}>
      <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
          <KeyRound size={17} className="mt-0.5 shrink-0" />
          <span>Parola değiştiğinde bu kullanıcının tüm açık oturumları kapatılır. Kullanıcı yeni parolayla tekrar giriş yapmalıdır.</span>
        </div>
        <label className="block text-xs font-medium text-slate-600">Geçici parola<input {...form.register("newPassword")} type="password" autoFocus autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.newPassword)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" /><span className="mt-1 block font-normal leading-5 text-slate-400">Kullanıcı bir sonraki girişinde bu parolayı değiştirecektir.</span>{form.formState.errors.newPassword && <span className="mt-1 block text-red-600">{form.formState.errors.newPassword.message}</span>}</label>
        <label className="block text-xs font-medium text-slate-600">Yeni parola tekrarı<input {...form.register("newPasswordConfirmation")} type="password" autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.newPasswordConfirmation)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.newPasswordConfirmation && <span className="mt-1 block text-red-600">{form.formState.errors.newPasswordConfirmation.message}</span>}</label>
        {mutation.error && <p role="alert" className="m-0 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{mutation.error.message}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-5">
          <Button type="button" variant="secondary" disabled={mutation.isPending} onClick={() => { void closeSafely(false); }}>Vazgeç</Button>
          <Button loading={mutation.isPending}>Parolayı değiştir</Button>
        </div>
      </form>
    </Drawer>
  );
}

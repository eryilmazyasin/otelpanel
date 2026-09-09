import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import { changePasswordSchema, type ChangePasswordInput } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";

export function AccountPage() {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const confirm = useConfirmDialog();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", newPasswordConfirmation: "" },
  });
  const mutation = useMutation({
    mutationFn: (values: ChangePasswordInput) => apiRequest<void>("/auth/password", {
      method: "PATCH",
      body: JSON.stringify(values),
    }),
  });

  const submit = form.handleSubmit(async (values) => {
    const changed = await confirm({
      title: "Parolanı değiştir",
      description: "Parolanız değiştirildiğinde tüm açık oturumlar kapatılacak ve yeniden giriş yapmanız gerekecektir.",
      confirmLabel: "Parolayı değiştir",
      onConfirm: async () => {
        await mutation.mutateAsync(values);
      },
    });
    if (!changed) return;
    queryClient.clear();
    setSession(null);
    navigate("/login", { replace: true });
  });

  if (!session) return null;

  return (
    <PageContainer className="flex flex-col gap-6 pb-24 lg:pb-0">
      <div>
        <p className="mb-1 text-sm font-medium text-teal-700">Hesap</p>
        <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Hesabım</h1>
        <p className="mb-0 mt-2 text-sm text-slate-600">Kişisel giriş bilgilerinizi güvenli biçimde yönetin.</p>
      </div>

      <section className="max-w-2xl rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="grid size-10 place-items-center rounded-lg bg-teal-50 text-teal-700"><ShieldCheck size={19} /></div>
          <div><h2 className="m-0 text-base font-semibold text-slate-900">{session.user.name}</h2><p className="mb-0 mt-1 text-xs text-slate-500">Kullanıcı adı: {session.user.username}</p></div>
        </div>
        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600"><KeyRound size={17} className="mt-0.5 shrink-0 text-slate-500" /><span>Yeni parola en az 8 karakter olmalıdır. Değişiklik sonrası güvenliğiniz için bütün oturumlar kapatılır.</span></div>
          <label className="block text-xs font-medium text-slate-600">Mevcut parola<input {...form.register("currentPassword")} type="password" autoComplete="current-password" aria-invalid={Boolean(form.formState.errors.currentPassword)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.currentPassword && <span className="mt-1 block text-red-600">{form.formState.errors.currentPassword.message}</span>}</label>
          <label className="block text-xs font-medium text-slate-600">Yeni parola<input {...form.register("newPassword")} type="password" autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.newPassword)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.newPassword && <span className="mt-1 block text-red-600">{form.formState.errors.newPassword.message}</span>}</label>
          <label className="block text-xs font-medium text-slate-600">Yeni parola tekrarı<input {...form.register("newPasswordConfirmation")} type="password" autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.newPasswordConfirmation)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.newPasswordConfirmation && <span className="mt-1 block text-red-600">{form.formState.errors.newPasswordConfirmation.message}</span>}</label>
          <div className="flex justify-end border-t border-slate-200 pt-5"><Button disabled={mutation.isPending}>{mutation.isPending ? "Değiştiriliyor…" : "Parolayı değiştir"}</Button></div>
        </form>
      </section>
    </PageContainer>
  );
}

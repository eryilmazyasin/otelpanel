import { useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { useAuthStore } from "../../store/auth.js";
import { PasswordChangeForm } from "./PasswordChangeForm.js";

export function AccountPage() {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const confirm = useConfirmDialog();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirmPasswordChange = () => confirm({
    title: "Parolanı değiştir",
    description: "Parolanız değiştirildiğinde tüm açık oturumlar kapatılacak ve yeniden giriş yapmanız gerekecektir.",
    confirmLabel: "Parolayı değiştir",
  });

  const finishPasswordChange = () => {
    queryClient.clear();
    setSession(null);
    navigate("/login", { replace: true });
  };

  if (!session) return null;

  return (
    <PageContainer className="flex flex-col gap-6 pb-24 lg:pb-0">
      <PageHeader title="Hesabım" description="Kişisel giriş bilgilerinizi güvenli biçimde yönetin." icon={<ShieldCheck size={21} />} />

      <section className="max-w-2xl rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="grid size-10 place-items-center rounded-lg bg-teal-50 text-teal-700"><ShieldCheck size={19} /></div>
          <div><h2 className="m-0 text-base font-semibold text-slate-900">{session.user.name}</h2><p className="mb-0 mt-1 text-xs text-slate-500">Kullanıcı adı: {session.user.username}</p></div>
        </div>
        <div className="p-5">
          <PasswordChangeForm notice="Yeni parola en az 8 karakter olmalıdır. Değişiklik sonrası güvenliğiniz için bütün oturumlar kapatılır." onBeforeSubmit={confirmPasswordChange} onSuccess={finishPasswordChange} />
        </div>
      </section>
    </PageContainer>
  );
}

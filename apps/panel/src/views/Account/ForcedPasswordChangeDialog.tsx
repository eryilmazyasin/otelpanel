import * as Dialog from "@radix-ui/react-dialog";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Button } from "../../components/ui/Button.js";
import { logout } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import { PasswordChangeForm } from "./PasswordChangeForm.js";

const requiredPasswordChangeNotice = "Bu geçici parolayı değiştirmeden tesis ekranlarına erişemezsiniz. Yeni parola en az 8 karakter olmalıdır.";

export function ForcedPasswordChangeDialog() {
  const setSession = useAuthStore((state) => state.setSession);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const endSession = async () => {
    await logout().catch(() => undefined);
    queryClient.clear();
    setSession(null);
    navigate("/login", { replace: true });
  };

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content onEscapeKeyDown={(event) => event.preventDefault()} onPointerDownOutside={(event) => event.preventDefault()} className="fixed left-1/2 top-1/2 z-[90] max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><KeyRound size={19} /></span>
              <div>
                <Dialog.Title className="text-lg font-semibold text-slate-900">Parolanızı değiştirin</Dialog.Title>
                <Dialog.Description className="mt-1 text-sm leading-6 text-slate-500">Geçici parolanızla giriş yaptınız. Devam etmek için kişisel parolanızı belirleyin.</Dialog.Description>
              </div>
            </div>
            <Button type="button" variant="secondary" className="shrink-0 whitespace-nowrap" onClick={() => { void endSession(); }}><LogOut size={16} />Çıkış yap</Button>
          </div>
          <div className="mt-5">
            <PasswordChangeForm notice={requiredPasswordChangeNotice} onSuccess={() => { void endSession(); }} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

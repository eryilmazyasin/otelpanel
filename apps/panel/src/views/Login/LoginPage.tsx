import { zodResolver } from "@hookform/resolvers/zod";
import { BedDouble, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { loginSchema, type LoginInput } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { login } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";

export function LoginPage() {
  const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "demo@otelpanel.local", password: "Demo1234!" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      setSession(await login(values.username, values.password));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Giriş yapılamadı.");
    }
  });

  return (
    <main className="grid min-h-screen bg-[#f4f5f2] lg:grid-cols-[1fr_480px]">
      <section className="hidden bg-[#173f3b] p-16 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3 text-lg font-semibold"><span className="grid size-9 place-items-center rounded-lg bg-white text-teal-800"><BedDouble size={20} /></span>OtelPanel</div>
        <div className="max-w-xl">
          <p className="mb-4 text-sm font-medium uppercase tracking-[0.2em] text-teal-200">Resepsiyon için tasarlandı</p>
          <h1 className="m-0 text-5xl font-semibold leading-[1.08] tracking-tight">Operasyonu sakin, hızlı ve hatasız yönetin.</h1>
          <ul className="mt-10 space-y-4 text-sm text-teal-50/80">
            <li className="flex items-center gap-3"><CheckCircle2 size={18} /> Güvenli rezervasyon ve check-in akışı</li>
            <li className="flex items-center gap-3"><CheckCircle2 size={18} /> Tek ekranda folyo ve oda durumu</li>
            <li className="flex items-center gap-3"><CheckCircle2 size={18} /> Tesis ve kullanıcı bazlı veri izolasyonu</li>
          </ul>
        </div>
        <p className="text-xs text-teal-100/50">OtelPanel · PMS MVP</p>
      </section>
      <section className="flex items-center justify-center p-6 md:p-12">
        <form onSubmit={onSubmit} className="w-full max-w-sm">
          <div className="mb-9 lg:hidden"><span className="inline-flex items-center gap-2 font-semibold text-teal-900"><BedDouble size={22} /> OtelPanel</span></div>
          <h2 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Tekrar hoş geldiniz</h2>
          <p className="mb-8 mt-2 text-sm text-slate-500">Tesis operasyonuna devam etmek için giriş yapın.</p>
          <label className="mb-5 block text-sm font-medium text-slate-700">Kullanıcı adı
            <input {...register("username")} type="text" autoComplete="username" className="focus-ring mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" />
            {errors.username && <span className="mt-1 block text-xs text-red-600">{errors.username.message}</span>}
          </label>
          <label className="mb-6 block text-sm font-medium text-slate-700">Parola
            <input {...register("password")} type="password" autoComplete="current-password" className="focus-ring mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" />
            {errors.password && <span className="mt-1 block text-xs text-red-600">Parola en az 8 karakter olmalı.</span>}
          </label>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <Button className="mt-2 w-full" disabled={isSubmitting}>{isSubmitting ? "Giriş yapılıyor…" : "Giriş yap"}</Button>
          <p className="mt-5 text-center text-xs text-slate-400">Demo bilgileri formda hazırdır.</p>
        </form>
      </section>
    </main>
  );
}

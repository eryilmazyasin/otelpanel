import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router-dom";

import { useAuthStore } from "../../store/auth.js";

export function NotFoundPage() {
  const session = useAuthStore((state) => state.session);

  return <section aria-labelledby="not-found-title" className={`flex items-center justify-center px-5 py-16 ${session ? "min-h-[60vh]" : "min-h-screen bg-[#f4f5f2]"}`}>
    <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
      {!session && <Link to="/" className="mb-9 inline-flex items-center gap-2 text-lg font-semibold text-teal-950"><img src="/otelpanel-mark-v2.png" alt="" className="size-8" />OtelPanel</Link>}
      <span className="mb-5 grid size-12 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><Compass size={24} aria-hidden="true" /></span>
      <p className="mb-2 mt-0 text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Hata 404</p>
      <h1 id="not-found-title" className="m-0 text-3xl font-semibold tracking-tight text-slate-900">Bu sayfa bulunamadı.</h1>
      <p className="mb-7 mt-3 text-sm leading-6 text-slate-600">Bağlantı değişmiş veya adres yanlış yazılmış olabilir. Çalışma alanınıza güvenle geri dönebilirsiniz.</p>
      <Link to={session ? "/calendar" : "/"} className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800"><ArrowLeft size={16} aria-hidden="true" />{session ? "Takvime dön" : "Girişe dön"}</Link>
    </div>
  </section>;
}

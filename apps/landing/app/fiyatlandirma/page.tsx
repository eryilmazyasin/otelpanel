import type { Metadata } from "next";

import { SiteFooter, SiteHeader } from "../components/SiteChrome";

export const metadata: Metadata = {
  title: "Fiyatlandırma | OtelPanel",
  description: "OtelPanel PMS için oda sayısına göre aylık fiyatlandırma. Tüm temel operasyon araçları tek pakette.",
  alternates: { canonical: "/fiyatlandirma" },
};

const plans = [
  { rooms: "1–20 oda", price: "₺1.490", detail: "Küçük ekipler için" },
  { rooms: "21–40 oda", price: "₺2.490", detail: "Büyüyen oteller için" },
  { rooms: "41–70 oda", price: "₺3.490", detail: "Daha yoğun operasyonlar için" },
];

export default function PricingPage() {
  return <div className="site-shell"><SiteHeader /><main className="pricing-page section-wrap">
    <div className="pricing-heading"><p className="eyebrow"><span className="eyebrow-line" /> Fiyatlandırma</p><h1>Odanız kadar net.<br /><em>İşiniz kadar sade.</em></h1><p>Tek PMS, aynı temel araçlar. Aylık ücret yalnızca tesisinizin oda sayısına göre değişir.</p></div>
    <div className="pricing-grid">{plans.map((plan) => <article className="pricing-card" key={plan.rooms}><span>{plan.detail}</span><h2>{plan.rooms}</h2><p className="pricing-price">{plan.price}<small> / ay + KDV</small></p><a className="button button-dark" href="/#iletisim">Demo talep edin <span aria-hidden="true">↗</span></a></article>)}</div>
    <div className="pricing-details"><div><p className="eyebrow"><span className="eyebrow-line" /> Her fiyat kademesinde</p><h2>Temel işler için<br /><em>ek paket aramayın.</em></h2></div><div><p>Rezervasyon ve oda çizelgesi, check-in/check-out, folio, kasa, housekeeping, raporlar ve rol bazlı ekip erişimi dahildir.</p><p>İlk tesis ayarlarının birlikte yapılması ve ekibe başlangıç eğitimi için ayrıca kurulum ücreti planlamıyoruz. Destek kapsamını demo görüşmesinde netleştiriyoruz.</p><p className="pricing-fine-print">Fiyatlar aylık öneri fiyatlarıdır; nihai kapsam ve teklif görüşmede yazılı olarak belirlenir. 70 odanın üzerindeki tesisler için ayrıca görüşelim. Channel manager ve online rezervasyon motoru bu paketin parçası değildir.</p></div></div>
  </main><SiteFooter /></div>;
}

import { DemoForm } from "./components/DemoForm";
import { ApproachStory } from "./components/ApproachStory";
import { HeroStage } from "./components/HeroStage";
import { ScrollMotion } from "./components/ScrollMotion";
import { SiteFooter, SiteHeader } from "./components/SiteChrome";

function ProductPreview() {
  return <HeroStage>
    <div className="visual-glow" aria-hidden="true" />
    <div className="product-preview" aria-label="OtelPanel takvim ekranının temsili önizlemesi">
      <div className="preview-sidebar" aria-hidden="true"><span className="preview-logo">▤</span><span className="preview-nav active">▦</span><span className="preview-nav">▤</span><span className="preview-nav">◇</span><span className="preview-nav">◫</span></div>
      <div className="preview-main"><div className="preview-topbar"><span className="preview-property">▥ &nbsp; Oteliniz</span><span className="preview-avatar">OY</span></div><div className="preview-content">
        <div className="preview-heading"><div><span className="preview-overline">ÖN BÜRO / TAKVİM</span><strong>Güne bir bakışta başlayın.</strong></div><span className="preview-plus">+ Yeni rezervasyon</span></div>
        <div className="preview-stats"><div><small>Bugün giriş</small><b>04</b><span>Beklenen misafir</span></div><div><small>Bugün çıkış</small><b>03</b><span>Planlanan oda</span></div><div><small>Günlük doluluk</small><b>%72</b><span>Oda durumu</span></div></div>
        <div className="preview-calendar"><div className="preview-calendar-header"><strong>Oda çizelgesi</strong><span>HAFTALIK GÖRÜNÜM</span></div><div className="preview-grid"><div className="grid-corner">ODALAR</div>{[["PZT", "12"], ["SAL", "13"], ["ÇAR", "14"], ["PER", "15"], ["CUM", "16"], ["CTS", "17"], ["PAZ", "18"]].map(([day, date]) => <div className="grid-day" key={day}>{day} <b>{date}</b></div>)}<div className="grid-room">101 <span>Standart</span></div><div className="grid-track"><i className="booking booking-one">Rezervasyon 01</i></div><div className="grid-room">102 <span>Standart</span></div><div className="grid-track"><i className="booking booking-two">Rezervasyon 02</i></div><div className="grid-room">103 <span>Deluxe</span></div><div className="grid-track"><i className="booking booking-three">Rezervasyon 03</i></div></div></div>
      </div></div>
    </div>
    <p className="preview-caption">Ürün arayüzünden temsili görünüm</p>
  </HeroStage>;
}

function Hero() {
  return <><section className="hero section-wrap" aria-labelledby="hero-title"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-line" /> Bağımsız oteller için sade PMS</p><h1 id="hero-title">Otelin ritmi değişir.<br /><em>Kontrol sizde kalır.</em></h1><p className="hero-description">Rezervasyonlardan günlük operasyonlara, folio’dan oda durumuna kadar ihtiyaç duyduğunuz işler tek bir yerde. Ekibinizin öğrenmesi ve kullanması kolay bir çalışma alanı.</p><div className="hero-actions"><a className="button button-dark" href="#iletisim">Demo hakkında konuşalım <span aria-hidden="true">↗</span></a><a className="text-link" href="#ozellikler">Neler yapabilirsiniz? <span aria-hidden="true">↓</span></a></div><p className="hero-note"><span className="note-dot" /> Otelinizin ihtiyaçlarını demo görüşmesinde birlikte değerlendirelim.</p></div><ProductPreview /></section><section className="signal-strip" aria-label="OtelPanel çalışma alanları"><div className="section-wrap signal-inner"><span>DAHA AZ EKRAN, DAHA NET OPERASYON</span><p>Rezervasyon <i /> Ön büro <i /> Folio <i /> Housekeeping <i /> Raporlar</p></div></section></>;
}

const features = [
  { number: "01 / TAKVİM", icon: "▦", title: "Oda ve rezervasyonlar, aynı bakışta.", description: "Oda çizelgesinde konaklamaları görün; rezervasyonları oluşturun, düzenleyin ve müsaitliği kontrol edin." },
  { number: "02 / OPERASYON", icon: "↗", title: "Giriş ve çıkış işlerini kaçırmayın.", description: "Bugünün ve geciken işlemlerini takip edin. Check-in, check-out ve oda değişikliğini kayıtlı bir akışla yönetin." },
  { number: "03 / FOLIO", icon: "≡", title: "Hesap hareketleri net olsun.", description: "Oda ücretini, ekstra harcamayı, tahsilatı ve iadeyi tek folio üzerinden izleyin; hesap dökümünü yazdırın." },
  { number: "04 / HOUSEKEEPING", icon: "✧", title: "Oda hazır mı, herkes bilsin.", description: "Temizlik durumunu satış durumundan ayrı takip edin. Aynı gün çıkış ve yeni giriş olan odalara öncelik verin." },
];

function Features() {
  return <section className="features section-wrap" id="ozellikler" aria-labelledby="features-title"><div className="section-intro" data-reveal="up"><p className="eyebrow"><span className="eyebrow-line" /> Günlük işin merkezinde</p><h2 id="features-title">İhtiyacınız olan işler.<br /><em>Gereksiz kalabalık olmadan.</em></h2><p>Her ekran, resepsiyonun ve yönetimin gerçekten kullandığı bir iş için var.</p></div><div className="feature-grid">{features.map((feature, index) => <article className={`feature-card${index === 0 ? " feature-card-highlight" : ""}`} key={feature.number} data-reveal="up"><span className="feature-number">{feature.number}</span><div className="feature-icon" aria-hidden="true">{feature.icon}</div><h3>{feature.title}</h3><p>{feature.description}</p>{index === 0 && <div className="feature-decoration" aria-hidden="true"><span /><span /><span /><span /></div>}</article>)}</div></section>;
}

function TgaReporting() {
  return <section className="tga section-wrap" id="tga" aria-labelledby="tga-title">
    <div className="tga-copy" data-reveal="left">
      <span className="tga-status"><i /> TGA tesis entegrasyonu</span>
      <p className="eyebrow"><span className="eyebrow-line" /> Aylık bildirim</p>
      <h2 id="tga-title">TGA bildirimi,<br /><em>otelinizin akışında.</em></h2>
      <p>Türkiye Turizm Tanıtım ve Geliştirme Ajansı (TGA), konaklama tesislerinin aylık bilgilerini Tesis Entegrasyon Servisi üzerinden alır. OtelPanel’de konaklama kayıtlarınızdan aylık bildiriminizi hazırlayıp kontrol edebilir ve TGA’ya aynı panelden iletebilirsiniz. Böylece ayrı bir takip listesi oluşturma yükünüz azalır.</p>
    </div>
    <div className="tga-flow" data-reveal="right" aria-label="TGA aylık bildirim akışı">
      <div className="tga-flow-head"><span>AYLIK BİLDİRİM</span><span>4 KOLAY ADIM</span></div>
      <ol>
        <li><span>01</span><div><strong>Konaklamaları kaydedin</strong><small>Günlük kayıtlarınız düzenli kalsın.</small></div></li>
        <li><span>02</span><div><strong>Aylık bildirimi hazırlayın</strong><small>Gerekli bilgiler bir araya gelsin.</small></div></li>
        <li><span>03</span><div><strong>Bilgileri gözden geçirin</strong><small>İletmeden önce son kontrolü yapın.</small></div></li>
        <li><span>04</span><div><strong>TGA’ya iletin</strong><small>Bildirim işini panelinizden tamamlayın.</small></div></li>
      </ol>
    </div>
  </section>;
}

function Fit() {
  return <section className="fit" id="kimler-icin" aria-labelledby="fit-title"><div className="fit-inner section-wrap"><div className="fit-label"><p className="eyebrow"><span className="eyebrow-line" /> Kimler için?</p><h2 id="fit-title">Bağımsız oteller için,<br /><em>kolay kullanılan PMS.</em></h2></div><div className="fit-copy"><p>OtelPanel, günlük işlerini tek yerde görmek isteyen ekipler için tasarlandı. Rezervasyon, oda durumu, folio ve housekeeping aynı çalışma alanında; işletme sahibi, yönetici ve ekip ihtiyaç duyduğu bilgiyi kolayca bulur.</p><div className="fit-points"><span>Günlük işe hızlı bakış</span><span>Ekipçe ortak görünüm</span><span>Daha az ekran, daha net iş</span></div><p className="fit-note">Otelinizin işleyişine ne kadar uyduğunu demo görüşmesinde birlikte değerlendirelim.</p></div></div></section>;
}

function Confidence() {
  return <section className="confidence section-wrap" aria-labelledby="confidence-title"><div className="confidence-heading"><p className="eyebrow"><span className="eyebrow-line" /> Bir yazılımdan fazlası</p><h2 id="confidence-title">Başlarken de,<br /><em>kullanırken de yanınızda.</em></h2><p>Günlük operasyonu sadeleştiren bir PMS’in arkasında anlaşılır bir kurulum ve ulaşılabilir bir ekip olmalı.</p></div><div className="confidence-grid">
    <article><span>01 / BAŞLANGIÇ</span><h3>Kurulum ve eğitim</h3><p>İlk tesis ayarları ile ekip için başlangıç eğitimini birlikte planlarız. Bu başlangıç için ayrı bir kurulum ücreti öngörmüyoruz.</p></article>
    <article><span>02 / İLETİŞİM</span><h3>Doğrudan destek</h3><p>Sorularınız için bize çevrim içi kanaldan ulaşabilirsiniz. Destek saatlerini ve iletişim yolunu görüşmede açıkça belirleriz.</p></article>
    <article><span>03 / VERİ</span><h3>Kontrollü erişim</h3><p>Tesis kayıtları birbirinden ayrılır; ekip üyeleri görevlerine uygun rollerle çalışır. Canlıya geçişte yedekleme ve geri yükleme planı da kurulumun parçasıdır.</p></article>
    <article><span>04 / YAKLAŞIM</span><h3>Gerektiğinde çıktı</h3><p>Günlük kayıtları dijital ortamda takip edin; ihtiyaç olduğunda ilgili belgeyi yazdırın. Gereksiz kâğıt dolaşımını azaltmaya odaklanıyoruz.</p></article>
  </div></section>;
}

function Contact() {
  return <section className="contact section-wrap" id="iletisim" aria-labelledby="contact-title"><div className="contact-panel"><div data-reveal="left"><p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> Birlikte bakalım</p><h2 id="contact-title">Otelinizin işleyişine<br /><em>uyar mı?</em></h2><p>Kısa bir görüşmede günlük akışınızı konuşalım; OtelPanel’in size uygun olup olmadığını birlikte değerlendirelim.</p><address className="contact-details"><span>İletişim bilgileri · yayın öncesi taslak</span><strong>iletisim@otelpanel.example</strong><strong>+90 500 000 00 00</strong><small>Bu adres ve telefon henüz kullanılmıyor; demo talebi için formu kullanın.</small></address></div><div data-reveal="right"><DemoForm /></div></div></section>;
}

export default function Page() {
  return <div className="site-shell"><ScrollMotion /><SiteHeader /><main id="ust"><Hero /><Features /><ApproachStory /><TgaReporting /><Fit /><Confidence /><Contact /></main><SiteFooter /></div>;
}

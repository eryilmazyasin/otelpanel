import { DemoForm } from "./components/DemoForm";

const panelUrl = process.env.NEXT_PUBLIC_PANEL_URL;

function Brand() {
  return <a className="brand" href="#ust" aria-label="OtelPanel ana sayfa"><span className="brand-mark" aria-hidden="true"><img src="/brand/otelpanel-mark.svg" width="38" height="38" alt="" /></span><span>OtelPanel</span></a>;
}

function Header() {
  return <header className="site-header">
    <Brand />
    <nav className="desktop-nav" aria-label="Ana menü"><a href="#ozellikler">Özellikler</a><a href="#nasil-calisir">Nasıl çalışır?</a><a href="#kimler-icin">Kimler için?</a></nav>
    <div className="header-actions">
      {panelUrl && <a className="login-link" href={panelUrl}>Panele giriş <span aria-hidden="true">↗</span></a>}
      <a className="button button-small button-dark" href="#iletisim">Demo hakkında konuşalım <span aria-hidden="true">↗</span></a>
    </div>
    <details className="mobile-menu"><summary aria-label="Menüyü aç"><span /><span /><span /></summary><nav aria-label="Mobil menü"><a href="#ozellikler">Özellikler</a><a href="#nasil-calisir">Nasıl çalışır?</a><a href="#kimler-icin">Kimler için?</a><a href="#iletisim">Demo hakkında konuşalım</a>{panelUrl && <a href={panelUrl}>Panele giriş</a>}</nav></details>
  </header>;
}

function ProductPreview() {
  return <div className="hero-visual">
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
  </div>;
}

function Hero() {
  return <><section className="hero section-wrap" aria-labelledby="hero-title"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-line" /> Bağımsız oteller için sade PMS</p><h1 id="hero-title">Otelin ritmi değişir.<br /><em>Kontrol sizde kalır.</em></h1><p className="hero-description">Rezervasyonlardan günlük operasyonlara, folio’dan oda durumuna kadar ihtiyaç duyduğunuz işler tek bir yerde. Ekibinizin öğrenmesi ve kullanması kolay bir çalışma alanı.</p><div className="hero-actions"><a className="button button-dark" href="#iletisim">Demo hakkında konuşalım <span aria-hidden="true">↗</span></a><a className="text-link" href="#ozellikler">Neler yapabilirsiniz? <span aria-hidden="true">↓</span></a></div><p className="hero-note"><span className="note-dot" /> Özellikle 50–70 odalı tesislerin günlük akışına odaklanır.</p></div><ProductPreview /></section><section className="signal-strip" aria-label="OtelPanel çalışma alanları"><div className="section-wrap signal-inner"><span>DAHA AZ EKRAN, DAHA NET OPERASYON</span><p>Rezervasyon <i /> Ön büro <i /> Folio <i /> Housekeeping <i /> Raporlar</p></div></section></>;
}

const features = [
  { number: "01 / TAKVİM", icon: "▦", title: "Oda ve rezervasyonlar, aynı bakışta.", description: "Oda çizelgesinde konaklamaları görün; rezervasyonları oluşturun, düzenleyin ve müsaitliği kontrol edin." },
  { number: "02 / OPERASYON", icon: "↗", title: "Giriş ve çıkış işlerini kaçırmayın.", description: "Bugünün ve geciken işlemlerini takip edin. Check-in, check-out ve oda değişikliğini kayıtlı bir akışla yönetin." },
  { number: "03 / FOLIO", icon: "≡", title: "Hesap hareketleri net olsun.", description: "Oda ücretini, ekstra harcamayı, tahsilatı ve iadeyi tek folio üzerinden izleyin; hesap dökümünü yazdırın." },
  { number: "04 / HOUSEKEEPING", icon: "✧", title: "Oda hazır mı, herkes bilsin.", description: "Temizlik durumunu satış durumundan ayrı takip edin. Aynı gün çıkış ve yeni giriş olan odalara öncelik verin." },
];

function Features() {
  return <section className="features section-wrap" id="ozellikler" aria-labelledby="features-title"><div className="section-intro"><p className="eyebrow"><span className="eyebrow-line" /> Günlük işin merkezinde</p><h2 id="features-title">İhtiyacınız olan işler.<br /><em>Gereksiz kalabalık olmadan.</em></h2><p>Her ekran, resepsiyonun ve yönetimin gerçekten kullandığı bir iş için var.</p></div><div className="feature-grid">{features.map((feature, index) => <article className={`feature-card${index === 0 ? " feature-card-highlight" : ""}`} key={feature.number}><span className="feature-number">{feature.number}</span><div className="feature-icon" aria-hidden="true">{feature.icon}</div><h3>{feature.title}</h3><p>{feature.description}</p>{index === 0 && <div className="feature-decoration" aria-hidden="true"><span /><span /><span /><span /></div>}</article>)}</div></section>;
}

function Approach() {
  return <section className="approach" id="nasil-calisir" aria-labelledby="approach-title"><div className="section-wrap approach-inner"><div className="approach-copy"><p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> Günlük akış</p><h2 id="approach-title">Sabah açın.<br />Günü yönetin.<br /><em>İşin izini koruyun.</em></h2><p>OtelPanel, günlük operasyonu birbirinden kopuk tablolar yerine aynı tesisin verileri etrafında toplar.</p><a className="button button-light" href="#iletisim">Birlikte inceleyelim <span aria-hidden="true">↗</span></a></div><ol className="approach-steps"><li><span>01</span><div><h3>Takvimden başlayın</h3><p>Odaları, rezervasyonları ve bugün yapılacak işleri görün.</p></div></li><li><span>02</span><div><h3>Operasyonu tamamlayın</h3><p>Misafir giriş-çıkışlarını ve oda hazırlığını takip edin.</p></div></li><li><span>03</span><div><h3>Hesabı ve sonucu görün</h3><p>Folio, kasa ve temel raporlarla günü değerlendirin.</p></div></li></ol></div></section>;
}

function Fit() {
  return <section className="fit section-wrap" id="kimler-icin" aria-labelledby="fit-title"><div className="fit-label"><p className="eyebrow"><span className="eyebrow-line" /> Kimler için?</p><h2 id="fit-title">Otelinize göre,<br /><em>olduğu kadar.</em></h2></div><div className="fit-copy"><p>Bağımsız ve orta ölçekli oteller için; işletme sahibi, yönetici, resepsiyon ve housekeeping ekibinin aynı operasyonu net görmesini sağlar.</p><div className="fit-points"><span>Tek tesis odağı</span><span>Rol bazlı erişim</span><span>Günlük operasyon</span></div><p className="fit-disclaimer">Channel manager veya online rezervasyon motoru değildir. Sunduğumuz şeyi açık söylemeyi tercih ediyoruz.</p></div></section>;
}

function Contact() {
  return <section className="contact section-wrap" id="iletisim" aria-labelledby="contact-title"><div className="contact-panel"><div><p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> Birlikte bakalım</p><h2 id="contact-title">Otelinizin işleyişine<br /><em>uyar mı?</em></h2><p>Kısa bir görüşmede günlük akışınızı konuşalım; OtelPanel’in size uygun olup olmadığını birlikte değerlendirelim.</p></div><DemoForm /></div></section>;
}

function Footer() {
  return <footer className="site-footer section-wrap"><Brand /><p>Otel operasyonuna daha sakin bir bakış.</p>{panelUrl && <a href={panelUrl}>Panele giriş ↗</a>}<small>© {new Date().getFullYear()} OtelPanel. Tüm hakları saklıdır.</small></footer>;
}

export default function Page() {
  return <div className="site-shell"><Header /><main id="ust"><Hero /><Features /><Approach /><Fit /><Contact /></main><Footer /></div>;
}

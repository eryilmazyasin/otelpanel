export default function NotFound() {
  return <main className="not-found-shell">
    <div className="not-found-inner section-wrap">
      <a className="brand" href="/" aria-label="OtelPanel ana sayfa"><span className="brand-mark" aria-hidden="true"><img src="/brand/otelpanel-mark-v2.png" width="38" height="38" alt="" /></span><span>OtelPanel</span></a>
      <div className="not-found-content">
        <p className="eyebrow"><span className="eyebrow-line" /> Hata 404</p>
        <h1>Aradığınız sayfa<br /><em>burada değil.</em></h1>
        <p>Bağlantı değişmiş veya adres yanlış yazılmış olabilir. OtelPanel’i keşfetmeye ana sayfadan devam edebilirsiniz.</p>
        <div className="not-found-actions"><a className="button button-dark" href="/">Ana sayfaya dön <span aria-hidden="true">↗</span></a><a className="text-link" href="/#iletisim">Demo talebi bırak <span aria-hidden="true">↗</span></a></div>
      </div>
      <small>© {new Date().getFullYear()} OtelPanel. Tüm hakları saklıdır.</small>
    </div>
  </main>;
}

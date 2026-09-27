const panelUrl = process.env.NEXT_PUBLIC_PANEL_URL;

export function Brand() {
  return <a className="brand" href="/" aria-label="OtelPanel ana sayfa"><span className="brand-mark" aria-hidden="true"><img src="/brand/otelpanel-mark-v2.png" width="38" height="38" alt="" /></span><span>OtelPanel</span></a>;
}

export function SiteHeader() {
  return <header className="site-header">
    <Brand />
    <nav className="desktop-nav" aria-label="Ana menü"><a href="/#ozellikler">Özellikler</a><a href="/#nasil-calisir">Nasıl çalışır?</a><a href="/#tga">TGA</a><a href="/fiyatlandirma">Fiyatlandırma</a></nav>
    <div className="header-actions">
      {panelUrl && <a className="login-link" href={panelUrl}>Panele giriş <span aria-hidden="true">↗</span></a>}
      <a className="button button-small button-dark" href="/#iletisim">Demo hakkında konuşalım <span aria-hidden="true">↗</span></a>
    </div>
    <details className="mobile-menu"><summary aria-label="Menüyü aç"><span /><span /><span /></summary><nav aria-label="Mobil menü"><a href="/#ozellikler">Özellikler</a><a href="/#nasil-calisir">Nasıl çalışır?</a><a href="/#tga">TGA</a><a href="/fiyatlandirma">Fiyatlandırma</a><a href="/#iletisim">Demo hakkında konuşalım</a>{panelUrl && <a href={panelUrl}>Panele giriş</a>}</nav></details>
  </header>;
}

export function SiteFooter() {
  return <footer className="site-footer section-wrap"><Brand /><p>Otel operasyonuna daha sakin bir bakış.</p><a href="/fiyatlandirma">Fiyatlandırma</a><a href="/#iletisim">İletişim</a>{panelUrl && <a href={panelUrl}>Panele giriş ↗</a>}<small>© {new Date().getFullYear()} OtelPanel. Tüm hakları saklıdır.</small></footer>;
}

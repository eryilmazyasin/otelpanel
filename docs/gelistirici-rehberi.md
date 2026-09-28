# OtelPanel Geliştirici Rehberi

Bu belge, yaşayan OtelPanel projesinde günlük geliştirme ve doğrulama için ilk başvuru noktasıdır. Komutlar aksi belirtilmedikçe depo kök dizininde çalıştırılır.

## Belge haritası

| İhtiyaç | Kaynak |
| --- | --- |
| Projeyi kurmak, çalıştırmak ve doğrulamak | Bu belge |
| Mevcut PMS davranışını ve ayrıntılı manuel senaryoyu öğrenmek | [`calisma-sistemi.md`](./calisma-sistemi.md) |
| Sürüm öncesi manuel regresyon yürütmek | [`manuel-kabul-kontrol-listesi.md`](./manuel-kabul-kontrol-listesi.md) |
| Production release kapısını uygulamak | [`production-release-kontrol-listesi.md`](./production-release-kontrol-listesi.md) |
| Yayın, yedekleme ve geri yükleme komutlarını uygulamak | [`yayin-yedekleme-ve-kurtarma.md`](./yayin-yedekleme-ve-kurtarma.md) |
| Güvenlik veya veri olayına müdahale etmek | [`olay-mudahale-plani.md`](./olay-mudahale-plani.md) |
| Kod ajanlarının çalışma kurallarını görmek | [`AGENTS.md`](../AGENTS.md) |
| Dağıtım notlarını görmek | [`deploy/README.md`](../deploy/README.md) |

## İlk kurulum

Gereksinimler:

- Node.js 22 veya üzeri
- pnpm
- Docker ile çalışan yerel PostgreSQL

```bash
cp .env.example .env
docker compose up -d postgres
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

`pnpm db:seed` yalnızca geliştirme/test verisi içindir; `NODE_ENV=production` ile açıkça reddedilir.
Migration'lardan sonra ilk müşteri ve sonraki her müşteri aynı `db:create-customer` komutuyla oluşturulur. Yerel geliştirmede proje kökündeki `.env` içinde `DATABASE_ADMIN_URL` tanımlı olmalıdır. Komut etkileşimli terminalde hedef veritabanının yalnız host, port ve adını gösterir; müşteri, tesis ve owner bilgilerini, gizli geçici parolayı ve son onayı sırayla ister:

```bash
pnpm db:create-customer
```

Parola terminalde görünmez veya shell geçmişine yazılmaz. Son onayda `e` verilmezse kayıt açılmaz. Her başarılı çağrı yeni müşteri için bir tesis ve bir owner hesabı açar; mevcut müşteriye ikinci tesis eklemez. Production'da yerel `.env` yerine geçici ve izinleri kısıtlı dosyayla çalıştırılan komut için [`deploy/README.md`](../deploy/README.md) uygulanır.

`OTELPANEL_TIMEZONE`, `OTELPANEL_CURRENCY` ve `OTELPANEL_BUSINESS_DAY_CUTOFF` isteğe bağlı ortam değişkenleridir; varsayılanlar sırasıyla `Europe/Istanbul`, `TRY` ve `04:00`'dır. Aynı müşteri adı veya global owner kullanıcı adı/e-postasıyla ikinci çalıştırma ve eşzamanlı yarış güvenli biçimde hata verir; farklı müşteri aynı komutla eklenir. Komut oda tipi/oda oluşturmaz. Geçici parola giriş API'siyle uyumlu olarak 8–128 karakter olmalıdır; harf/rakam bileşimi zorunlu değildir. Başarılı çıktıda yalnız müşteri, tesis ve owner kimlikleri görünür; parola veya veritabanı bağlantı bilgisi yazdırılmaz.

`INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`, tesis entegrasyon anahtarlarını
şifrelemek için kullanılan sistem anahtarıdır. Geliştirme ve test ortamlarında
alan boş bırakılırsa mevcut `PII_ENCRYPTION_KEY` yeniden kullanılır; production
ortamında ise ayrı bir değer zorunludur.

Geliştirme seed işleminden sonra demo girişi:

```text
Kullanıcı adı: demo@otelpanel.local
Parola: Demo1234!
```

## Test ve doğrulama

### Önerilen tam doğrulama

Aşağıdaki tek komut birim testlerini, API entegrasyon testlerini, veritabanı izolasyon testlerini ve tüm workspace tip kontrolünü sırasıyla çalıştırır:

```bash
pnpm verify
```

Bu komut için `.env` dosyası ve çalışan yerel PostgreSQL gerekir.

Production release öncesinde test, typecheck, build ve bağımlılık güvenlik taramasını tek kapıda çalıştırmak için:

```bash
pnpm verify:release
```

### Tüm otomatik testler

Tip kontrolü olmadan bütün otomatik testleri çalıştırır:

```bash
pnpm test:all
```

### Hızlı birim testleri

PostgreSQL gerektirmeyen API, panel ve ortak paket testlerini çalıştırır. Veritabanı RLS testleri bu koşuda atlanır ve entegrasyon komutuyla ayrıca çalıştırılır.
Temiz bir checkout'ta gerekli `contracts` ve `db` paketleri testlerden önce otomatik olarak derlenir; eski veya eksik workspace çıktıları test sonucunu etkilemez.

```bash
pnpm test
```

### API entegrasyon testleri

Rezervasyon/envanter, folyo/kasa ve yetki/oturum akışlarını gerçek PostgreSQL üzerinde doğrular:

```bash
pnpm test:integration
```

Bu test paketi `.env` içindeki yerel PostgreSQL sunucusuna bağlanır, benzersiz isimli geçici bir veritabanı oluşturur ve test sonunda yalnızca bu geçici veritabanını kaldırır. Geliştirme veritabanındaki rezervasyonları veya misafirleri kullanmaz.
Komut, entegrasyon uygulamasını başlatmadan önce `contracts` ve `db` paketlerini otomatik olarak derler; yeni ortak şemaların eski derleme çıktısıyla çalıştırılması önlenir.

### 60-room acceptance baseline

Hedef tesis boyutunu müşteri verisine dokunmadan kontrol etmek için aşağıdaki dar testleri çalıştırın:

```bash
pnpm --filter @otelpanel/panel test TapeChart
pnpm --filter @otelpanel/api test:integration -t '60-room acceptance integration'
```

Panel testi 21 günlük çizelgede 60 oda ve 120 booking card render eder. API testi yalnız geçici integration database'inde toplam 60 oda ve ek booking'ler oluşturup oda listesi, takvim booking'leri ve günlük operasyon toplamını karşılaştırır. Bunlar browser scroll/etkileşim akıcılığını, gerçek VPS kaynak tüketimini veya 20 tesisin eşzamanlı yükünü ölçmez; bu konular ayrı manuel acceptance ve production ölçümü gerektirir.

### Veritabanı izolasyon testleri

Tenant ve tesis seviyesindeki RLS görünürlüğünü ve oda kapasitesi veritabanı kısıtını doğrular:

```bash
pnpm test:db-integration
```

Bu komut çalışan, migration ve seed işlemleri uygulanmış yerel PostgreSQL veritabanını bekler. Seed kayıtlarını okur; kapasite kontrolündeki deneme başarısız transaction içinde geri alınır.

### Paket bazında dar kontrol

Bir değişiklik geliştirirken önce etkilenen paketi kontrol etmek daha hızlıdır:

```bash
pnpm --filter @otelpanel/panel test
pnpm --filter @otelpanel/panel typecheck
pnpm --filter @otelpanel/api test
pnpm --filter @otelpanel/api typecheck
pnpm --filter @otelpanel/contracts test
pnpm --filter @otelpanel/db typecheck
```

### Güvenlik doğrulaması

Production bağımlılıklarında bilinen yüksek önem dereceli açıkları sürüm öncesinde kontrol edin:

```bash
pnpm audit --prod --audit-level high
```

API güvenlik birim testleri production security header'larını, production ortamında API dokümantasyonunun kapalı olmasını ve büyük request body'lerinin reddedilmesini doğrular. Yetki ve IDOR matrisi gerçek PostgreSQL kullanan API entegrasyon testlerinin parçasıdır; bu nedenle güvenlik değişikliklerinden sonra `pnpm test:integration` da çalıştırılmalıdır.

### Manuel regresyon

Otomatik testler tarayıcıdaki bütün kullanıcı deneyiminin yerine geçmez. Sürüm öncesinde [`manuel-kabul-kontrol-listesi.md`](./manuel-kabul-kontrol-listesi.md) üzerinden hızlı yüzey kontrolü veya tam regresyon yürütülür. Her maddenin ayrıntılı adımları ve beklenen sonucu [`calisma-sistemi.md`](./calisma-sistemi.md) içinde bulunur.

Playwright rutin doğrulamanın parçası değildir. Yalnızca kod incelemesi ve hafif kontrollerle çözülemeyen spesifik bir tarayıcı problemi için, kullanıcıdan her çalıştırma öncesinde açık onay alınarak kullanılır.

## Geliştirme komutları

```bash
# API ve paneli birlikte başlatır
pnpm dev

# Tüm workspace paketlerini derler
pnpm build

# Derlenmiş API ve paneli yerelde birlikte açar (önce pnpm build)
pnpm start

# Tüm workspace tiplerini kontrol eder
pnpm typecheck
```

`pnpm start`, kökteki `.env` ile derlenmiş API'yi ve panelin `dist` çıktısını Vite preview üzerinden başlatır. Varsayılan adresler API için `http://localhost:3000`, panel için `http://localhost:5173`'tür; iki port da boş olmalıdır. Panelin `VITE_API_URL` değeri build sırasında gömülür, runtime'da değiştirilmez. Bu komut local build smoke/performance kontrolü içindir; Vite preview, production Nginx ve gerçek VPS kaynaklarını temsil etmez. Production çalıştırma yolu [`deploy/README.md`](../deploy/README.md) içindeki Docker Compose akışıdır.

### Public landing page

`apps/landing` müşteri panelinden ayrı bir Next.js App Router tanıtım uygulamasıdır. Geliştirme için `pnpm landing:dev` (`http://localhost:5174`) kullanılır. `pnpm --filter @otelpanel/landing build` statik sayfaları `apps/landing/out` dizinine çıkarır; kökteki `pnpm build` de landing'i derler. `pnpm start` yalnız API ve paneli başlatır; landing'i veya `out` dizinini sunmaz. VPS/deploy akışına landing henüz eklenmemiştir.

Build'den önce `apps/landing/.env.example` şablonundaki `NEXT_PUBLIC_SITE_URL` (canonical, sitemap ve robots), `NEXT_PUBLIC_PANEL_URL` (panel giriş bağlantısı) ve `NEXT_PUBLIC_API_URL` (`/v1` sonlu API adresi) değerlerini `apps/landing/.env.local` içinde tanımlayın. Bunlar build sırasında public çıktıya gömülür; secret değildir. `NEXT_PUBLIC_SITE_URL` yoksa arama motorlarına `noindex` bildirilir; `NEXT_PUBLIC_API_URL` yoksa production formu devre dışıdır. Yerel geliştirmede panel ve API bağlantıları sırasıyla `http://localhost:5173` ve `http://localhost:3000/v1` varsayılanlarını kullanır. API tarafında `LANDING_ORIGIN` değerini landing'in gerçek origin'i olarak ayarlayın (yerel varsayılan `http://localhost:5174`).

Demo formu `POST /v1/demo-requests` ile başvuruları PostgreSQL'deki `demo_requests` tablosuna kaydeder; e-posta gönderimi veya otomatik müşteri açılması yoktur. Migration uygulanmadan form çalışmaz. Kayıtlar yalnız admin database rolüyle okunabilir; gerektiğinde admin bağlantısıyla `SELECT created_at, contact_name, hotel_name, email, phone, room_count, message FROM demo_requests ORDER BY created_at DESC LIMIT 50;` sorgusu kullanılır. Bu kişisel bilgileri herkese açık loglara veya raporlara taşımayın. Landing'deki TGA tesis entegrasyonu anlatımı ilk yayında hedeflenen müşteri deneyimini gösterir. Kodda şu anda aylık taslak ve test submission vardır; live submission tamamlanıp gerçek tesis verisiyle doğrulanmadan bu landing yayınlanmamalıdır. KBS gönderimi, channel manager veya online rezervasyon motoru vaat edilmez.

#### Demo talebinden ilk girişe operatör akışı

Bu akış şu anda manueldir; form gönderimi satış bildirimi, teklif, ödeme veya customer kaydı oluşturmaz.

1. Landing yayımlandıktan sonra admin database erişimiyle yeni `demo_requests` kayıtlarını düzenli kontrol edin. Otomatik e-posta bildirimi yoktur; sorgu sonucunu herkese açık loglara, repository'ye veya paylaşılan ekran görüntüsüne taşımayın.
2. Başvuru sahibine formdaki iletişim bilgileri üzerinden dönüş yapın. Görüşmede tesisin oda sayısını, temel operasyon ihtiyacını ve ürünün mevcut kapsamına uygunluğunu doğrulayın; formdaki otel adı veya oda sayısını doğrulanmış müşteri kaydı saymayın.
3. `/fiyatlandirma` kademelerini yalnız öneri fiyat olarak kullanın. Nihai ücret, destek/kurulum kapsamı ve başlangıç koşullarını müşteriye yazılı teklifle iletin. Teklif kabul edilmeden customer açmayın.
4. Kabulden sonra müşteri/işletme adı, tek tesis adı, owner adı ve benzersiz owner kullanıcı adı/e-postasını teyit edin. Yerelde `pnpm db:create-customer`, production'da [`deploy/README.md`](../deploy/README.md) içindeki tek seferlik `create-customer` komutunu kullanın; demo seed kullanmayın. Komut oda veya oda tipi oluşturmaz.
5. Geçici parolayı güvenli ve ayrı bir kanaldan owner'a iletin; log, teklif dokümanı veya repository'ye yazmayın. Owner'ın ilk girişte zorunlu parola değişimini tamamladığını, ardından oda tipi ve ilk oda kurulumuna erişebildiğini doğrulayın.

Formdaki zorunlu iletişim kutusu henüz yayımlanmış bir KVKK aydınlatmasına bağlı değildir. Veri sorumlusu bilgileri, hukuki dayanak ve metin onayı tamamlanıp [`docs/hukuki-taslaklar/README.md`](./hukuki-taslaklar/README.md) yayın kapısı geçilmeden formu ve landing'i public açmayın. Bu operatör akışı hukuki onayın yerine geçmez.

`/fiyatlandirma` sayfasındaki oda kademeleri ve aylık tutarlar öneri fiyatlarıdır; nihai ticari koşullar müşteriyle yazılı teklifte belirlenir. İletişim bölümündeki `.example` e-posta ve örnek telefon gerçek kanal değildir. Yayından önce bunları gerçek iletişim bilgileriyle değiştirin; destek/kurulum taahhütlerini de operasyonel olarak doğrulayın. `docs/hukuki-taslaklar/` altındaki KVKK aydınlatma, gizlilik, çerez ve açık rıza metinleri yayımlanmayan taslaklardır. Veri sorumlusu bilgileri, veri saklama/aktarım ayrıntıları ve hukuk onayı tamamlanmadan siteye sayfa veya footer bağlantısı eklemeyin. Statik landing yayınında bilinmeyen URL'ler için `apps/landing/out/404.html` dosyasını sunucu 404 yanıtına bağlayın; panelin bilinmeyen yolları ise kendi 404 ekranını gösterir.

Panel bundle'ını analiz etmek için `pnpm --filter @otelpanel/panel analyze` çalıştırın. Bu komut `apps/panel/bundle-report.html` interaktif treemap raporunu ve `apps/panel/bundle-report.json` ham verisini üretir. Raporlar Git tarafından yok sayılır ve panelin production `dist` klasörüne eklenmez. Normal `pnpm build` bu raporları üretmez.
Panel build ve analiz komutları `NODE_ENV=production` değerini açıkça ayarlar; böylece kök `.env` dosyasındaki API geliştirme ayarı (`NODE_ENV=development`) React'ın development sürümünü production bundle'a sokmaz.

## Veritabanı komutları

```bash
# Şema değişikliğinden migration üretir
pnpm db:generate

# Bekleyen migration'ları uygular
pnpm db:migrate

# Yerel demo/test verisini oluşturur
pnpm db:seed

# Drizzle Studio'yu açar
pnpm db:studio
```

Şema değişikliklerinde önce Drizzle şeması güncellenir, sonra migration üretilir ve üretilen SQL incelenir. Mevcut veriyi etkileyen migration'lar uygulanmadan önce etkisi ayrıca değerlendirilir.

Tek VPS production kurulumunda `otelpanel_app` rolü boş veritabanının ilk açılışında production secret'ı ile oluşturulur. Production migration ve her müşteri için aynı `create-customer` komutu, geliştirme `.env` dosyasına bağlı `pnpm` script'leri yerine API imajının derlenmiş koduyla çalıştırılır. İlk kurulum sırası, günlük yerel yedek, aylık geri yükleme ve 10 dakikalık yerel sağlık kontrolü zamanlayıcılarının kurulumu ve sınırları [`deploy/README.md`](../deploy/README.md) içinde belgelenmiştir. Geliştirme için kullanılan `pnpm db:backup` ve `pnpm db:restore:verify` komutları değişmemiştir.

## Güncelleme kuralı

- Yeni bir genel komut eklendiğinde veya mevcut komut değiştiğinde bu belge aynı değişiklik içinde güncellenir.
- Kullanıcının gözlemlediği bir PMS davranışı değiştiğinde `calisma-sistemi.md` ve ilgili manuel test adımları güncellenir.
- Sürüm öncesi test kapsamı değiştiğinde `manuel-kabul-kontrol-listesi.md` güncellenir.
- Planlanan fakat henüz uygulanmayan davranışlar mevcut sistem davranışı gibi belgelenmez.

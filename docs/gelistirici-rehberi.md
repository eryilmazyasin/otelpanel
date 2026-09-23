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
İlk canlı kurulumda boş veritabanı migration'ları aldıktan sonra owner hesabını tek seferlik oluşturun. Değerleri `.env` içine kalıcı olarak yazmak yerine yalnız komut sürecine verin; parola hiçbir çıktıda gösterilmez:

```bash
OTELPANEL_BOOTSTRAP_TENANT_NAME="İşletme adı" \
OTELPANEL_BOOTSTRAP_PROPERTY_NAME="Tesis adı" \
OTELPANEL_BOOTSTRAP_OWNER_NAME="Sahip adı" \
OTELPANEL_BOOTSTRAP_OWNER_USERNAME="owner@example.com" \
pnpm db:bootstrap-owner
```

`OTELPANEL_BOOTSTRAP_OWNER_PASSWORD` komuttan önce deployment secret manager üzerinden environment'a aktarılmalıdır; parolayı doğrudan komut satırına yazmayın. Yerel ve kontrollü kurulumda parolayı shell geçmişine düşürmeden `read -s OTELPANEL_BOOTSTRAP_OWNER_PASSWORD` ile okuyup ardından `export OTELPANEL_BOOTSTRAP_OWNER_PASSWORD` kullanabilirsiniz. İşlemden sonra değişkeni `unset OTELPANEL_BOOTSTRAP_OWNER_PASSWORD` ile temizleyin.

`OTELPANEL_BOOTSTRAP_TIMEZONE`, `OTELPANEL_BOOTSTRAP_CURRENCY` ve `OTELPANEL_BOOTSTRAP_BUSINESS_DAY_CUTOFF` isteğe bağlıdır; varsayılanlar sırasıyla `Europe/Istanbul`, `TRY` ve `04:00`'dır. Komut yalnızca hiç tenant bulunmayan veritabanında çalışır; ikinci çalıştırma ve eşzamanlı yarış güvenli biçimde hata verir. Parola en az 12 karakter olmalı ve büyük harf, küçük harf ve rakam içermelidir.

İlk kurulumdan sonra yeni bir müşteri yalnız operatör tarafından aşağıdaki tekrar çalıştırılabilir komutla açılır. Her müşteri tenant'ı tam olarak bir tesisle birlikte oluşturulur; bu komut mevcut müşteriye ikinci tesis eklemez ve oda tipi/oda oluşturmaz. Aynı tenant slug'ı veya global kullanıcı adı/e-posta zaten varsa işlem hata verir ve transaction geri alınır:

```bash
OTELPANEL_PROVISION_TENANT_NAME="İşletme adı" \
OTELPANEL_PROVISION_PROPERTY_NAME="Tesis adı" \
OTELPANEL_PROVISION_OWNER_NAME="Sahip adı" \
OTELPANEL_PROVISION_OWNER_USERNAME="owner@example.com" \
pnpm db:provision-customer
```

`OTELPANEL_PROVISION_OWNER_PASSWORD` deployment secret manager üzerinden komut ortamına aktarılmalıdır; bunu komut satırına yazmayın. `OTELPANEL_PROVISION_TIMEZONE`, `OTELPANEL_PROVISION_CURRENCY` ve `OTELPANEL_PROVISION_BUSINESS_DAY_CUTOFF` isteğe bağlıdır ve bootstrap ile aynı varsayılanları kullanır. Başarılı çıktıda yalnız tenant, tesis ve sahip kimlikleri görünür; parola veya veritabanı bağlantı bilgisi yazdırılmaz.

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

# Tüm workspace tiplerini kontrol eder
pnpm typecheck
```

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

Tek VPS production kurulumunda `otelpanel_app` rolü boş veritabanının ilk açılışında production secret'ı ile oluşturulur. Production migration ve ilk owner komutları geliştirme `.env` dosyasına bağlı `pnpm` script'leri yerine API imajının derlenmiş koduyla çalıştırılır. İlk kurulum sırası, günlük yerel yedek, aylık geri yükleme ve 10 dakikalık yerel sağlık kontrolü zamanlayıcılarının kurulumu ve sınırları [`deploy/README.md`](../deploy/README.md) içinde belgelenmiştir. Geliştirme için kullanılan `pnpm db:backup` ve `pnpm db:restore:verify` komutları değişmemiştir.

## Güncelleme kuralı

- Yeni bir genel komut eklendiğinde veya mevcut komut değiştiğinde bu belge aynı değişiklik içinde güncellenir.
- Kullanıcının gözlemlediği bir PMS davranışı değiştiğinde `calisma-sistemi.md` ve ilgili manuel test adımları güncellenir.
- Sürüm öncesi test kapsamı değiştiğinde `manuel-kabul-kontrol-listesi.md` güncellenir.
- Planlanan fakat henüz uygulanmayan davranışlar mevcut sistem davranışı gibi belgelenmez.

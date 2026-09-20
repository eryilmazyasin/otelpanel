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

`INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`, tesis entegrasyon anahtarlarını
şifrelemek için kullanılan sistem anahtarıdır. Geliştirme ve test ortamlarında
alan boş bırakılırsa mevcut `PII_ENCRYPTION_KEY` yeniden kullanılır; production
ortamında ise ayrı bir değer zorunludur.

Seed işleminden sonra demo girişi:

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

## Güncelleme kuralı

- Yeni bir genel komut eklendiğinde veya mevcut komut değiştiğinde bu belge aynı değişiklik içinde güncellenir.
- Kullanıcının gözlemlediği bir PMS davranışı değiştiğinde `calisma-sistemi.md` ve ilgili manuel test adımları güncellenir.
- Sürüm öncesi test kapsamı değiştiğinde `manuel-kabul-kontrol-listesi.md` güncellenir.
- Planlanan fakat henüz uygulanmayan davranışlar mevcut sistem davranışı gibi belgelenmez.

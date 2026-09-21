# OtelPanel

Butik oteller, pansiyonlar ve apartlar için çok kiracılı PMS MVP'si.

## Hızlı erişim

- Kurulum, geliştirme, test, veritabanı ve doğrulama komutları: [Geliştirici rehberi](docs/gelistirici-rehberi.md)
- Doğrulanmış PMS iş kuralları ve ayrıntılı manuel senaryolar: [Çalışma sistemi](docs/calisma-sistemi.md)
- Sürüm öncesi uygulanabilir kontrol listesi: [Manuel kabul kontrol listesi](docs/manuel-kabul-kontrol-listesi.md)
- Yayın doğrulama, yedekleme ve geri yükleme komutları: [Yayın, yedekleme ve kurtarma rehberi](docs/yayin-yedekleme-ve-kurtarma.md)
- Kod ajanlarının uyması gereken kurallar: [AGENTS.md](AGENTS.md)

## Yerel geliştirme

1. `.env.example` dosyasını `.env` olarak kopyalayın.
2. `docker compose up -d postgres` ile PostgreSQL'i başlatın.
3. `pnpm install` çalıştırın.
4. `pnpm db:migrate` ve `pnpm db:seed` çalıştırın.
5. `pnpm dev` ile API ve paneli başlatın.

Tüm otomatik testler ve tip kontrolü için:

```bash
pnpm verify
```

Test türlerini ayrı ayrı çalıştırmak ve gerekli ön koşulları görmek için [geliştirici rehberine](docs/gelistirici-rehberi.md) bakın.

Demo kullanıcı adı ve parolası seed işlemi sonrasında `demo@otelpanel.local` / `Demo1234!` bilgileridir.

## Ürün davranışları

Doğrulanmış iş kuralları ve manuel kabul senaryoları için [OtelPanel Çalışma Sistemi](docs/calisma-sistemi.md) belgesine bakın.

## Mimari ilkeler

#

- PostgreSQL RLS, uygulama katmanındaki tenant kontrollerinin arkasında ikinci güvenlik sınırıdır.
- Konaklama tarih aralıkları check-out günü hariç olacak şekilde `[check-in, check-out)` yorumlanır.
- Folyo hareketleri değiştirilemez; düzeltmeler ters kayıt veya iade olarak eklenir.
- Redis ilk MVP'nin doğruluk bağımlılığı değildir.

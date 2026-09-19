# Güvenlik ve veri olayı müdahale planı

Bu plan yetkisiz erişim, şüpheli oturum, veri sızıntısı, veri bozulması, ransomware, kayıp secret veya kritik bağımlılık açığında uygulanır.

## Öncelik seviyeleri

- `SEV-1`: Aktif veri sızıntısı, tenant izolasyonu ihlali, üretim verisi kaybı veya sistem genelinde yetkisiz erişim.
- `SEV-2`: Sınırlı kullanıcı/tesis etkisi, ele geçirilmiş hesap, kritik açık fakat doğrulanmış veri sızıntısı yok.
- `SEV-3`: Başarısız saldırı denemeleri, düşük etkili güvenlik bulgusu veya operasyonel anomali.

## İlk 30 dakika

1. Olay saati, ilk belirti, etkilenen ortam ve request ID'ler kaydedilir.
2. Kanıt olabilecek loglar ve audit kayıtları silinmez veya değiştirilmez.
3. Aktif saldırı varsa ilgili endpoint/origin erişimi proxy veya firewall katmanında sınırlandırılır.
4. Sızdığı düşünülen JWT, DB, encryption veya entegrasyon secret'ı ayrı ayrı döndürülür.
5. Etkilenen kullanıcıların oturumları `sessionVersion` artırılarak ve refresh session'ları revoke edilerek geçersizleştirilir.
6. Veri bütünlüğü şüphesinde yazma trafiği durdurulur; son doğrulanmış yedek ve WAL recovery noktası belirlenir.

## İnceleme

- API request ID'leri uygulama logları ve değiştirilemez audit kayıtlarıyla eşleştirilir.
- Etkilenen tenant, property, kullanıcı, kaynak ID'leri ve zaman aralığı çıkarılır.
- Beklenmeyen 401, 403, 429 ve 5xx artışları incelenir.
- Başarılı ve başarısız kimlik görüntüleme, parola, ekip, folyo ve rezervasyon değişiklikleri karşılaştırılır.
- Olayın yalnız uygulama katmanında mı yoksa DB, proxy, host veya tedarikçi katmanında mı olduğu belirlenir.

## Kurtarma ve kapatma

- Düzeltme ayrı test ortamında doğrulanmadan production'a alınmaz.
- Gerekirse geçici ve adı `otelpanel_restore_verify_*` ile başlayan DB üzerinde geri yükleme provası yapılır.
- Production geri yükleme sonrası tenant/RLS, rezervasyon, folyo ve kasa tutarlılık kontrolleri çalıştırılır.
- Etkilenen taraflara bildirim yükümlülükleri hukuk ve KVKK sorumlularıyla değerlendirilir.
- Olayın kök nedeni, zaman çizelgesi, etki alanı ve tekrarını önleyen aksiyonlar kaydedilir.

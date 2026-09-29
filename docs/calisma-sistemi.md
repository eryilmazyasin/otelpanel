# OtelPanel Çalışma Sistemi

Bu belge OtelPanel'in doğrulanmış iş kurallarını ve bu kurallara ait manuel test senaryolarını kaydeder. Yalnızca mevcut uygulama kodunda karşılığı bulunan veya çalışan sistem üzerinde doğrulanan davranışlar bu belgeye eklenir.

Sürüm öncesi test yürütme ve sonuç takibi için [`manuel-kabul-kontrol-listesi.md`](./manuel-kabul-kontrol-listesi.md) kullanılır; iş kurallarının ayrıntıları bu belgede tek kaynak olarak tutulur.

## Belgeyi güncelleme kuralı

- Her davranış benzersiz bir senaryo koduyla kaydedilir.
- Planlanan özellikler, mevcut sistem davranışı gibi yazılmaz.
- Bir iş kuralı değiştirildiğinde ilgili manuel test de aynı değişiklik içinde güncellenir.
- Manuel testte kullanılacak kişi, oda ve tarih değerleri örnektir; önemli olan koşul ve beklenen sonuçtur.

## Rezervasyon durumları

Sistemdeki rezervasyon durumları şunlardır:

- `confirmed`: Onaylandı
- `checked_in`: Konaklıyor
- `checked_out`: Çıkış yaptı
- `cancelled`: İptal
- `no_show`: Gelmedi

### CS-RES-001 — Rezervasyon durum geçişleri

Mevcut davranış:

- Onaylanmış rezervasyon panelden check-in yapılabilir veya iptal edilebilir.
- Onaylanmış ve planlanan giriş tarihi gelmiş rezervasyon panelden `no_show` durumuna geçirilebilir.
- Check-in yapılmış rezervasyon yalnızca check-out yapılabilir.
- Çıkış yapılmış, iptal edilmiş veya gelmedi olarak işaretlenmiş rezervasyonlar son durumdadır; başka bir duruma geçirilemez.

Manuel test:

1. Onaylanmış bir rezervasyon oluşturun.
2. Rezervasyon üzerinde check-in ve iptal işlemlerinin sunulduğunu kontrol edin.
3. Check-in yaptıktan sonra rezervasyonun iptal edilemediğini ve yalnızca check-out yapılabildiğini kontrol edin.
4. Son durumdaki bir rezervasyonda yeni durum işlemi yapılamadığını kontrol edin.

Beklenen sonuç: Yalnızca yukarıdaki geçişlere izin verilir.

### CS-RES-002 — Check-in tarihi ve kimlik koşulu

Mevcut davranış:

- Rezervasyonun planlanan giriş tarihinden önce check-in yapılamaz.
- Check-in için rezervasyondaki bütün konaklayanların kimlik veya pasaport numarası kayıtlı olmalıdır.
- Giriş tarihi bugün olan onaylı rezervasyon takvimde “Bugün giriş” uyarısı alır.
- Giriş tarihi geçmiş fakat hâlâ onaylı olan rezervasyon “Gecikmiş giriş” uyarısı alır.
- Check-in işlemi Takvim rezervasyon detayında ve Operasyon sayfasında uygulama içi onay penceresiyle tamamlanır. Pencerede misafir adı, rezervasyon kodu, oda adları ve konaklamanın başlayacağı sonucu gösterilir; vazgeçildiğinde işlem yapılmaz.

Manuel test:

1. Gelecek tarihli bir rezervasyonda check-in yapmayı deneyin.
2. Bugün girişli rezervasyondaki bir konaklayanın kimlik bilgisini boş bırakıp check-in yapmayı deneyin.
3. Bütün kimlik bilgilerini tamamlayıp tekrar check-in yapın.
4. Onay penceresinde misafir, rezervasyon kodu, oda ve konaklamanın başlayacağı bilgisini kontrol edin; vazgeçip rezervasyonun değişmediğini, yeniden açıp onaylayınca check-in'in tamamlandığını doğrulayın.

Beklenen sonuç: İlk iki işlem engellenir; tarih ve kimlik koşulları sağlandığında check-in başarılı olur.

### CS-RES-003 — Check-out sonuçları

Mevcut davranış:

- Check-in yapılmış rezervasyonda planlanan çıkış tarihinden önce de check-out yapılabilir.
- Erken check-out sırasında tarayıcı uyarısı yerine uygulama içi onay penceresi gösterilir.
- Check-out onayı Takvim rezervasyon detayı ve Operasyon sayfasında aynı folyo bakiye kuralını kullanır.
- Zamanında çıkış ve sıfır bakiye olsa bile check-out uygulama içi onay penceresiyle tamamlanır.
- Erken çıkış veya sıfır olmayan bakiye varsa aynı pencerede erken çıkış ve/veya bakiye bilgisi gösterilir; pencere misafir adı, rezervasyon kodu, oda adları ve konaklamanın tamamlanacağı sonucu içerir.
- Check-out sonrasında rezervasyona bağlı odalar `dirty` durumuna geçirilir.
- Sıfır bakiyeli folyo check-out ile kapanır.
- Borç veya fazla ödeme bakiyesi bulunan folyo check-out sonrasında tahsilat ya da ödeme iadesi yapılabilmesi için açık kalır.
- Check-out yapılmış rezervasyona yeni ekstra ücret eklenemez.
- Check-out sonrasında açık kalan folyo, tahsilat, ödeme iadesi veya mevcut ekstra ücret iptaliyle sıfır bakiyeye ulaştığında otomatik kapanır.

Manuel test:

1. Çıkış tarihi gelecekte olan, check-in yapılmış bir rezervasyonda check-out seçin; onay penceresinde erken çıkış bilgisini kontrol edin.
2. Sıfır bakiyeli rezervasyonda Takvim veya Operasyon sayfasından check-out seçin; aynı onay penceresinde misafir, kod, oda ve tamamlanma sonucunu kontrol edin.
3. Sıfır olmayan folyo bakiyesiyle Takvim rezervasyon detayından check-out seçin; erken çıkış ve bakiye bilgilerinin tek pencerede gösterildiğini kontrol edin.
4. Uyarıdan vazgeçip rezervasyonun değişmediğini kontrol edin; işlemi yeniden açıp onaylayın.
5. Rezervasyon durumunu, oda temizlik durumunu ve bakiyeli folyonun açık kaldığını kontrol edin.
6. Check-out sonrasında yeni ekstra ücret eklenemediğini ve tahsilat alınabildiğini kontrol edin.
7. Kalan bakiyenin tamamını tahsil edip folyonun otomatik kapandığını kontrol edin.

Beklenen sonuç: Rezervasyon “Çıkış yaptı” ve oda “Kirli” olur; folyo sıfır bakiyede kapanır, bakiye varsa finansal işlemler için açık kalır ve bakiye sıfırlandığında otomatik kapanır.

### CS-RES-004 — Gelmedi işlemi

Mevcut davranış:

- Yalnızca onaylanmış ve rezervasyona bağlı bütün odaların planlanan giriş tarihi gelmiş rezervasyonlar “Gelmedi” olarak işaretlenebilir.
- Gelecek giriş tarihli rezervasyonda işlem panelde sunulmaz; backend de doğrudan işlem isteğini reddeder.
- İşlem öncesinde etkilenecek oda sayısı ve oda adları gösterilir.
- İşlem onayından önce oda ücretleri için iki seçenek sunulur: aktif oda ücretlerini bağlantılı `reversal` hareketleriyle terslemek veya oda ücretlerini korumak. Seçim yapılmadan işlem tamamlanamaz.
- İşlem rezervasyonun tamamını `no_show` durumuna geçirir ve bağlı odaları yeni rezervasyonlar için müsaitliğe açar.
- `no_show` son durumdur ve işlem geri alınamaz.
- Tersleme seçilirse yalnızca daha önce terslenmemiş `room_charge` hareketleri etkilenir; ekstra, tahsilat ve iadeler korunur. Folyo bakiyesi sıfırsa kapanır, değilse açık kalır.

Manuel test:

1. Gelecek giriş tarihli onaylı bir rezervasyonu açın ve “Gelmedi” işleminin sunulmadığını kontrol edin.
2. Giriş tarihi bugün veya geçmişte olan, birden fazla odalı onaylı rezervasyonu açın.
3. “Gelmedi” seçeneğini açıp onay ekranındaki oda sayısını ve adlarını kontrol edin.
4. Oda ücretlerini tersleme veya koruma seçeneklerinden birini seçmeden onay butonunun kapalı olduğunu kontrol edin; seçimi yapıp işlemi onaylayın.
5. Rezervasyon durumunu, aynı tarihlerdeki oda müsaitliğini ve folyo bakiyesini kontrol edin.

Beklenen sonuç: Gelecek rezervasyon değişmez; giriş tarihi gelmiş rezervasyonun tamamı “Gelmedi” olur ve bütün odaları müsaitliğe açılır.

### CS-RES-005 — Günlük operasyon özeti

Mevcut davranış:

- Takvim ekranı, işlem bekleyen aktif rezervasyonları “Günlük operasyon” alanında birlikte gösterir.
- Giriş tarihi bugün olan onaylı rezervasyon “Bugün giriş”, geçmiş olan onaylı rezervasyon “Gecikmiş giriş” olarak gösterilir.
- Çıkış tarihi bugün olan konaklayan rezervasyon “Bugün çıkış”, geçmiş olan konaklayan rezervasyon “Gecikmiş çıkış” olarak gösterilir.
- Çok odalı rezervasyonda işlem rezervasyonun tamamına uygulandığı için operasyon tarihi odalar arasındaki en geç giriş veya çıkış tarihine göre belirlenir.
- Gelecek tarihli ve son duruma ulaşmış rezervasyonlar günlük operasyon listesine girmez.
- Takvim üzerindeki kompakt özet dört işlem türünün toplam rezervasyon sayısını gösterir; tekil rezervasyon kartları yalnızca Operasyon sayfasında listelenir.
- Günlük operasyon özeti ve günlük doluluk aynı işletme tarihi üzerinden, aynı API yanıtında üretilir; ekranın farklı bölümlerinde birbirinden kopuk tarihler gösterilmez.
- Günlük doluluk oranı, o işletme tarihinde gerçekten check-in yapılmış oda sayısının satılabilir oda sayısına bölünmesiyle hesaplanır.
- Pasif odalar ve o işletme tarihinde aktif bir satış dışı kaydı bulunan odalar satılabilir oda sayısına dahil edilmez.
- Onaylı fakat henüz check-in yapılmamış, iptal edilmiş, gelmedi veya çıkış yapmış rezervasyonlar dolu oda sayılmaz.
- Özet dolu/satılabilir oda adetlerini, boş oda sayısını ve varsa satış dışı ya da pasif oda sayılarını ayrı gösterir; operasyon sayaçları rezervasyon işlerini, doluluk özeti ise fiziksel odaları ifade eder.
- Takvim özetindeki “Tümünü gör” bağlantısı ayrı Operasyon sayfasını açar.
- Operasyon sayfasında kayıtlar tümü, gecikmiş, geliş ve çıkış olarak filtrelenebilir; misafir adı, oda veya rezervasyon koduyla aranabilir.
- Operasyon kaydı seçildiğinde ilgili rezervasyon detayı açılır.
- Geliş kayıtlarında tüm konaklayanların kimlik bilgisi kayıtlı ve bütün odalar `clean` veya `inspected` durumundaysa “Check-in için hazır” göstergesi görünür.
- Eksik kimlik sayısı check-in'i engelleyen hazırlık problemi olarak, `clean` veya `inspected` dışındaki odalar ise operasyonel hazırlık uyarısı olarak gösterilir.
- Oda hazırlık uyarısı bu aşamada tek başına check-in işlemini engellemez.
- Geliş kartından hızlı check-in yapılabilir; kimliği eksik konaklayan varsa bu buton kullanılamaz ve uygun kayıtta işlem uygulama içi onay penceresiyle tamamlanır.
- Geliş kartındaki “Gelmedi” işlemi, rezervasyona bağlı tüm odaları belirten geri alınamaz işlem onayı alındıktan sonra uygulanır.
- Çıkış kartından hızlı check-out yapılabilir; işlem uygulama içi onay penceresiyle tamamlanır.
- Çıkış kartında folyo durumu “Ödeme tamamlandı”, “Tahsil edilecek”, “Fazla ödeme/iade” veya “Bakiye bilgisi yok” olarak gösterilir.
- Folyo bakiyesinin sıfır olmaması check-out işlemini engellemez; kullanıcıya konaklamanın tamamlanacağı ve folyonun bakiye işlemleri için açık kalacağı açıklanarak onay alınır.
- Hızlı işlemler kartın taşıdığı güncel rezervasyon sürümüyle gönderilir; arada değişmiş bir rezervasyon eski veriyle güncellenmez.
- Hızlı işlem tamamlandığında rezervasyon operasyon listesinden çıkar ve takvim ile oda verileri yenilenir.

Manuel test:

1. Bugün ve geçmiş giriş tarihli iki onaylı rezervasyon oluşturun.
2. Bugün ve geçmiş çıkış tarihli iki check-in yapılmış rezervasyon hazırlayın.
3. Takvim ekranındaki “Günlük operasyon” sayaçlarını kontrol edin.
4. “Tümünü gör” ile Operasyon sayfasını açıp kayıtlardaki misafir adını, oda adlarını, rezervasyon kodunu ve planlanan tarihi kontrol edin.
5. Operasyon sayfasındaki filtreleri ve aramayı deneyin.
6. Bir operasyon kaydını seçerek doğru rezervasyon detayının açıldığını kontrol edin.
7. Rezervasyonlardan birini check-in, check-out, iptal veya “Gelmedi” işlemiyle sonlandırıp listeyi yeniden kontrol edin.
8. Üçten fazla bekleyen işlem oluşturarak takvim özetinin büyümeden toplam sayaçları doğru gösterdiğini kontrol edin.
9. Kimlikleri tamamlanmış ve odaları temiz/kontrol edilmiş bir geliş kaydında “Check-in için hazır” göstergesini kontrol edin.
10. Bir misafirin kimliğini kaldırıp bir odayı kirli duruma getirerek eksik kimlik sayısının ve hazır olmayan oda adının gösterildiğini kontrol edin.
11. Kimliği eksik geliş kaydında hızlı check-in butonunun kullanılamadığını kontrol edin.
12. Kimlikleri tamamlanmış geliş kaydında hızlı check-in yapın; onay penceresini kapatınca kaydın değişmediğini, onaylayınca operasyon listesinden çıktığını kontrol edin.
13. Geliş kartında “Gelmedi” seçeneğini açın; önce vazgeçerek kaydın değişmediğini, ardından onaylayarak rezervasyonun ve bağlı odaların listeden çıktığını kontrol edin.
14. Çıkış kartından hızlı check-out yapın; onay penceresini kapatınca kaydın değişmediğini, onaylayınca operasyon listesinden çıktığını kontrol edin.
15. Sıfır, pozitif ve negatif folyolu çıkış kayıtlarında sırasıyla ödeme tamamlandı, tahsil edilecek ve fazla ödeme/iade göstergelerini kontrol edin.
16. Sıfır bakiyeli kayıtta da onay penceresinin açıldığını; sıfır olmayan bakiyede bakiye uyarısının gösterildiğini ve onay verildiğinde check-out'un tamamlandığını kontrol edin.
17. Aktif ve satışa açık oda sayısını not edin; bir rezervasyona check-in yaparak dolu oda sayısının ve doluluk oranının arttığını kontrol edin.
18. Henüz check-in yapılmamış onaylı bir rezervasyonun dolu oda sayısını değiştirmediğini kontrol edin.
19. Rezervasyonu check-out yaparak dolu oda sayısının azaldığını kontrol edin.
20. Rezervasyonla çakışmayan bir odayı seçili işletme tarihinde satış dışına alın; satılabilir oda sayısının azaldığını ve satış dışı oda sayısının arttığını kontrol edin.
21. Uygun bir odayı pasife alın; toplam oda adedi korunurken satılabilir oda sayısının ve pasif oda göstergesinin doğru değiştiğini kontrol edin.

Beklenen sonuç: Aktif işlemler takvimde doğru sayaçlarla özetlenir; tüm kayıtlar Operasyon sayfasında bulunabilir; geliş hazırlığı doğru gösterilir ve tamamlanan işlem listeden çıkar. Aynı işletme gününün doluluğu yalnızca check-in yapılmış odalardan ve gerçekten satılabilir oda kapasitesinden hesaplanır.

### CS-CAL-001 — Çizelgede bugün odağı

Mevcut davranış:

- Takvim çizelgesi 21 günlük bir dönem gösterir.
- Güncel döneme ilk girişte ve `Bugün` seçildiğinde, bugünden önceki yedi gün korunur ve bugün görünür çizelge alanının ortasına odaklanır.
- Sayfa uzun süre açık kalsa bile işletme tarihi değiştiğinde dönem otomatik ilerler ve bugün aynı odak konumunda kalır.
- Böylece geçmiş rezervasyonlar erişilebilir kalırken bugünden sonraki günler de aynı anda görülebilir.
- Önceki ve sonraki dönem kontrolleri 21 günlük dönemler arasında ilerler.

Manuel test:

1. Tarayıcı oturumunda daha önce seçilmiş eski bir takvim dönemi varken sayfayı yenileyin.
2. Bugün sütununun çizelgenin ortasında ve bugünden sonraki günlerle birlikte göründüğünü kontrol edin.
3. Önceki döneme ilerleyip `Bugün` düğmesine basın.
4. Bugünün yeniden aynı odak konumuna geldiğini ve yatay kaydırmayla geçmiş yedi güne erişilebildiğini kontrol edin.
5. İşletme tarihi değişimini bekleyin veya test ortamında ilerletin; çizelgenin yeni günü aynı konuma taşıdığını kontrol edin.

Beklenen sonuç: Eski oturum tarihi veya geçmiş rezervasyonlar bugünü çizelgenin sağına sıkıştırmaz; güncel dönemde bugün tutarlı biçimde ortalanır ve gelecek günler görünür kalır.

### CS-CAL-002 — Odasız tesiste takvim yönlendirmesi

Mevcut davranış:

- Aktif odası olmayan tesiste çizelgenin tarih başlıkları ve üç tıklanamayan önizleme satırı görünür; satırlar gerçek oda veya rezervasyon değildir.
- Oda tipi ve oda ekleme açıklaması gösterilir; aktif oda doğrulanana kadar Takvim ve Rezervasyonlar ekranlarındaki `Yeni rezervasyon` düğmeleri devre dışı kalır.
- İşletme sahibi ve yönetici `Oda ekle` ile mevcut Oda ve envanter ekranına gider. Diğer rollere yetkili kullanıcıya başvurma açıklaması gösterilir.
- Oda ve envanter ekranında henüz oda tipi ve oda yoksa ilk kurulum kartı oda tipi → fiziksel oda sırasını ve `İlk oda tipini ekle` işlemini gösterir. İlk oda tipi oluşturulduğunda `Odalar ve oda tipleri`, `Sezon fiyatları` ve `Satış dışı dönemler` sekmeleri açılır. Geniş ekranda odalar solda, oda tipleri sağda listelenir; uzun oda listesi diğer sekmelere erişimi engellemez.
- Takvimde oda, rezervasyon ve satış dışı dönem verileri yaklaşık 30 saniyede bir yenilenir. Başka oturumda eklenen oda ve o odaya ait rezervasyon, sayfa yenilenmeden çizelgede görünür. Oda ve envanter ekranındaki oda tipleri, odalar ve satış dışı dönemler ile Rezervasyonlar ekranının oda listesi de aynı aralıkta yenilenir.

Manuel test:

1. Aktif odası bulunmayan yeni tesiste Takvim > Çizelge ekranını açın; tarih başlıklarını, pasif önizleme satırlarını ve yönlendirme metnini kontrol edin.
2. Önizleme satırlarına tıklayarak rezervasyon açılmadığını ve `Yeni rezervasyon` düğmesinin devre dışı olduğunu doğrulayın.
3. Rezervasyonlar ekranına geçin; oda yokken veya oda listesi yüklenirken `Yeni rezervasyon` düğmesinin devre dışı olduğunu kontrol edin.
4. İşletme sahibi veya yönetici olarak Takvimde `Oda ekle`ye basın; Oda ve envanter ekranına gidip oda tipi, ardından oda ekleyin.
5. Oda ve envanterde ilk kurulum kartından oda tipi oluşturun; oda ekleme işleminin erişilebilir olduğunu ve üç envanter sekmesinin açıldığını doğrulayın.
6. Geniş ekranda Odalar ve oda tipleri sekmesinde odaların solda, oda tiplerinin sağda listelendiğini ve `Yeni oda`, `Yeni oda tipi`, `Yeni sezon fiyatı` ekleme düğmelerinin aynı birincil stilde olduğunu kontrol edin.
7. Birden fazla oda ekleyin; uzun oda listesini aşağı kaydırmadan `Sezon fiyatları` ve `Satış dışı dönemler` sekmelerine geçilebildiğini kontrol edin.
8. Takvim ve Rezervasyonlar ekranlarına dönün; Takvimde önizleme yerine gerçek oda satırlarının geldiğini ve iki ekranda da `Yeni rezervasyon` düğmesinin etkinleştiğini kontrol edin.
9. Resepsiyon rolüyle odasız tesiste açıklamanın gösterildiğini, yetkisiz oda ekleme bağlantısı bulunmadığını kontrol edin.
10. İki ayrı oturumda aynı tesisi açın. Birinde oda tipi, oda ve o odaya rezervasyon ekleyin; diğerinde yaklaşık 30 saniye içinde Oda ve envanter listesinin, Takvim çizelgesinin ve Rezervasyonlar ekranındaki yeni rezervasyon düğmesinin güncellendiğini kontrol edin.

Beklenen sonuç: Boş tesis takviminde çizelgenin yapısı anlaşılır kalır ve yetkili kullanıcı ilk odayı nereden ekleyeceğini görür; örnek satırlar hiçbir işleme izin vermez.

### CS-RES-006 — Rezervasyon listesi ve arama

Mevcut davranış:

- `Rezervasyonlar` sayfası geçmiş ve gelecek tüm rezervasyonları takvimden bağımsız, sayfalı bir listede gösterir; `Takvim` ekranı oda ve tarih çizelgesi olarak ayrı kalır.
- Listeye işletme sahibi, yönetici ve resepsiyon rolleri erişebilir; kat hizmetleri rolü menü öğesini göremez ve doğrudan adresle erişemez.
- Misafir adı, telefon, e-posta, oda adı, rezervasyon kodu veya resepsiyon notuyla büyük/küçük harf duyarsız arama yapılabilir.
- Liste `Onaylandı`, `Konaklıyor`, `Çıkış yaptı`, `İptal` ve `Gelmedi` durumlarına göre filtrelenebilir.
- Yeni rezervasyonda kaynak `Doğrudan`, `Telefon`, `Walk-in`, `Booking.com`, `Expedia`, `Airbnb`, `Acente` veya `Diğer` olarak seçilir; form varsayılan olarak `Doğrudan` ile açılır.
- Rezervasyon kaynağı masaüstü ve mobil listede ve rezervasyon detayında gösterilir. Liste tek bir kaynağa göre filtrelenebilir.
- Durum sayaçları seçili arama ve tarih kapsamındaki kayıtları gösterir; seçili durum yalnızca liste sonuçlarını daraltır.
- İsteğe bağlı başlangıç ve bitiş tarihleri, seçilen takvim günlerinden en az birinde konaklama kaydı bulunan rezervasyonları getirir. Check-out günü envantere dahil olmadığı için yalnızca o gün çıkış yapan kayıt o günün konaklama sonucuna dahil edilmez.
- Sonuçlar bir sayfada en fazla 25 kayıt olacak şekilde API tarafından sayfalanır; tüm rezervasyonlar tek istekte yüklenmez.
- Açık rezervasyon listesi, seçili filtre ve sayfayı koruyarak yaklaşık 30 saniyede bir yenilenir. Başka kullanıcının değişikliği anlık bildirimle değil, sonraki yenilemede görünür.
- Liste oluşturulma zamanı, giriş tarihi veya çıkış tarihine göre artan ya da azalan yönde sıralanabilir. Çok odalı rezervasyonda giriş sıralaması en erken oda girişini, çıkış sıralaması en geç oda çıkışını esas alır.
- Arama, durum, kaynak, konaklama veya planlanan giriş tarih aralığı, sıralama ve sayfa seçimi URL parametrelerinde tutulur; sayfa yenilendiğinde veya tarayıcı geri/ileri düğmeleri kullanıldığında aynı liste görünümü geri yüklenir.
- Durum seçenekleri, arama ve `Filtreler` aksiyonu tek araç çubuğunda gösterilir. Durum chip'leri yalnız yeterli alan bulunan geniş ekranlarda birlikte görünür; daha dar genişliklerde yatay kaydırma oluşturmadan sayaçları içeren kompakt durum seçicisine dönüşür. Konaklama tarihleri, kaynak ve sıralama listeyi aşağı itmeyen bir popover içinde düzenlenir; düğmedeki sayaç tüm aktif filtrelerin sayısını belirtir. Akıştan uygulanan planlanan giriş ve çıkış tarihleri popover içinde ayrı ayrı kaldırılabilir; `Tümünü temizle` yalnız popover içinde ve aktif filtre varken gösterilir.
- Varsayılan filtreler URL'de gösterilmez; geçersiz durum, kaynak, tarih, ters tarih aralığı veya sayfa parametreleri güvenli değerlere düzeltilir.
- Liste satırında ana misafir, ana misafirin varsa telefon/e-posta bilgisi, konaklayan sayısı, odalar, genel giriş/çıkış tarihleri, kaynak, durum, rezervasyon kodu ve varsa resepsiyon notu gösterilir.
- Liste satırı mevcut rezervasyon detayını açar; açık rezervasyonun kimliği URL'de tutulduğu için sayfa yenileme ile aynı detay geri yüklenir ve tarayıcı geri/ileri düğmeleri detayın açılıp kapanmasını takip eder.
- Geçersiz, bulunamayan veya kullanıcının erişemediği rezervasyon kimliği URL'den temizlenir ve detay açılmaz.
- Aynı sayfadan yeni rezervasyon oluşturulabilir; henüz kaydı bulunmayan yeni rezervasyon formu URL'de kalıcı bir detay durumu oluşturmaz.

Manuel test:

1. Sol menüden `Rezervasyonlar` sayfasını açıp `Takvim` ekranının ayrı menü öğesi olarak kaldığını kontrol edin.
2. Misafir adı, ek konaklayan adı, telefon, e-posta, oda adı ve rezervasyon koduyla ayrı ayrı arama yapın.
3. Her durum filtresini seçerek yalnızca ilgili rezervasyonların geldiğini ve sayaçların arama kapsamına göre güncellendiğini kontrol edin.
4. Yeni rezervasyon formunu açıp kaynak seçiminin `Doğrudan` geldiğini kontrol edin; farklı kaynaklarla rezervasyonlar oluşturun.
5. Oluşturulan kaynakların masaüstü ve mobil listede ve rezervasyon detayında doğru etiketle gösterildiğini kontrol edin.
6. Her kaynak filtresini seçerek yalnızca ilgili rezervasyonların geldiğini ve durum sayaçlarının seçili kaynak kapsamına göre güncellendiğini kontrol edin.
7. Yalnız başlangıç, yalnız bitiş ve iki tarih birlikte seçilerek konaklama tarih filtresini kontrol edin.
8. Bir rezervasyonun check-out gününü tek günlük filtre olarak seçip bu kaydın o gün konaklıyor sonucu vermediğini kontrol edin.
9. Tarihleri ters sırada seçmeyi deneyin; arayüzün tarih aralığını geçerli sırada tuttuğunu kontrol edin.
10. 25'ten fazla eşleşen kayıtla sonraki ve önceki sayfa düğmelerini, toplam kayıt bilgisini ve sayfa sınırlarını kontrol edin.
11. Masaüstünde bir tablo satırını, mobil görünümde bir kartı seçerek doğru rezervasyon detayının açıldığını kontrol edin.
12. `Yeni rezervasyon` ile kayıt oluşturup yeni kaydın listeye geldiğini kontrol edin.
13. Kat hizmetleri rolünde menü öğesinin görünmediğini ve `/reservations` adresinin kat hizmetleri sayfasına yönlendirdiğini kontrol edin.
14. Arama, durum, kaynak, tarih ve ikinci sayfa seçiliyken tarayıcıyı yenileyip aynı sonuç görünümünün korunduğunu kontrol edin.
15. Filtreleri birkaç kez değiştirip tarayıcının geri ve ileri düğmeleriyle önceki seçimlere dönülebildiğini kontrol edin; arama yazarken her harf için ayrı geçmiş adımı oluşmadığını doğrulayın.
16. URL'ye geçersiz durum, kaynak, tarih, ters tarih aralığı ve negatif sayfa değeri girip parametrelerin güvenli biçimde temizlendiğini kontrol edin.
17. Bir liste satırından rezervasyon detayını açıp sayfayı yenileyin; aynı detayın tekrar açıldığını kontrol edin.
18. Bir rezervasyon detayını açtıktan sonra tarayıcı geri düğmesiyle kapandığını, ileri düğmesiyle yeniden açıldığını kontrol edin.
19. URL'ye geçersiz veya erişilemeyen bir rezervasyon kimliği girip parametrenin temizlendiğini ve kullanıcıya açıklayıcı uyarı gösterildiğini kontrol edin.
20. `Yeni rezervasyon` formunu açıp sayfayı yenileyin; boş oluşturma formunun kendiliğinden yeniden açılmadığını kontrol edin.
21. Oluşturulma, giriş ve çıkış tarihi sıralamalarını iki yönde de seçip kayıtların doğru sıraya geldiğini kontrol edin.
22. Farklı giriş veya çıkış tarihleri olan birden fazla odalı rezervasyonda sıralamanın en erken giriş ve en geç çıkış tarihine göre yapıldığını kontrol edin.
23. Sıralamayı değiştirince listenin ilk sayfaya döndüğünü ve sayfa yenilendiğinde seçimin korunduğunu kontrol edin.
24. Durum veya arama filtresi uygulayın; seçimin aynı araç çubuğunda görünür kaldığını kontrol edin. `Filtreler` popover'ından kaynak, sıralama ve konaklama tarihi seçip düğmedeki sayacı doğrulayın.
25. Özet kartından planlanan giriş veya çıkış filtresi uygulayın; popover içindeki ilgili etiketi kaldırınca yalnız bu ölçütün temizlendiğini ve listenin ilk sayfaya döndüğünü kontrol edin.
26. Birden fazla ölçüt etkinken `Filtreler` popover'ındaki `Tümünü temizle` seçeneğini kullanın; listenin ilk sayfada varsayılan görünümüne döndüğünü ve araç çubuğunun yer değiştirmediğini doğrulayın.
27. İki kullanıcıyla aynı tesisin rezervasyon listesini açın. Bir kullanıcı kayıt oluşturduğunda veya durumunu değiştirdiğinde diğer kullanıcının açık listesinin, seçili filtre ve sayfa korunarak yaklaşık 30 saniye içinde güncellendiğini kontrol edin.

Beklenen sonuç: Yetkili kullanıcı kaynağı varsayılan olarak doğrudan gelen yeni rezervasyonlar oluşturabilir; kaynak bilgisi listede ve detayda okunur. Tüm rezervasyonlar yükü sınırlı bir listede aranıp durum, kaynak ve konaklama tarihine göre filtrelenebilir; liste durumu paylaşılabilir URL'de korunur ve açık ekranda yaklaşık 30 saniyede bir yenilenir. Sonuçtan mevcut detay ile yeni rezervasyon akışlarına erişilebilir.

### CS-RES-007 — Yaklaşan rezervasyon özeti

Mevcut davranış:

- `Rezervasyonlar` sayfası tesisin işletme tarihine göre bugün ve yarın planlanan giriş sayılarını ve bugün dahil yedi günlük toplamı gösterir.
- Özet kartları tıklanabilir. Bugün ve yarın kartları ilgili tek giriş gününü, yedi günlük toplam kartı işletme tarihinden başlayan yedi günlük giriş aralığını rezervasyon listesine uygular.
- Kart seçimi listeyi onaylı rezervasyonlara ve giriş tarihi artan sıralamaya getirir; önceki arama, kaynak ve konaklama tarihi ölçütlerini temizler. Planlanan giriş filtresi URL'de korunur ve `Filtreler` popover'ında kaldırılabilir bir etiketle gösterilir.
- Yalnızca henüz check-in yapılmamış onaylı rezervasyonlar sayılır; iptal, gelmedi, konaklayan ve çıkış yapmış kayıtlar özete dahil edilmez.
- Çok odalı rezervasyon bir kez sayılır. Rezervasyon seviyesindeki check-in bütün odaları kapsadığı için planlanan geliş günü odaların en geç giriş tarihidir.
- Yeni rezervasyon oluşturulduğunda veya rezervasyon durumu değiştiğinde özet güncel veriyi yeniden yükler.
- Özet işletme sahibi, yönetici ve resepsiyon rollerine açıktır; başka bir tesise ait rezervasyonları içermez.

Manuel test:

1. İşletme tarihine bugün, yarın ve sonraki altı gün içinde giriş yapacak onaylı rezervasyonlar oluşturun.
2. `Rezervasyonlar` sayfasındaki bugün, yarın ve yedi günlük toplam değerlerini oluşturduğunuz kayıtlarla karşılaştırın.
3. Aynı rezervasyona farklı giriş tarihli iki oda ekleyin; kaydın yalnızca en geç oda giriş gününde ve bir kez sayıldığını kontrol edin.
4. Bugünkü rezervasyona check-in yapın; kaydın özetten çıktığını kontrol edin.
5. Yaklaşan rezervasyonlardan birini iptal veya gelmedi durumuna alın; kaydın özetten çıktığını kontrol edin.
6. Başka tesise geçip önceki tesisin yaklaşan rezervasyonlarının özette görünmediğini doğrulayın.
7. Bugün ve yarın kartlarını ayrı ayrı seçip liste toplamının kart sayısıyla ve kayıtların planlanan giriş günüyle eşleştiğini kontrol edin.
8. Yedi günlük toplam kartını seçip yedi güne ait onaylı girişlerin listelendiğini, giriş sıralamasının uygulandığını ve önceki arama/kaynak/konaklama filtrelerinin temizlendiğini kontrol edin.
9. Sayfayı yenileyip planlanan giriş filtresinin URL üzerinden korunduğunu; `Filtreler` popover'ındaki etiketten kaldırıldığında listenin tekrar genişlediğini doğrulayın.

Beklenen sonuç: Yetkili kullanıcı bugünkü, yarınki ve yedi günlük planlanan rezervasyon geliş yoğunluğunu mükerrer oda sayımı olmadan ve tesisin işletme tarihine uygun biçimde görür; artık yaklaşan onaylı rezervasyon olmayan kayıtlar özetten çıkar.

### CS-RES-008 — Yaklaşan çıkış ve oda dönüşü özeti

Mevcut davranış:

- `Rezervasyonlar` sayfası bugün, yarın ve bugün dahil yedi gün içinde planlanan çıkışa sahip aktif oda sayılarını gösterir.
- Her kartta hazırlanacak oda yükünün yanında bu odaların kaç benzersiz rezervasyona ait olduğu gösterilir. Farklı günlerde odası çıkacak çok odalı bir rezervasyon, yedi günlük rezervasyon toplamında bir kez sayılır.
- Yalnız onaylı veya konaklayan rezervasyonların aktif oda tahsisleri sayılır. Oda taşıma sonrasında kapanan eski oda segmentleri ile iptal, gelmedi ve çıkış yapmış rezervasyonlar özete dahil edilmez.
- Kayıt bulunan çıkış kartları tıklanabilir. Seçilen gün veya yedi günlük aralık, yalnız aktif ve ilgili tarihte en az bir odası çıkacak rezervasyonları listeye getirir.
- Kart seçimi çıkış tarihi artan sıralamayı uygular; önceki arama, kaynak, konaklama ve planlanan giriş filtrelerini temizler. Planlanan çıkış filtresi URL'de korunur ve `Filtreler` popover'ında kaldırılabilir bir etiketle gösterilir.

Manuel test:

1. Bugün, yarın ve sonraki beş gün içinde çıkacak tek ve çok odalı aktif rezervasyonlar oluşturun.
2. Özet kartlarındaki oda ve rezervasyon adetlerini planlanan çıkışlarla karşılaştırın.
3. Aynı rezervasyondaki iki odaya farklı çıkış tarihleri verin; odaların kendi günlerinde sayıldığını ve yedi günlük rezervasyon toplamında kaydın bir kez yer aldığını kontrol edin.
4. Oda taşıma yapıp önceki oda segmentinin dönüş yüküne ikinci kez eklenmediğini doğrulayın.
5. Bugün, yarın ve yedi günlük kartları seçip liste sonuçlarının ilgili karttaki rezervasyon adedi ve çıkış tarihleriyle eşleştiğini kontrol edin.
6. Seçili çıkış filtresiyle sayfayı yenileyin; URL ve `Filtreler` popover'ındaki etiketin korunduğunu, etiketi kaldırınca listenin genişlediğini doğrulayın.
7. Bir rezervasyonu iptal, gelmedi veya çıkış yaptı durumuna getirip artık yaklaşan oda dönüşü özetinde bulunmadığını kontrol edin.

Beklenen sonuç: Yetkili kullanıcı yaklaşan oda dönüş yükünü oda ve benzersiz rezervasyon adetleriyle görür; kartlardan ilgili aktif rezervasyonlara ulaşır ve geçmiş/pasif oda segmentleri hazırlık yükünü şişirmez.

### CS-RES-009 — Operasyonel rezervasyon notları

Mevcut davranış:

- Yeni veya mevcut rezervasyona en fazla 2000 karakterlik resepsiyon notu yazılabilir ve not isteğe bağlı olarak `Önemli not` şeklinde işaretlenebilir.
- İçeriği olmayan bir not önemli olarak işaretlenemez. Mevcut önemli not temizlenirken önemli işareti de kaldırılmalıdır.
- Normal ve önemli notlar rezervasyon detayında, masaüstü/mobil rezervasyon listesinde ve işlem bekleyen kayıtların Operasyon kartında gösterilir.
- Önemli notlar turuncu uyarı görünümüyle normal notlardan ayrılır; normal notlar daha sakin bir bilgi görünümü kullanır.
- Rezervasyon listesi ve Operasyon sayfasındaki arama, misafir/oda/kod bilgilerinin yanında not metnini de kapsar.
- Not veya önem işareti düzenlendiğinde rezervasyon listesi ve günlük operasyon verisi yenilenir.

Manuel test:

1. Yeni rezervasyon formunda resepsiyon notu yazmadan `Önemli not` seçeneğini işaretleyip kaydetmeyi deneyin.
2. `Geç giriş; bebek yatağı hazırlanacak` notunu yazıp önemli olarak işaretleyerek rezervasyonu oluşturun.
3. Rezervasyonun masaüstü ve mobil listede turuncu önemli not göstergesiyle yer aldığını kontrol edin.
4. Not içindeki `bebek yatağı` ifadesini arayarak doğru rezervasyonun bulunduğunu doğrulayın.
5. Giriş günü gelen rezervasyonun Operasyon kartında önemli notun görünmesini ve not metniyle aranabilmesini kontrol edin.
6. Rezervasyonu düzenleyip önemli işaretini kaldırın; notun normal bilgi görünümüne geçtiğini doğrulayın.
7. Notu temizlerken önemli işaretini açık bırakmayı deneyin; kaydın engellendiğini kontrol edin. Ardından işareti de kaldırıp kaydedin.

Beklenen sonuç: Resepsiyonun günlük işini etkileyen notlar rezervasyon detayına girmeden liste ve Operasyon ekranında görülür, önemli olanlar belirgin biçimde ayrılır ve not metniyle aranabilir.

### CS-RES-010 — Günlük geliş ve çıkış listesi çıktısı

Mevcut davranış:

- Operasyon sayfasındaki `Geliş listesini yazdır` ve `Çıkış listesini yazdır` bağlantıları ilgili A4 görünümünü yeni sekmede açar.
- Çıktılar tesisin işletme tarihini kullanır. Geliş listesi yalnız `Bugün giriş`, çıkış listesi yalnız `Bugün çıkış` kayıtlarını içerir; gecikmiş işlemler bugünün planlı listesine eklenmez.
- Kayıtlar ilk oda adına göre doğal sırada gösterilir. Her satırda ana misafir adı, varsa telefon, oda adları ve rezervasyon kodu bulunur.
- Geliş çıktısı kimlik ve oda hazırlığına göre `Girişe hazır` veya eksik hazırlık bilgisini gösterir. Çıkış çıktısı işlemin beklediğini belirtir.
- Normal ve önemli resepsiyon notları çıktıda yer alır; önemli notlar ayrıca vurgulanır.
- Yazdırılacak kayıt yoksa işletme tarihini içeren boş liste görünümü oluşturulur.
- Yazdır düğmesi tarayıcının yazdırma ekranını açar; uygulama navigasyonu ve ekran düğmeleri basılı döküme dahil edilmez.
- İşletme sahibi, yönetici ve resepsiyon rolleri çıktılara erişebilir; kat hizmetleri rolü erişemez.

Manuel test:

1. Bugün ve gecikmiş tarihte giriş yapacak onaylı rezervasyonlar ile bugün ve gecikmiş tarihte çıkacak konaklayan rezervasyonlar hazırlayın.
2. Operasyon sayfasından geliş çıktısını açın; yalnız `Bugün giriş` kayıtlarının bulunduğunu ve oda adına göre sıralandığını kontrol edin.
3. Çıkış çıktısını açın; yalnız `Bugün çıkış` kayıtlarının bulunduğunu kontrol edin.
4. Misafir adı, telefon, oda, rezervasyon kodu ve önemli/normal notların doğru gösterildiğini doğrulayın.
5. Bir geliş rezervasyonunda kimlik bilgisini eksik bırakıp odayı kirli yapın; çıktıdaki iki hazırlık uyarısını kontrol edin.
6. Kimliği tamamlayıp odayı temiz veya kontrol edildi durumuna getirin; çıktıda `Girişe hazır` görünmesini doğrulayın.
7. `Yazdır` düğmesini seçip önizlemede uygulama navigasyonu ve ekran düğmelerinin bulunmadığını, tablonun A4 sayfaya sığdığını kontrol edin.
8. Bugünkü geliş veya çıkış kayıtlarını tamamlayıp ilgili boş liste çıktısını kontrol edin.
9. Kat hizmetleri rolüyle doğrudan çıktı adresini açmayı deneyin.

Beklenen sonuç: Ön büro planlanan günlük geliş ve çıkışları birbirinden ayrılmış, oda sıralı ve gerekli iletişim/hazırlık/not bilgilerini içeren sade bir A4 operasyon listesi olarak yazdırabilir.

## Oda müsaitliği ve çok odalı rezervasyonlar

### CS-ODA-001 — Envanteri bloke eden rezervasyonlar

Mevcut davranış:

- Yalnızca `confirmed` ve `checked_in` durumundaki oda tahsisleri müsaitliği bloke eder.
- `cancelled`, `no_show` ve `checked_out` durumundaki kayıtlar geçmiş ve operasyon kaydı olarak saklanır, fakat odayı bloke etmez.
- İptal edilmiş kayıtla aynı oda ve tarihte yeni aktif kayıt bulunabilir; çizelgede kartlar üst üste bindirilmeden ayrı görsel şeritlerde gösterilir ve aktif kayıt üst şeritte tutulur.
- İptal kartları aktif rezervasyonlardan daha kısa bir geçmiş işareti olarak gösterilir. Çizelgede yalnızca misafir adı ve `İptal` durumu yer alır; diğer bilgiler karta tıklandığında açılan detayda görüntülenir.
- Satış dışı bırakılmış oda tarih aralıkları rezervasyon oluşturmayı engeller.
- Dolu veya satış dışı hücrelerde yeni rezervasyon oluşturma `+` işareti gösterilmez ve hücre tıklanamaz; yalnızca müsait hücreler oluşturma etkileşimi sunar.
- Tarih aralıkları check-out günü hariç `[check-in, check-out)` olarak değerlendirilir. Bir rezervasyonun check-out günü başka bir rezervasyonun check-in günü olabilir.

Manuel test:

1. Bir oda için belirli bir tarih aralığında onaylı rezervasyon oluşturun.
2. Aynı oda ve kesişen tarihler için ikinci rezervasyonu deneyin.
3. İlk rezervasyonu iptal edip ikinci rezervasyonu tekrar deneyin.
4. İlk rezervasyonun check-out gününü ikinci rezervasyonun check-in günü yaparak ardışık rezervasyon oluşturun.
5. İptal edilen rezervasyonla aynı oda ve tarih aralığında yeni rezervasyon oluşturun veya aktif bir konaklamayı bu odaya taşıyın.
6. İptal kartının aktif karttan daha kısa olduğunu, yalnızca misafir adı ile iptal durumunu gösterdiğini ve tıklandığında rezervasyon detayını açtığını kontrol edin.
7. Aktif rezervasyon veya satış dışı dönem üzerindeki hücreye gelin; `+` işaretinin görünmediğini ve hücrenin yeni rezervasyon başlatmadığını kontrol edin.

Beklenen sonuç: İkinci adım engellenir; iptalden sonraki ve sınırları kesişmeyen ardışık rezervasyonlar başarılı olur. Aynı tarihte tutulan iptal kaydı ile aktif kayıt çizelgede ayrı şeritlerde okunabilir kalır; iptal kaydı daha az görsel alan kullanırken detayına erişilebilir.

### CS-ODA-002 — Çok odalı rezervasyonda müsaitlik

Mevcut davranış:

- Bir rezervasyona birden fazla oda eklenebilir.
- Yeni rezervasyonda her oda satırı, kendi giriş-çıkış tarihleri için müsaitlik servisini kontrol eder. Oda seçimi yalnızca mevcut envanterde bulunan ve servis tarafından o tarih aralığı için müsait dönen odaları gösterir; başka bir satırda seçilmiş oda diğer satırlarda tekrar seçilemez.
- Tarih aralığı geçersizken oda seçimi devre dışıdır; müsaitlik kontrolü sürerken oda seçimi ve rezervasyon kaydı devre dışıdır. Kontrol hata verirse satırda `Tekrar dene` seçeneği görünür; hata sessizce oda seçimini değiştirmez.
- Tarih değişikliğinden sonra başarılı kontrol seçili odanın müsait olmadığını bildirirse oda seçimi, odaya bağlı önerilen/özel gecelik fiyat ve bekleyen fiyat isteği temizlenir. Bekleyen veya hatalı kontrol sonucunda mevcut seçim otomatik silinmez.
- Rezervasyon kaydı, tüm seçili odalar başarılı müsaitlik kontrolüyle doğrulanana kadar etkinleşmez. Kayıt sırasında sunucudan çakışma yanıtı gelirse ilgili müsaitlik kontrolleri yeniden yapılır.
- Seçilen odalardan biri bile ilgili tarih aralığında müsait değilse rezervasyonun tamamı oluşturulmaz.
- Hata mesajı müsait olmayan oda veya odaların adını bildirir.
- Konaklayanlar yalnızca rezervasyona eklenmiş odalardan birine atanabilir.
- Odanın yetişkin ve çocuk kapasitesi aşılamaz.

Manuel test:

1. Aynı rezervasyona biri boş, biri dolu iki oda eklemeyi deneyin; her satırdaki oda listesinin kendi tarih aralığına göre yenilendiğini kontrol edin.
2. İlk satırda seçilen odayı ikinci satırda tekrar seçmeyi deneyin; seçimin listede yer almadığını kontrol edin.
3. Seçili bir odanın tarihini dolu bir aralığa değiştirin; başarılı kontrol sonrasında odanın ve bağlı gecelik fiyatın temizlendiğini, uyarının göründüğünü kontrol edin.
4. Müsaitlik kontrolünü geçici olarak hataya düşürüp `Tekrar dene` seçeneğinin göründüğünü ve mevcut seçimin sessizce silinmediğini kontrol edin.
5. Bir satırın kontrolü sürerken rezervasyon kaydetme düğmesinin devre dışı olduğunu kontrol edin.
6. Dolu oda için kontrol tamamlandıktan sonra boş odayı seçip yeniden kaydedin.

Beklenen sonuç: Dolu oda normal seçim listesinde sunulmaz; tarih değişikliği sonradan çakışma oluşturursa seçim ve bağlı fiyat temizlenir. Sunucu tarafında oluşan yarış durumunda kayıt atomik olarak reddedilir ve müsaitlik kontrolleri yenilenir; yalnızca doğrulanmış müsait odalar seçildiğinde kayıt tamamlanır.

### CS-ODA-003 — Çok odalı rezervasyonun iptali

Mevcut davranış:

- İptal işlemi oda tahsisi üzerinde değil, rezervasyonun tamamı üzerinde çalışır.
- Bir rezervasyonda üç oda varsa takvimde hangi oda kartından rezervasyon açılırsa açılsın “İptal et” işlemi üç odanın tamamını iptal eder ve serbest bırakır.
- İptal onayı, etkilenecek oda sayısını ve oda adlarını işlem tamamlanmadan önce açıkça gösterir.
- İptal nedeni zorunludur. İsteğe bağlı olarak en fazla 500 karakterlik iptal açıklaması girilebilir.
- İptal onayında oda ücretleri için iki seçenek zorunludur: aktif oda ücretlerini bağlantılı `reversal` hareketleriyle terslemek veya oda ücretlerini korumak. Seçim yapılmadan iptal butonu etkinleşmez.
- İptal nedeni, açıklaması, işlem zamanı ve işlemi yapan kullanıcı rezervasyonda saklanır. Neden, açıklama ve zaman iptal edilmiş rezervasyonun detayında gösterilir.
- Tersleme seçilirse yalnızca daha önce terslenmemiş `room_charge` hareketleri etkilenir; ekstra, tahsilat ve iadeler korunur. Folyo bakiyesi sıfırsa kapanır, değilse açık kalır.
- Takvim, aynı iptal rezervasyonunun her oda tahsisini ilgili oda satırında iptal rengiyle göstermeye devam eder.
- Tek bir odayı rezervasyondan iptal etme şeklinde ayrı bir kısmi iptal işlemi mevcut değildir.

Manuel test:

1. Bir ana misafire üç oda tahsis edilen rezervasyon oluşturun.
2. Takvimde odalardan herhangi birindeki kartı açıp “İptal et” işlemini başlatın.
3. Onay ekranında üç odanın adının gösterildiğini, neden ve oda ücreti seçilmeden iptal butonunun etkinleşmediğini kontrol edin.
4. Bir neden, açıklama ve oda ücreti kararını seçerek rezervasyonu iptal edin.
5. Rezervasyon detayındaki iptal bilgilerini, üç oda satırındaki kartların durumunu, aynı tarihlerdeki müsaitliği ve folyo hareketlerini kontrol edin.

Beklenen sonuç: Kapsam onay ekranında doğru gösterilir; neden olmadan işlem yapılamaz; iptal bilgileri rezervasyonda görünür; üç kart da iptal renginde görünür ve üç oda da yeni rezervasyon için müsait olur.

### CS-ODA-004 — Odayı pasife alma

Mevcut davranış:

- Onaylanmış veya check-in yapılmış rezervasyonu bulunan oda pasife alınamaz. Önce rezervasyon başka bir odaya taşınmalı, iptal edilmeli veya konaklama tamamlanmalıdır.
- Pasife alma isteği sonuçlanana kadar onay penceresi açık kalır; işlem reddedilirse neden aynı pencere içinde gösterilir ve pencere kapatıldıktan sonra aynı hata sayfa üzerinde tekrar gösterilmez.
- Pasif oda yeni rezervasyonda seçilemez ve müsait oda listesine girmez.
- Mobil Oda ve envanter listesinde oda bilgisi ve aktif/pasif durumu görünür kalır; düzenleme, satış dışı bırakma ve aktiflik değiştirme işlemleri her odanın üç nokta menüsünde toplanır. Pasif oda için satış dışı bırakma devre dışıdır.

Manuel test:

1. Aktif rezervasyonu bulunan bir odayı pasife almaya çalışın.
2. Onaydan sonra pencerenin kapanmadığını ve hata açıklamasının aynı pencere içinde rezervasyonu taşıma, iptal etme veya konaklamayı tamamlama seçenekleriyle gösterildiğini kontrol edin. Pencereyi kapattığınızda aynı uyarının sayfa üstünde tekrarlanmadığını doğrulayın.
3. Rezervasyonu taşıdıktan, iptal ettikten veya tamamladıktan sonra odayı yeniden pasife almayı deneyin.
4. Mobil görünümde bir odanın üç nokta menüsünü açın; düzenleme, satış dışı bırakma ve pasife alma/aktifleştirme seçeneklerini kontrol edin. Odayı pasife aldıktan sonra satış dışı bırakmanın devre dışı kaldığını doğrulayın.

Beklenen sonuç: İlk işlem `409 Conflict` ile güvenli biçimde engellenir ve kullanıcıya uygulanabilir çözüm gösterilir; aktif rezervasyon kalmadığında oda pasife alınabilir.

### CS-ODA-005 — Tarih aralığında satış dışı oda

Mevcut davranış:

- Tarih aralıklı satış dışı kaydı, kat hizmetlerindeki anlık `Kullanım dışı` durumundan ayrıdır ve seçilen oda envanterini rezervasyona kapatır.
- Yalnızca işletme sahibi ve yönetici satış dışı kayıt oluşturabilir veya iptal edebilir; diğer tesis rolleri kayıtları görüntüleyebilir.
- Başlangıç günü kapsama dahil, bitiş günü kapsam dışıdır. Oda bitiş gününde yeni rezervasyona açılır.
- Pasif oda, aktif rezervasyonla çakışan tarih aralığı veya mevcut aktif satış dışı kayıtla çakışan tarih aralığı için yeni kayıt oluşturulamaz.
- Satış dışı kayıt iptal edildiğinde geçmiş kaydı ve işlem izi korunur; iptal edilen kayıt oda müsaitliğini artık engellemez.
- Aynı oda için eşzamanlı rezervasyon, uzatma, oda taşıma ve satış dışı bırakma işlemleri ortak envanter kilidiyle sıralanır.
- `Oda ve envanter` ekranında aktif odalar satış dışı bırakılabilir; planlanan, devam eden, tamamlanan ve iptal edilen dönemler durumlarıyla birlikte listelenir.
- Aktif ve planlanan satış dışı dönemler Takvim çizelgesinde rezervasyonlardan ayrılan kesik kenarlı gri bloklarla gösterilir; blok üzerinde satış dışı bırakma nedeni bulunur. Oda durumu görünümünde bugün satış dışı olan oda müsait sayılmaz, nedeni ve yeniden açılacağı tarih gösterilir.

Manuel test:

1. İşletme sahibi veya yönetici yetkisiyle aktif ve rezervasyonsuz bir oda için geçerli tarih aralığında satış dışı kayıt oluşturun.
2. Aynı oda ve kesişen tarih aralığında ikinci satış dışı kayıt ile yeni rezervasyon oluşturmayı deneyin.
3. Bitiş gününü yeni rezervasyonun giriş günü yaparak tekrar deneyin.
4. Aktif rezervasyonla kesişen tarih aralığında satış dışı kayıt oluşturmayı deneyin.
5. Satış dışı kaydı iptal edip aynı tarih aralığında rezervasyon oluşturun.
6. Oda ve envanter ekranındaki dönem listesinde planlanan, devam eden, tamamlanan ve iptal edilen kayıtların doğru etiketi aldığını kontrol edin.
7. Takvim çizelgesinde satış dışı dönemin doğru oda ve günlerde kesik kenarlı gri blok olarak gösterildiğini, bitiş gününde blok bulunmadığını ve neden bilgisinin okunabildiğini kontrol edin.
8. Oda durumu görünümünde bugün satış dışı olan odanın `Müsait` sayılmadığını, nedenin ve yeniden açılacağı tarihin gösterildiğini kontrol edin.
9. Resepsiyon veya kat hizmetleri rolüyle kayıtları görüntüleyip oluşturma ve iptal işlemlerinin sunulmadığını veya reddedildiğini kontrol edin.

Beklenen sonuç: Yalnızca yetkili ve çakışmasız kayıt oluşturulur; satış dışı oda kapsanan günlerde rezervasyona kapanır, bitiş gününde açılır ve kayıt iptal edilince geçmiş izi korunarak yeniden müsait olur.

### CS-ODA-006 — Sade sezon fiyatları ve rezervasyon fiyat önerisi

Mevcut davranış:

- Sezon fiyatı yalnız oda tipine bağlıdır; ad, başlangıç günü (dahil), bitiş günü (hariç), hafta içi ve Cuma/Cumartesi gecelik fiyatlarını içerir.
- Aynı tesis ve oda tipi için kesişen sezon dönemleri hem API kontrolü hem de veritabanı exclusion constraint'i ile reddedilir.
- Owner ve manager sezon fiyatı ekleyebilir, düzenleyebilir veya silebilir; reception yalnızca görüntüleyebilir.
- Sezon dışındaki geceler oda tipinin varsayılan gecelik fiyatına düşer. Birden fazla fiyat dönemini kapsayan rezervasyonda gecelik tutarlar toplanır ve en yakın minor birime yuvarlanan ortalama fiyat önerilir.
- Yeni rezervasyon formunda oda ve tarih seçildiğinde fiyat backend'den otomatik önerilir. Kullanıcı fiyatı değiştirirse manuel değer korunur; `Önerilene dön` ile son öneri geri alınabilir.
- Rezervasyon kaydedilirken API öneriyi tekrar hesaplar. Öneriyle aynı fiyat `seasonal_rate`, sezon dışındaki varsayılanla aynı fiyat `room_type_default`, diğer fiyatlar `manual_override` kaynağıyla snapshot olarak saklanır.
- Sezon fiyatı değiştirildiğinde veya silindiğinde mevcut rezervasyonların kayıtlı gecelik fiyatı ve folyo hareketleri değişmez.

Manuel test:

1. Owner veya manager olarak `Oda ve envanter > Sezon fiyatları` alanından bir oda tipi için başlangıç ve bitişi farklı bir sezon ekleyin.
2. Aynı oda tipi ve kesişen tarih aralığıyla ikinci kayıt oluşturmayı deneyin; kaydın reddedildiğini kontrol edin.
3. Reception rolüyle sezon listesini görüntüleyin; ekleme, düzenleme ve silme işlemlerinin API tarafından reddedildiğini kontrol edin.
4. Sezon içinde hafta içi, Cuma ve Cumartesi geceleri içeren bir dönem için rezervasyon drawer'ını açın; önerilen fiyatın backend quote ile geldiğini kontrol edin.
5. Fiyatı elle değiştirip tarih veya oda değiştirmeden kaydedin; manuel fiyatın korunmasını ve rezervasyon oda kaynağının `manual_override` olmasını kontrol edin.
6. `Önerilene dön` seçeneğini kullanıp rezervasyonu kaydedin; sezon önerisiyle aynı fiyatın `seasonal_rate` olarak snapshotlandığını kontrol edin.
7. Sezon dışı bir tarih aralığında rezervasyon oluşturun; oda tipi varsayılan fiyatının önerildiğini ve `room_type_default` olarak saklandığını kontrol edin.
8. Sezon fiyatını değiştirin veya silin; daha önce kaydedilmiş rezervasyonun gecelik ücretini ve folyo bakiyesini yeniden açıp karşılaştırın.

Beklenen sonuç: Küçük tesis için gerekli sezon fiyatı yönetimi oda tipi ve basit tarih aralığıyla sınırlı kalır; çakışma engellenir, öneri kullanıcı tarafından kolayca değiştirilebilir ve rezervasyon snapshot'ları geçmiş finansal davranışı korur.

## Kat hizmetleri

### CS-KAT-001 — Temizlik ve satış durumunun ayrılması

Mevcut davranış:

- Kat hizmetleri akışı yalnızca `Kirli`, `Temizleniyor`, `Temiz` ve `Kontrol edildi` temizlik durumlarını değiştirebilir.
- Odanın rezervasyona kapatılması kat hizmetleri durumu üzerinden yapılamaz; tarih aralıklı `Satış dışı` işlemi oda ve envanter yönetiminden gerçekleştirilir.
- Bugün satış dışı olan oda, kat hizmetleri kartında temizlik durumundan ayrı bir `Satış dışı` rozetiyle gösterilir. Satış dışı bırakma nedeni ve odanın yeniden satışa açılacağı tarih kart üzerinde bulunur.
- Satış durumu ile temizlik durumu bağımsızdır; satış dışı odanın temizliği güncellenebilir ve bu işlem satış dışı dönemini kaldırmaz.
- Önceki sistemden kalan `Kullanım dışı` temizlik durumları `Eski kullanım dışı` olarak görünür ve yeni bir temizlik durumu seçildiğinde normal akışa döner. Yeni `Kullanım dışı` temizlik durumu oluşturulamaz.
- Temizlik durumu değiştirilirken isteğe bağlı kısa bir operasyon notu kaydedilebilir; boş gönderilen not mevcut notu temizler.
- Oda kartında son temizlik güncellemesinin tesis saat dilimindeki zamanı ve işlemi yapan kullanıcı gösterilir.
- Check-out veya konaklama sırasında oda değişikliği sonucunda otomatik olarak kirli durumuna geçen odanın sistem tarafından oluşturulan operasyon notu kartta görünür.
- Oda kartındaki `Geçmiş` işlemi son 20 temizlik durumu değişikliğini en yeniden eskiye doğru salt okunur olarak gösterir. Her kayıtta önceki ve yeni durum, değişiklik zamanı, kullanıcı ve varsa operasyon notu bulunur.

Manuel test:

1. Oda ve envanter ekranından bugünü kapsayan bir satış dışı dönemi oluşturun.
2. Kat hizmetleri ekranında odanın temizlik rozetine ek olarak `Satış dışı` rozetini, nedeni ve yeniden satışa açılacağı tarihi kontrol edin.
3. Temizlik durumu seçiminde `Kullanım dışı` seçeneğinin bulunmadığını doğrulayın.
4. Satış dışı odanın temizlik durumunu değiştirin ve satış dışı bilgisinin korunmaya devam ettiğini kontrol edin.
5. `Satış dışı` filtresinin yalnızca bugün satış dışı olan odaları getirdiğini kontrol edin.
6. Varsa `Eski kullanım dışı` durumundaki odayı filtreleyin ve `Kirli`, `Temizleniyor`, `Temiz` veya `Kontrol edildi` durumlarından birine geçirin.
7. Bir odaya kısa not yazarak temizlik durumunu değiştirin; notu, son güncelleme zamanını ve kullanıcı adını kartta kontrol edin.
8. Not alanını temizleyip durumu yeniden değiştirin ve önceki notun kaldırıldığını doğrulayın.
9. Bir rezervasyona check-out uygulayın ve odanın `Kirli` durumuyla birlikte `Check-out sonrası` notunu gösterdiğini kontrol edin.
10. Oda kartından `Geçmiş` panelini açıp manuel ve otomatik durum değişikliklerinin doğru sırayla; önceki/yeni durum, not, zaman ve kullanıcı bilgileriyle gösterildiğini kontrol edin.

Beklenen sonuç: Temizlik operasyonu ile satış envanteri birbirine karışmaz; satış dışı bilgisi kat hizmetlerinde görünür ancak yalnız oda ve envanter akışından yönetilir. Güncel temizlik bilgisi kartta, son 20 değişiklik ise düzenlenemeyen geçmiş panelinde izlenebilir.

### CS-KAT-002 — Aynı gün oda dönüşü önceliği

Mevcut davranış:

- Aynı işletme gününde bir rezervasyondan çıkacak ve başka bir onaylı rezervasyona giriş verecek oda, aynı gün oda dönüşü olarak belirlenir.
- Çıkış henüz yapılmamışken de tamamlandıktan sonra oda kirli duruma geçtiğinde de öncelik korunur. Yeni giriş iptal edildiğinde, gelmedi olarak işaretlendiğinde veya check-in tamamlandığında öncelik sona erer.
- Kat hizmetleri ekranında bu odalar `Tümü` görünümünde hazır olmayanlar önce gelecek şekilde üstte sıralanır ve `Öncelikli dönüş` filtresiyle tek başına görüntülenebilir.
- Kirli veya temizlenmekte olan dönüş odası `Öncelikli dönüş`, temiz veya kontrol edilmiş oda `Dönüşe hazır` rozetiyle gösterilir.
- Operasyon sayfası aynı gün dönüş oda sayısını, hazır oda sayısını ve oda adlarını özetler. İlgili geliş kartında da aynı gün dönüş odaları ayrıca işaretlenir.
- Kat hizmetleri rolüne sunulan dönüş verisi misafir, iletişim ve folyo bilgisi içermez; yalnız oda, temizlik durumu ve rezervasyon kodları bulunur.
- Hesaplama tesisin işletme tarihine göre yapılır ve ekranlar en geç 30 saniyede bir güncellenir; hızlı check-in/check-out ve temizlik güncellemesinden sonra ilgili veri ayrıca yenilenir.

Manuel test:

1. Aynı odada ilk rezervasyonun çıkışını ve ikinci onaylı rezervasyonun girişini işletme tarihi olarak bugüne ayarlayın.
2. Operasyon sayfasında dönüş özetini ve ikinci rezervasyonun geliş kartındaki aynı gün dönüş rozetini kontrol edin.
3. Kat hizmetleri ekranında odanın listenin üstünde ve `Öncelikli dönüş` filtresinde bulunduğunu doğrulayın.
4. İlk rezervasyona check-out yapın; odanın kirli duruma geçmesine rağmen dönüş önceliğinin korunmasını kontrol edin.
5. Odayı `Temiz` ve ardından `Kontrol edildi` durumuna getirerek rozetin `Dönüşe hazır` olmasını ve operasyon özetindeki hazır sayısının artmasını kontrol edin.
6. İkinci rezervasyona check-in yapın; odanın aynı gün dönüş özetinden ve filtresinden çıktığını doğrulayın.
7. Ayrı bir örnekte ikinci rezervasyonu iptal veya `Gelmedi` yaparak önceliğin yine kalktığını kontrol edin.
8. Kat hizmetleri rolüyle dönüş özetinin çalıştığını ve yanıtta misafir ya da finansal bilgi bulunmadığını doğrulayın.

Beklenen sonuç: Aynı gün yeniden satılan odalar çıkıştan yeni giriş tamamlanana kadar iki operasyon ekranında öncelikli görünür; temizlik hazırlığı gerçek zamanlı olarak ayırt edilir ve kat hizmetleri gereksiz konuk/finans verisine erişmez.

## Rezervasyon düzenleme

### CS-DUZ-001 — Düzenlenebilir rezervasyonlar

Mevcut davranış:

- Onaylanmış rezervasyonda misafir, not, oda, tarih ve fiyat bilgileri düzenlenebilir.
- Check-in yapılmış rezervasyonda misafir bilgileri ve resepsiyon notu düzenlenebilir.
- Check-in sonrasında oda ve konaklama tarihleri genel rezervasyon düzenleme ekranından değiştirilemez; çıkış tarihi yalnızca ayrı “Konaklamayı uzat” akışından ileri alınabilir.
- Check-in sonrasında genel düzenleme işlemi kullanıcıya `Misafir ve notları düzenle` adıyla gösterilir.
- Uzatma, kısaltma ve oda değiştirme işlemleri `Konaklama işlemleri` menüsünde gruplanır; check-out ayrı ana işlem olarak görünür kalır.
- İptal edilmiş, gelmedi veya çıkış yaptı durumundaki rezervasyonlar düzenlenemez.

Manuel test:

1. Onaylanmış rezervasyonun not, konaklayan, oda ve tarih bilgilerini düzenleyin.
2. Check-in yaptıktan sonra düzenleme ekranında oda ve tarih alanlarının sunulmadığını; misafir ve not alanlarının kaydedilebildiğini kontrol edin.
3. Check-in sonrasında `Konaklama işlemleri` menüsünün uzatma, kısaltma ve oda değiştirme seçeneklerini açtığını kontrol edin.
4. Check-out veya iptal sonrasında düzenleme işleminin sunulmadığını kontrol edin.

Beklenen sonuç: Onaylı rezervasyonun bütün düzenlenebilir alanları değiştirilebilir; check-in sonrasında genel düzenleme ekranında yalnızca misafir ve not bilgileri değiştirilebilir; son durumlardan sonra düzenleme yapılamaz.

### CS-DUZ-002 — Konaklama uzatma

Mevcut davranış:

- Konaklama yalnızca check-in yapılmış rezervasyonda uzatılabilir.
- Birden fazla odalı rezervasyonda uzatılacak odalar ayrı ayrı seçilebilir ve her oda için farklı yeni çıkış tarihi belirlenebilir.
- Yeni çıkış tarihi ilgili odanın mevcut çıkış tarihinden sonra olmak zorundadır.
- Seçilen oda, uzatma aralığında başka aktif rezervasyonla çakışıyorsa veya hizmet dışıysa işlem yapılmaz.
- Ek geceler odanın rezervasyonda kayıtlı gecelik fiyatıyla hesaplanır.
- Kayıtlı gecelik fiyat sıfırsa güncel oda fiyatı yalnız öneri olarak gösterilir; kullanıcı ek gecelik fiyatı kontrol edip girmeden uzatma yapılamaz.
- Ücretsiz uzatma için sıfır fiyat girilebilir ancak kullanıcı bu sonucu ayrıca onaylamak zorundadır.
- Mevcut oda ücreti değiştirilmez veya silinmez; yalnızca ek geceler için yeni bir oda ücreti folyo hareketi oluşturulur.
- Birden fazla oda birlikte uzatılırken kontrollerden biri başarısız olursa hiçbir oda veya folyo hareketi değiştirilmez.
- Uzatma işlemi rezervasyon geçmişine etkilenen odalar, önceki/yeni çıkış tarihleri, ek gece ve ücret bilgileriyle kaydedilir.
- Konaklamayı kısaltma ve oda değiştirme bu akışın kapsamında değildir.

Manuel test:

1. Check-in yapılmamış bir rezervasyonda “Konaklamayı uzat” işleminin sunulmadığını kontrol edin.
2. Check-in yapılmış tek odalı rezervasyonu bir gece uzatın.
3. Takvimde odanın yeni çıkış tarihine kadar dolu göründüğünü ve folyoda yalnızca ek gece için yeni oda ücreti oluştuğunu kontrol edin.
4. Birden fazla odalı rezervasyonda yalnız bir odayı uzatın; diğer odanın çıkış tarihinin değişmediğini kontrol edin.
5. Birden fazla oda seçerek odaları farklı çıkış tarihlerine uzatın.
6. Başka aktif rezervasyonla çakışan veya hizmet dışı olan bir tarihe uzatmayı deneyin.
7. Çakışan oda ile müsait odayı aynı işlemde uzatmayı deneyip ikisinin de değişmeden kaldığını kontrol edin.
8. Mevcut çıkış tarihini veya daha erken bir tarihi seçmenin engellendiğini kontrol edin.
9. Gecelik fiyatı sıfır olan eski bir kaydı uzatın; güncel oda fiyatının önerildiğini, fiyat girmeden işlemin tamamlanamadığını ve sıfır fiyatın ayrıca onay istediğini kontrol edin.

Beklenen sonuç: Yalnız check-in yapılmış rezervasyon uzatılabilir; müsait odaların çıkış tarihi ileri alınır ve ek gecelerin ücreti ayrı folyo hareketi olarak kaydedilir. Çakışmalı toplu işlem bütünüyle reddedilir ve mevcut ücret hareketleri korunur.

### CS-DUZ-003 — Konaklama sırasında oda değişikliği

Mevcut davranış:

- Oda değişikliği yalnızca check-in yapılmış rezervasyonlarda yapılabilir.
- Bir işlemde tek bir aktif oda, kalan konaklama süresi için başka bir odaya taşınır.
- Kaynak odadaki tüm konaklayanlar birlikte yeni odaya atanır; tek bir konaklayanı ayırma bu akışın kapsamında değildir.
- Hedef oda aynı tesiste, aktif, kalan konaklama tarihlerinde müsait ve hizmet dışı olmayan bir oda olmalıdır.
- Hedef odanın yetişkin/çocuk kapasitesi taşınan konaklayanlara yetmeli ve kat hizmetleri durumu `Temiz` veya `Kontrol edildi` olmalıdır.
- Oda değişikliği konaklama tarihlerini, kayıtlı gecelik fiyatı ve folyo hareketlerini değiştirmez.
- Değişiklik ekranı mevcut ve hedef odanın oda tipini birlikte gösterir. Hedef oda tipi farklıysa ve tesisin tanımlı varsayılan gecelik fiyatı mevcut oda tipinden yüksekse `Ücretsiz upgrade` nedeni kullanılabilir.
- Aynı oda tipine, eşit varsayılan fiyatlı veya daha düşük varsayılan fiyatlı bir oda tipine geçiş ücretsiz upgrade olarak kaydedilemez; diğer oda değişikliği nedenleri kullanılmaya devam eder.
- Ücretsiz upgrade sırasında rezervasyonun kayıtlı gecelik fiyatı hedef oda tipinin varsayılan fiyatına yükseltilmez; tarihler ve folyo gibi mevcut fiyat da aynen korunur.
- Önceki işletme günlerinde kalınan oda segmentleri geçmişte görünmeye devam eder; yeni oda, değişiklik yapılan işletme gününden planlanan çıkış tarihine kadar aktif konaklama odası olur.
- Önceki oda değişiklik tamamlandığında `Kirli` durumuna alınır ve kat hizmetleri geçmişine kaydedilir.
- Oda değişikliği nedeni, önceki/yeni oda tipi ve isteğe bağlı açıklama denetim geçmişine kaydedilir. Ücretsiz upgrade geçmişte `Standart → Deluxe · Ücretsiz upgrade` biçiminde ayırt edilir.
- Planlanan çıkış tarihi geçmiş rezervasyonda önce konaklama uzatılmadan oda değiştirilemez.

Manuel test:

1. Onaylanmış veya çıkış yapmış rezervasyonda “Oda değiştir” işleminin sunulmadığını kontrol edin.
2. Check-in yapılmış tek odalı rezervasyonda müsait ve temiz bir hedef oda seçerek değişikliği tamamlayın.
3. Takvimde önceki oda segmentinin işletme gününde bittiğini, yeni oda segmentinin aynı gün başlayıp planlanan çıkışta bittiğini kontrol edin.
4. Konaklayanların yeni odaya geçtiğini; gecelik fiyatın, çıkış tarihinin ve folyo bakiyesinin değişmediğini kontrol edin.
5. Eski odanın kat hizmetlerinde `Kirli` durumuna geçtiğini kontrol edin.
6. Dolu, hizmet dışı, hazır olmayan veya kapasitesi yetersiz bir hedef odaya taşımayı deneyin.
7. Çok odalı rezervasyonda yalnız bir aktif odayı taşıyıp diğer odanın ve misafirlerinin değişmediğini kontrol edin.
8. Aynı rezervasyonda art arda oda değişikliği yaparak önceki odaların tarihsel segment olarak korunduğunu kontrol edin.
9. Varsayılan fiyatı daha yüksek farklı bir oda tipi seçin; `Ücretsiz upgrade` nedeninin kullanılabilir olduğunu ve işlem öncesi fiyatın korunacağı bilgisini kontrol edin.
10. Ücretsiz upgrade'i tamamlayıp rezervasyon fiyatı ve folyonun değişmediğini; geçmişte önceki/yeni oda tipiyle birlikte `Ücretsiz upgrade` yazdığını doğrulayın.
11. Aynı oda tipine, eşit fiyatlı farklı tipe ve daha düşük fiyatlı tipe geçişte `Ücretsiz upgrade` nedeninin seçilemediğini; API'ye doğrudan gönderilen geçersiz isteğin de reddedildiğini kontrol edin.

Beklenen sonuç: Uygun hedef odaya taşıma tek işlemde tamamlanır; oda ve konaklayan geçmişi korunur, folyo değişmez ve eski oda temizliğe gönderilir. Gerçek üst tip geçişi fiyat değiştirilmeden ücretsiz upgrade olarak izlenebilir; uygun olmayan hedef oda veya yanlış upgrade sınıflandırması hiçbir veriyi değiştirmeden reddedilir.

### CS-DUZ-004 — Konaklama süresini kısaltma

Mevcut davranış:

- Konaklama yalnızca check-in yapılmış rezervasyonda ve gelecekteki planlanan çıkış tarihi için kısaltılabilir.
- Bugünkü ayrılış konaklama kısaltma olarak değil, mevcut check-out işlemiyle tamamlanır.
- Birden fazla odalı rezervasyonda kısaltılacak odalar ayrı ayrı seçilebilir ve her oda için farklı yeni çıkış tarihi belirlenebilir.
- Yeni çıkış tarihi, işletme gününden sonra ve odanın mevcut çıkış tarihinden önce olmak zorundadır.
- Seçilen odalar yeni çıkış tarihinde envantere açılır.
- Kullanıcı finansal sonucu açıkça seçmeden işlem yapılamaz: kullanılmayan gece ücretleri folyodan düşülebilir veya mevcut ücret korunabilir.
- Ücret düşme seçildiğinde kullanılmayan geceler odanın kayıtlı gecelik fiyatıyla hesaplanır ve ayrı bir `discount` folyo hareketi oluşturulur.
- Seçilen odalarda kayıtlı ücret yoksa indirim seçenekleri gösterilmez; kullanıcıya düşülecek oda ücreti bulunmadığı ve yalnız tarihin değişeceği açıklanır.
- Mevcut oda ücreti değiştirilmez veya silinmez; böylece finansal hareket geçmişi korunur.
- Mevcut ücreti koruma seçildiğinde yalnız çıkış tarihi değişir, folyo bakiyesi değişmez.
- Birden fazla oda tek işlemde kısaltılır ve odalardan biri doğrulanamazsa hiçbir oda veya folyo hareketi değiştirilmez.
- Kısaltma işlemi; önceki/yeni çıkış tarihleri, azaltılan gece ve ücret bilgileri ile finansal karar üzerinden denetim geçmişine kaydedilir.

Manuel test:

1. Check-in yapılmamış rezervasyonda “Konaklamayı kısalt” işleminin sunulmadığını kontrol edin.
2. Check-in yapılmış bir odanın çıkışını bir gün erkene alın ve “Folyodan düş” seçeneğini kullanın.
3. Takvimde odanın yeni çıkış tarihinde açıldığını ve folyoda kullanılmayan gece tutarında indirim hareketi oluştuğunu kontrol edin.
4. Başka bir rezervasyonda “Mevcut ücreti koru” seçeneğini kullanıp çıkış tarihi değişirken folyo bakiyesinin aynı kaldığını kontrol edin.
5. Finansal seçenek belirlemeden işlemi tamamlamayı deneyin.
6. Yeni çıkış tarihi olarak bugünü, mevcut çıkış tarihini veya daha ileri bir tarihi seçmeyi deneyin.
7. Çok odalı rezervasyonda yalnız bir odayı kısaltıp diğer odanın değişmediğini kontrol edin.
8. Birden fazla odayı farklı tarihlere kısaltıp toplam folyo indiriminin kaldırılan gecelerle eşleştiğini kontrol edin.
9. Gecelik fiyatı ve oda ücreti bulunmayan eski bir kaydı kısaltın; indirim seçeneği yerine bilgilendirme gösterildiğini ve folyo bakiyesinin değişmediğini kontrol edin.

Beklenen sonuç: Seçilen aktif odalar geçerli yeni çıkış tarihlerine kısaltılır ve envanter serbest kalır. Kullanıcının finansal kararına göre kullanılmayan gece tutarı ayrı hareketle folyodan düşülür veya mevcut ücret korunur; özgün ücret geçmişi değiştirilmez.

### CS-DUZ-005 — Rezervasyon işlem geçmişi

Mevcut davranış:

- Rezervasyon detayındaki `İşlem geçmişi` bölümü varsayılan olarak kapalıdır ve yalnızca kullanıcı açtığında yüklenir.
- Rezervasyon oluşturma ve düzenleme; check-in, check-out, iptal ve gelmedi durumları; oda değişikliği ile konaklama uzatma/kısaltma işlemleri geçmişte gösterilir.
- Her işlemde tesis saat dilimine göre tarih-saat ve işlemi yapan kullanıcı gösterilir.
- Oda değişikliği, uzatma, kısaltma ve iptal gibi işlemlerin operasyonel ayrıntıları teknik alan adları yerine son kullanıcıya uygun metinlerle açıklanır.
- Kullanıcının eklediği ekstra ücret, aldığı tahsilat, yaptığı ödeme iadesi ve iptal ettiği ekstra ücret işlem geçmişinde tutar ve ilgili yöntem/kategoriyle özetlenir.
- Folyo, finansal hareketlerin ve bakiyenin ayrıntılı esas kaydıdır. İşlem geçmişi aynı hareketleri yalnızca “ne oldu, kim yaptı, ne zaman yaptı” özeti olarak gösterir.
- Otomatik oda ücretleri, konaklama uzatmasında oluşan ve uzatma kaydında zaten açıklanan ücretler, indirimler ile teknik bakiye hareketleri işlem geçmişine ikinci bir olay olarak eklenmez.
- Geçmiş yalnızca okunabilir; mevcut denetim kayıtları bu ekran üzerinden değiştirilemez veya silinemez.
- Yalnızca seçili tesise ve açılan rezervasyona ait işlem kayıtları görüntülenebilir.

Manuel test:

1. Yeni bir rezervasyon oluşturup detayındaki `İşlem geçmişi` bölümünü açın.
2. Oluşturma kaydında işlem başlığını, işlem yapan kullanıcıyı ve tesisin saat dilimindeki tarih-saati kontrol edin.
3. Rezervasyonu düzenleyip geçmişi yeniden açarak güncelleme kaydının en üstte oluştuğunu kontrol edin.
4. Check-in yapılmış farklı rezervasyonlarda oda değiştirme, konaklama uzatma ve kısaltma işlemleri uygulayın; oda, tarih, gece ve finansal karar özetlerini kontrol edin.
5. Bir rezervasyonu iptal edip kayıtlı iptal nedeninin geçmişte anlaşılır metinle gösterildiğini kontrol edin.
6. İşlem geçmişinin kayıtlar üzerinde düzenleme veya silme işlemi sunmadığını kontrol edin.
7. Folyoya sırasıyla ekstra ücret, tahsilat ve ödeme iadesi ekleyin; geçmiş açıkken her işlemin tutar, kategori veya ödeme yöntemiyle anında eklendiğini kontrol edin.
8. Manuel ekstra ücreti iptal edin; geçmişte iptal edilen hareket ve iptal nedeninin tek bir kullanıcı işlemi olarak gösterildiğini kontrol edin.
9. Otomatik oda ücreti ve konaklama kısaltmasında oluşan indirim için geçmişte ayrıca finansal olay oluşmadığını kontrol edin.

Beklenen sonuç: Rezervasyonun desteklenen operasyonları ve kullanıcı tarafından başlatılan finansal işlemler en yeni işlem üstte olacak şekilde, işlemi yapan kullanıcı ve doğru yerel zamanla okunabilir bir geçmiş olarak gösterilir; folyo ayrıntılı finansal kayıt olmaya devam eder ve kayıtlar geçmiş ekranından değiştirilemez.

## Misafir kayıtları

### CS-MUS-001 — Misafir arşivleme

Mevcut davranış:

- Misafir arşivleme ve geri yükleme işlemlerini yalnızca tesis sahibi rolü yapabilir.
- Aktif veya yaklaşan rezervasyonu bulunan misafir arşivlenemez.
- Arşivlenmiş misafir düzenlenemez ve arşivlenmiş misafirle yeni rezervasyon oluşturulamaz.
- Arşivlenmiş misafir geri yüklenebilir.

Manuel test:

1. Yaklaşan rezervasyonu bulunan misafiri arşivlemeyi deneyin.
2. Aktif rezervasyonu kalmayan misafiri arşivleyin.
3. Arşivlenmiş misafiri düzenlemeyi ve rezervasyona eklemeyi deneyin.
4. Misafiri geri yükleyip işlemleri tekrar deneyin.

Beklenen sonuç: Aktif/gelecek rezervasyon varken arşivleme; arşivliyken düzenleme ve rezervasyona ekleme engellenir. Geri yüklemeden sonra misafir yeniden kullanılabilir.

## Folyo ve finansal hareketler

### CS-FOL-001 — Folyo hareketleri ve kapanış

Mevcut davranış:

- Rezervasyon oluşturulurken rezervasyona bağlı bir folyo oluşturulur.
- Oda ücretleri folyo hareketi olarak kaydedilir.
- Folyo giriş formu varsayılan olarak `Tahsilat al` modunda açılır; `Tahsilat al`, `Ekstra ekle` ve yetkili rollerde `İade yap` sırasıyla gösterilir. Yalnızca seçilen işleme ait alanlar gösterilir.
- Pozitif folyo bakiyesi tahsilat formuna varsayılan tutar olarak gelir. Sıfır bakiyeli veya fazla ödemeli folyoda tahsilat tutarı boş başlar; ekstra ve iade modlarına geçildiğinde tutar temizlenir.
- Manuel ekstra ücret için `Minibar`, `Restoran` veya `Diğer` kategorilerinden biri ve açıklama seçilmelidir.
- Oda ücreti rezervasyondan otomatik oluştuğu için manuel ekstra kategorileri arasında sunulmaz.
- Ekstra kategorisi finansal hareketle birlikte saklanır ve folyo hareket listesinde gösterilir.
- Tahsilat eklenirken `Nakit`, `Kredi / banka kartı`, `Banka havalesi` veya `Diğer` ödeme yöntemlerinden biri seçilmelidir.
- Seçilen ödeme yöntemi finansal hareketle birlikte saklanır ve folyo hareket listesinde gösterilir.
- İade işlemini yalnızca işletme sahibi veya yönetici yapabilir; resepsiyon rolüne iade modu gösterilmez ve API isteği reddedilir.
- İade için pozitif tutar, yöntem ve açıklama zorunludur; işlem uygulama içi onaydan sonra kaydedilir.
- İade edilebilir tutar, toplam tahsilatlardan daha önce yapılmış iadelerin düşülmesiyle hesaplanır.
- Yeni iade kalan iade edilebilir tutarı aşamaz; bu sınır arayüzde gösterilir ve API tarafından da kontrol edilir.
- İade yöntemi folyo hareket listesinde gösterilir ve iade tutarı folyo bakiyesini artırır.
- Finansal hareketler doğrudan değiştirilmez; düzeltmeler ters kayıt veya iade hareketiyle yapılır.
- Check-out sırasında yalnızca sıfır bakiyeli folyo kapanır; borçlu veya fazla ödemeli folyo açık kalır.
- Folyo bakiyesinin sıfır olması check-out için zorunlu değildir.
- Sıfır olmayan bakiyeyle Takvim rezervasyon detayından veya Operasyon sayfasından check-out yapılırken bakiye türü ve tutarı gösterilir; kullanıcıya folyonun tahsilat veya ödeme iadesi için açık kalacağı bildirilir.
- Check-out yapılmış rezervasyonun açık folyosuna yeni ekstra ücret eklenemez; yalnızca bakiyeyi sonuçlandıran tahsilat, ödeme iadesi ve mevcut ekstra ücret iptali işlemleri yapılabilir.
- Check-out sonrasında açık kalan folyo bakiyesi sıfırlandığında otomatik kapanır.
- İptal veya gelmedi işlemi sırasında oda ücretleri terslenebilir veya korunabilir; tersleme yalnızca aktif oda ücretleri için bağlantılı `reversal` hareketleri oluşturur, ekstra/tahsilat/iade hareketlerine dokunmaz.
- İptal veya gelmedi durumundaki açık folyoya yeni ekstra eklenemez; ödeme alınabilir ve işletme sahibi/yönetici rolü iade yapabilir. Bakiye sıfırlandığında folyo otomatik kapanır.
- Kapalı folyoya ek ücret, ödeme veya iade hareketi eklenemez.
- Her folyo hareketinde hareket türü, işlem tarihi ve saati ile işlemi yapan kullanıcının adı gösterilir. Tarih ve saat tesisin kayıtlı saat dilimine göre biçimlendirilir.
- Bir ekstra ücret iptal kaydı, bağlı olduğu orijinal ekstra ücretin açıklamasını gösterir.
- Kullanıcı tarafından oluşturulan ekstra ücret, tahsilat, ödeme iadesi ve ekstra ücret iptali rezervasyon işlem geçmişinde de kısa bir aktivite özeti olarak yer alır; bakiye ve ayrıntılı finansal kayıt için folyo esas alınır.

Manuel test:

1. Ücretli bir rezervasyon oluşturup folyosundaki oda ücretini kontrol edin.
2. Folyo formunun `Tahsilat al` modunda açıldığını, sekmenin `Ekstra ekle`den önce geldiğini ve pozitif folyo bakiyesinin varsayılan tahsilat tutarı olduğunu kontrol edin; ödeme yöntemi seçmeden tahsilat eklemeyi deneyin.
3. Nakit, kredi/banka kartı, banka havalesi ve diğer yöntemleri ayrı tahsilatlarda seçerek hareket satırındaki etiketi kontrol edin.
4. `Ekstra ekle` moduna geçip kategori veya açıklama seçmeden hareket eklemeyi deneyin.
5. Minibar, restoran ve diğer kategorileri ayrı ekstra hareketlerinde seçerek hareket satırındaki etiketi kontrol edin; manuel oda ücreti seçeneği bulunmadığını doğrulayın.
6. `Tahsilat al` moduna geçtiğinizde ekstra kategorisinin, `Ekstra ekle` moduna geçtiğinizde ödeme yönteminin görünmediğini kontrol edin.
7. Resepsiyon rolünde `İade yap` modunun görünmediğini; işletme sahibi veya yönetici rolünde göründüğünü kontrol edin.
8. Tahsilat bulunmayan folyoda veya kalan iade edilebilir tutardan büyük bir değerle iade yapmayı deneyin.
9. Geçerli tutar, yöntem ve açıklamayla iadeyi başlatın; onaydan vazgeçince hareket oluşmadığını, onaylayınca iade yönteminin listede göründüğünü kontrol edin.
10. İadeden sonra kalan iade edilebilir tutarın ve folyo bakiyesinin güncellendiğini kontrol edin.
11. Bakiyeyi sıfırda bırakmadan Operasyon sayfasından check-out'u başlatın ve bakiye uyarısını kontrol edin.
12. Uyarıyı onaylayarak check-out yapın.
13. Bakiyeli check-out sonrasında yeni ekstra eklemeyi ve tahsilat almayı ayrı ayrı deneyin.
14. Son tahsilatla bakiyeyi sıfırlayıp folyonun kapandığını, ardından yeni hareket eklenemediğini kontrol edin.
15. Farklı kullanıcılarla folyo hareketi oluşturup hareket türü, işlem zamanı ve kullanıcı adının doğru gösterildiğini kontrol edin.

Beklenen sonuç: Form yalnızca seçilen işlem alanlarını gösterir; kategorisiz veya açıklamasız ekstra ve yöntemsiz tahsilat eklenemez; seçilen kategori veya yöntem hareket satırında doğru görünür; iade yalnızca yetkili rolde ve kalan tahsilat sınırı içinde kaydedilir; hareketler bakiyeye doğru işaretle yansır; sıfır olmayan bakiye kullanıcıya bildirilir ancak check-out'u engellemez; ayrılmış rezervasyona yeni ekstra eklenemez ve folyo bakiye sıfırlandığında kapanır.

### CS-FOL-002 — Manuel ekstra ücret iptali

Mevcut davranış:

- Finansal hareketler silinmez veya geçmişe dönük değiştirilmez.
- Yalnızca açık folyodaki manuel `extra` hareketi kullanıcıya “Ekstra ücreti iptal et” olarak sunulan işlemle düzeltilebilir.
- Bu işlem tüm rezervasyonu veya folyoyu geri almaz; yalnızca seçilen ekstra ücretin bakiyedeki etkisini tamamen sıfırlar.
- Finansal iz korunur: orijinal hareket “İptal edildi” olarak kalır ve aynı tutarı bakiyeden düşüren bağlantılı teknik bir `reversal` hareketi oluşturulur.
- Ekstra ücret iptalini yalnızca işletme sahibi veya yönetici yapabilir.
- En az 3, en fazla 200 karakterlik iptal nedeni zorunludur.
- Aynı ekstra ücret ikinci kez iptal edilemez; eş zamanlı istekler folyo satırı kilitlenerek sıralanır.
- Otomatik oda ücretleri bu işlemle iptal edilemez; rezervasyon tarih veya fiyat düzenleme akışı kullanılır.
- Yanlış tahsilat, ekstra ücret iptali yerine iade işlemiyle düzeltilir.
- Kapalı folyodaki ekstra ücret iptal edilemez.
- İptal nedeni, orijinal hareket, teknik ters kayıt ve işlemi yapan kullanıcı audit kaydında saklanır.

Manuel test:

1. Açık folyoya manuel minibar veya restoran ekstrası ekleyin.
2. Resepsiyon rolünde ekstra satırında ücret iptal ikonunun görünmediğini kontrol edin.
3. İşletme sahibi veya yönetici rolünde ücret iptal ikonunu seçin; üç karakterden kısa nedenle onaylamayı deneyin.
4. Geçerli bir neden girip önce vazgeçin; folyo hareketlerinin ve bakiyenin değişmediğini kontrol edin.
5. İşlemi yeniden açıp onaylayın; orijinal hareketin “İptal edildi” etiketini, ücret iptali satırını ve bakiyenin ekstra öncesindeki değere döndüğünü kontrol edin.
6. Aynı ekstra ücreti yeniden iptal etmeye çalışın.
7. Otomatik oda ücreti, tahsilat ve iade satırlarında ücret iptal ikonunun sunulmadığını kontrol edin.
8. Check-out ile folyoyu kapatıp daha önce iptal edilmemiş bir ekstra üzerinde işlem yapmayı deneyin.

Beklenen sonuç: Yalnızca yetkili kullanıcı açık folyodaki manuel ekstra ücreti bir kez iptal edebilir; ücretin bakiyedeki etkisi tamamen kaldırılır, orijinal finansal iz korunur ve diğer hareket türleri değişmez.

### CS-FOL-003 — Yazdırılabilir hesap dökümü

Mevcut davranış:

- İşletme sahibi, yönetici ve resepsiyon rolleri folyo başlığındaki `Hesap dökümü` bağlantısıyla rezervasyona ait yazdırılabilir görünümü yeni sekmede açabilir.
- Kat hizmetleri rolü hesap dökümü sayfasına erişemez.
- Hesap dökümü; tesis adını, rezervasyon kodunu ve durumunu, folyo durumunu, ana misafiri, tahsis edilen odaları ve konaklama tarihlerini gösterir.
- Tüm folyo hareketleri işlem tarihi ve saati, açıklama, hareket türü, işlemi yapan kullanıcı ve tutarla birlikte listelenir.
- İptal edilen ekstra ücretin orijinal hareketi ve onu dengeleyen ücret iptali hareketi finansal izi korumak için dökümde birlikte görünür.
- Toplam ücret, indirim ve ücret iptali, tahsilat, ödeme iadesi ile kalan veya fazla ödenen bakiye ayrı ayrı gösterilir.
- Tarih ve saatler tesisin kayıtlı saat dilimine, tutarlar folyonun para birimine göre biçimlendirilir.
- Yazdır düğmesi tarayıcının yazdırma ekranını açar; uygulama navigasyonu ve ekran düğmeleri basılı döküme dahil edilmez.
- Bu çıktı fatura, e-arşiv veya mali makbuz değildir; belgede açıkça `Mali belge değildir` ifadesi yer alır.

Manuel test:

1. Oda ücreti, manuel ekstra, iptal edilmiş ekstra, tahsilat ve ödeme iadesi bulunan bir rezervasyonun folyosunu açın.
2. `Hesap dökümü` bağlantısını seçip görünümün yeni sekmede açıldığını kontrol edin.
3. Tesis, rezervasyon, ana misafir, oda ve konaklama bilgilerinin seçilen rezervasyonla eşleştiğini doğrulayın.
4. Folyo panelindeki tüm hareketleri dökümle karşılaştırın; işlem zamanı, kullanıcı, açıklama, tür ve tutarların eksiksiz olduğunu kontrol edin.
5. İptal edilmiş ekstra ücretin hem orijinal hem de dengeleyici hareketinin görünmeye devam ettiğini kontrol edin.
6. Toplam ücret, indirim ve ücret iptali, tahsilat, ödeme iadesi ve bakiye değerlerini folyo hareketleriyle karşılaştırın.
7. `Yazdır` düğmesini seçip yazdırma önizlemesinde uygulama navigasyonu ile ekran düğmelerinin bulunmadığını ve içeriğin A4 sayfaya uygun olduğunu kontrol edin.
8. Belgede `Mali belge değildir` açıklamasının bulunduğunu doğrulayın.
9. Kat hizmetleri rolüyle doğrudan hesap dökümü adresini açmayı deneyin.

Beklenen sonuç: Yetkili kullanıcı seçilen rezervasyonun eksiksiz ve finansal izi koruyan folyo dökümünü ayrı bir yazdırma görünümünde açabilir; toplamlar folyo ile uyuşur, mali belge uyarısı görünür ve kat hizmetleri rolü döküme erişemez.

## Tesis ayarları

### CS-TES-001 — İşletme günü kapanış saati

Mevcut davranış:

- İşletme günü kapanış saati tesise özel bir ayardır ve `Tesis ayarları > Operasyon ayarları` alanında gösterilir.
- Bu ayarı yalnızca işletme sahibi değiştirebilir; diğer roller Tesis ayarları sayfasına ve ayar API'sine erişemez.
- Customer paneli yalnız mevcut tesisin bilgilerini gösterir; ikinci tesis ekleme veya paket kotası kontrolü sunmaz.
- Saat `00:00`–`23:59` aralığında saat ve dakika olarak seçilir.
- Değişiklik uygulama içi onaydan sonra kaydedilir ve sonraki operasyonların işletme günü hesabına hemen uygulanır.
- Ayar güncellendiğinde oturumdaki tesis bilgisi ve Kasa verileri yenilenir; kullanıcı yeniden giriş yapmak zorunda kalmaz.
- Her kapanış saati değişikliği tesisin yerel takvim tarihiyle değiştirilemez bir ayar geçmişine eklenir.
- Daha önce kaydedilmiş tahsilat ve ödeme iadelerinin sabit işletme tarihleri değişmez.
- Önceki ve yeni kapanış saati, işlemi yapan kullanıcıyla ilişkilendirilen audit kaydında saklanır.

Manuel test:

1. İşletme sahibi rolüyle Tesis ayarları sayfasını açıp mevcut kapanış saatinin tesis kartı ve operasyon ayarında aynı olduğunu; ikinci tesis ekleme kontrolünün bulunmadığını doğrulayın.
2. Saati değiştirmeden `Kaydet` düğmesinin pasif olduğunu doğrulayın.
3. Geçerli başka bir saat seçip kaydetmeyi başlatın; onay ekranında değişikliğin sonraki operasyonlara uygulanacağı açıklamasını kontrol edin.
4. Önce vazgeçip saatin değişmediğini, ardından yeniden deneyip onaylayarak yeni saatin hem tesis kartında hem ayar alanında gösterildiğini kontrol edin.
5. Kasa sayfasını açıp güncel işletme günü aralığının ve `Devam ediyor` durumunun yeni saate göre hesaplandığını doğrulayın.
6. Yeni bir tahsilat ekleyip yeni kapanış saatine göre doğru işletme gününde listelendiğini kontrol edin.
7. Değişiklikten önceki bir tahsilat veya iadenin geçmiş Kasa raporundaki işletme gününün değişmediğini doğrulayın.
8. Değişiklikten önceki, hiç kasa hareketi bulunmayan bir işletme gününü açıp başlıktaki saat aralığının o tarihte geçerli olan eski ayarı gösterdiğini kontrol edin.
9. Yönetici, resepsiyon veya kat hizmetleri rolüyle Tesis ayarları sayfasına ve doğrudan ayar adresine erişmeyi deneyin.

Beklenen sonuç: Yalnızca işletme sahibi geçerli bir kapanış saatini onaylayarak değiştirebilir; yeni saat sonraki operasyonlara ve güncel Kasa görünümüne yansır, geçmiş para hareketlerinin işletme günü korunur ve yetkisiz roller ayarı değiştiremez.

## Kullanıcı ve yetkiler

### CS-YET-001 — Tesis kullanıcılarını görüntüleme

Mevcut davranış:

- `Ekip ve yetkiler` ekranı yalnızca işletme sahibine sunulur.
- Liste yalnızca oturumda seçili tesise üyeliği bulunan kullanıcıları gösterir; başka tesise ait üyelikler listeye dahil edilmez.
- Her kullanıcı için ad, kullanıcı adı, tesisteki rol ve hesap durumu gösterilir. Oturumdaki kullanıcı `Siz` etiketiyle ayırt edilir.
- Roller `İşletme sahibi`, `Yönetici`, `Resepsiyon` ve `Kat hizmetleri` adlarıyla gösterilir.
- İşletme sahibi dışındaki kullanıcıların rolü ve tesis erişim durumu liste üzerinden yönetilebilir.

Manuel test:

1. İşletme sahibi hesabıyla `Ekip` ekranını açın.
2. Listelenen kullanıcıların seçili tesise ait olduğunu; ad, kullanıcı adı, rol ve durum bilgilerinin doğru gösterildiğini kontrol edin.
3. Oturumdaki hesabın `Siz` etiketi taşıdığını doğrulayın.
4. Yönetici, resepsiyon veya kat hizmetleri rolüyle `/settings/team` adresini açmayı deneyin.

Beklenen sonuç: İşletme sahibi seçili tesisin kullanıcılarını görüntüler; diğer roller ekrana ve ilgili API verisine erişemez.

### CS-YET-002 — Tesis kullanıcısı oluşturma

Mevcut davranış:

- Yalnızca işletme sahibi seçili tesise yeni kullanıcı hesabı oluşturabilir.
- Kullanıcı için ad, benzersiz kullanıcı adı, rol ve en az 8 karakterli parola zorunludur. Çalışanın e-posta adresi olması gerekmez.
- Yeni kullanıcıya bu akıştan yalnızca `Yönetici`, `Resepsiyon` veya `Kat hizmetleri` rolü verilebilir; `İşletme sahibi` rolü atanamaz.
- Kullanıcı adı küçük harfe dönüştürülerek kaydedilir. Sistemde kullanılan bir kullanıcı adıyla ikinci hesap oluşturulamaz.
- Parola açık metin olarak saklanmaz; hesap, işletme ve seçili tesis üyelikleriyle birlikte tek transaction içinde oluşturulur.
- Kayıt tamamlandığında yeni kullanıcı ekip listesinde görünür ve oluşturulan bilgilerle seçili tesise giriş yapabilir.

Manuel test:

1. İşletme sahibi olarak `Ekip` ekranından `Kullanıcı ekle` formunu açın.
2. Eksik alan, geçersiz kullanıcı adı ve 8 karakterden kısa parolayla kaydetmeyi deneyin.
3. Rol seçeneklerinde `İşletme sahibi` bulunmadığını kontrol edin.
4. Geçerli bilgilerle resepsiyon kullanıcısı oluşturun ve yeni kaydın ekip listesine eklendiğini doğrulayın.
5. Aynı kullanıcı adıyla yeniden kullanıcı oluşturmayı deneyin.
6. Oturumu kapatıp yeni kullanıcının kullanıcı adı ve parolasıyla giriş yapın; yalnız rolüne izin verilen ekranlara erişebildiğini kontrol edin.

Beklenen sonuç: Yalnız işletme sahibi geçerli ve benzersiz bilgilerle seçili tesise kullanıcı oluşturabilir; geçersiz veya tekrarlanan kayıt hiçbir kısmi üyelik bırakmadan reddedilir.

### CS-YET-003 — Kullanıcı rolü ve tesis erişimi

Mevcut davranış:

- Yalnızca işletme sahibi, seçili tesisteki kullanıcıların rolünü ve erişim durumunu değiştirebilir.
- İşletme sahibinin kendi rolü veya tesis erişimi bu ekrandan değiştirilemez; böylece tesis yönetici erişimi yanlışlıkla kapatılamaz.
- Kullanıcı rolü `Yönetici`, `Resepsiyon` veya `Kat hizmetleri` arasında değiştirilebilir. Yetki denetimi sunucuda hemen yeni role göre yapılır; hedef kullanıcının menüleri sayfa yenilendiğinde veya yeniden girişte güncellenir.
- Tesis erişimi pasife alınan kullanıcı o tesise yeniden giriş yapamaz; açık refresh oturumları iptal edilir ve mevcut erişim belirteciyle yapılan sonraki API isteği reddedilir.
- Pasife alma yalnız seçili tesis üyeliğini etkiler. Kullanıcı hesabı ve geçmiş işlem kayıtları silinmez.
- Pasif üyelik yeniden aktifleştirildiğinde kullanıcı mevcut kullanıcı adı ve parolasıyla tesise tekrar giriş yapabilir.

Manuel test:

1. İşletme sahibi olarak bir resepsiyon kullanıcısının rolünü `Kat hizmetleri` olarak değiştirin.
2. Hedef kullanıcının açık oturumunda yetkisiz bir API işlemi deneyin; işlemin yeni role göre reddedildiğini kontrol edin.
3. Hedef kullanıcının sayfasını yenileyip menülerin `Kat hizmetleri` rolüne göre güncellendiğini doğrulayın.
4. Aynı kullanıcının tesis erişimini pasife alın ve açık oturumunda yeni bir işlem yapmayı deneyin.
5. Pasif kullanıcının yeniden giriş yapamadığını ve geçmiş işlemlerindeki kullanıcı adının korunmaya devam ettiğini kontrol edin.
6. Kullanıcıyı yeniden aktifleştirip mevcut kullanıcı adı ve parolasıyla giriş yapın.
7. İşletme sahibi satırında rol veya erişim değiştirme kontrolü bulunmadığını ve API üzerinden yapılacak denemenin reddedildiğini doğrulayın.

Beklenen sonuç: Rol ve tesis erişimi yalnız işletme sahibi tarafından güvenli biçimde değiştirilir; pasif erişim oturumu etkisizleştirir ancak kullanıcı ve geçmiş kayıtlarını silmez.

### CS-YET-004 — Kullanıcı adıyla giriş ve parola değiştirme

Mevcut davranış:

- Tüm roller sisteme kullanıcı adı ve parola ile giriş yapar. Yeni personel hesabı oluşturmak için e-posta adresi gerekmez.
- Geçiş sırasında mevcut hesapların e-posta değerleri kullanıcı adı olarak korunur; mevcut kullanıcılar aynı giriş bilgileriyle devam edebilir.
- Üst alandaki kullanıcı profiline tıklanınca `Hesabım` ekranı açılır.
- Parola değişikliği için mevcut parola, en az 8 karakterli yeni parola ve yeni parola tekrarı zorunludur. Yeni parola mevcut paroladan farklı ve tekrar alanıyla aynı olmalıdır.
- Mevcut parola yanlışsa değişiklik reddedilir. Başarılı değişiklik güvenlik denetim kaydına yazılır; kullanıcının tüm açık erişim ve yenileme oturumları geçersizleştirilir ve giriş ekranına yönlendirilir.
- Yeni müşteri için oluşturulan işletme sahibi ile ekip ekranından oluşturulan veya parolası sıfırlanan personel, geçici parola durumunda oluşturulur. İlk girişte OtelPanel kabuğu üzerinde kapatılamayan parola değiştirme penceresi görür; kendi parolasını değiştirmeden PMS işlemi yapamaz. Bu kural API'de de uygulanır.

Manuel test:

1. İşletme sahibinin oluşturduğu kullanıcı adı ve parola ile giriş yapın.
2. Üst alandaki kullanıcı profiline tıklayıp `Hesabım` ekranının açıldığını kontrol edin.
3. Yanlış mevcut parola, 8 karakterden kısa yeni parola, eşleşmeyen tekrar ve mevcut parolayla aynı yeni parola deneyin.
4. Geçerli ve farklı bir parola girip onaylayın; giriş ekranına yönlendirildiğinizi doğrulayın.
5. Eski parolayla girişin reddedildiğini, yeni parolayla girişin başarılı olduğunu kontrol edin.
6. Değişiklik öncesinde başka bir tarayıcıda açık olan aynı kullanıcı oturumuyla API işlemi yapın; oturumun reddedildiğini doğrulayın.
7. Yeni oluşturulmuş bir personel hesabıyla giriş yapın; OtelPanel kabuğu üzerinde parola değiştirme penceresinin açık olduğunu, tesis ekranlarının yüklenmediğini ve parola değişiminden sonra normal erişimin geldiğini doğrulayın.

Beklenen sonuç: Kullanıcılar e-posta zorunluluğu olmadan benzersiz kullanıcı adlarıyla giriş yapar ve kendi parolalarını güvenli biçimde değiştirebilir; geçici parolalar ilk girişte zorunlu olarak değiştirilir ve parola değişikliği hesabın tüm eski oturumlarını hemen kapatır.

### CS-YET-004A — Bulunamayan panel adresleri

Mevcut davranış:

- Geçerli bir panel adresi oturum yokken giriş ekranını açar; başarılı giriş sonrasında bağlantı korunur.
- Bilinmeyen adresler oturum durumundan bağımsız olarak 404 ekranını açar. Oturum açmış kullanıcı Takvim'e, diğer ziyaretçi giriş ekranına dönebilir.
- Geçici parola değiştirme zorunluluğu olan oturumlarda sayfa erişim kısıtı 404 ekranından önce uygulanır.

Manuel test:

1. Oturum açmadan `/calendar` adresini açın; giriş ekranını gördüğünüzü doğrulayın.
2. Oturum açmadan bilinmeyen bir adresi açın; 404 ekranından girişe dönün.
3. Oturum açıp bilinmeyen bir adresi açın; 404 ekranından Takvim'e dönün.

Beklenen sonuç: Geçerli derin bağlantılar giriş akışını korur; bilinmeyen adresler kullanıcıyı sessizce başka bir ekrana yönlendirmez.

### CS-YET-005 — Personel parolasını değiştirme

Mevcut davranış:

- Yalnızca işletme sahibi, seçili tesisteki yönetici, resepsiyon veya kat hizmetleri kullanıcısına yeni parola belirleyebilir.
- İşletme sahibinin parolası ekip ekranından değiştirilemez; işletme sahibi kendi parolasını `Hesabım` ekranından yönetir.
- Yeni parola en az 8 karakter olmalı ve tekrar alanıyla eşleşmelidir. Mevcut parola hiçbir kullanıcıya gösterilmez veya geri getirilemez.
- Parola kullanıcı hesabına ait olduğu için değişiklikten sonra kullanıcının bütün tesislerdeki açık erişim ve yenileme oturumları geçersizleştirilir.
- Parola değişikliği, işlemi yapan işletme sahibi ve hedef kullanıcı bilgisiyle güvenlik denetim kaydına yazılır.
- İşletme sahibinin belirlediği parola geçicidir; hedef kullanıcı bu parolayla ilk girişinde kendi parolasını değiştirmek zorundadır.

Manuel test:

1. İşletme sahibi olarak `Ekip` ekranını açın ve işletme sahibi dışındaki bir kullanıcıda `Parola` işlemini seçin.
2. Kısa veya birbiriyle eşleşmeyen parolalarla kaydetmeyi deneyin.
3. Geçerli bir parola belirleyin ve drawer'ın kapanmasını doğrulayın.
4. Hedef kullanıcının başka bir tarayıcıdaki açık oturumunda API işlemi yapın; oturumun reddedildiğini kontrol edin.
5. Hedef kullanıcının eski parolayla giriş yapamadığını, yeni parolayla giriş yapabildiğini doğrulayın.
6. İşletme sahibi satırında `Parola` işlemi bulunmadığını kontrol edin.
7. Yönetici, resepsiyon veya kat hizmetleri rolüyle parola değiştirme API isteği göndermeyi deneyin.

Beklenen sonuç: Yalnız işletme sahibi tesis personeline güvenli biçimde yeni parola belirleyebilir; işlem eski parolayı açığa çıkarmaz, bütün eski oturumları kapatır ve diğer roller tarafından çalıştırılamaz.

## İşlem geçmişi

### CS-DEN-001 — Son tesis işlemlerini görüntüleme

Mevcut davranış:

- `İşlem geçmişi` ekranı yalnızca işletme sahibine sunulur ve yalnız oturumda seçili tesise ait kayıtları gösterir.
- Ekranda en yeni kayıt önce olacak şekilde son 50 denetim kaydı listelenir.
- Her satırda kullanıcıya uygun işlem açıklaması, etkilenen kayıt türü, işlemi yapan kullanıcı ve tesis saat dilimindeki işlem tarihi gösterilir.
- Rezervasyon, konaklama, folyo, misafir, oda, tesis ayarı, ekip erişimi ve parola işlemleri mevcut denetim kayıtları üzerinden gösterilir.
- Teknik aksiyon ve kayıt türü kodları son kullanıcıya gösterilmez. Sistem tarafından henüz tanımlanmamış bir aksiyon oluşursa genel bir işlem adı kullanılır.
- İlk sürümde filtreleme, sayfalama, dışa aktarma ve teknik metadata gösterimi bulunmaz.

Manuel test:

1. İşletme sahibi olarak bir rezervasyon, folyo veya oda işlemi gerçekleştirin.
2. `İşlem geçmişi` ekranını açıp en son işlemin listenin üstünde yer aldığını kontrol edin.
3. İşlem açıklamasının Türkçe, kayıt türünün anlaşılır, kullanıcı ve tarih bilgilerinin doğru olduğunu doğrulayın.
4. Seçili tesisten farklı bir tesise ait kaydın listede bulunmadığını kontrol edin.
5. Yönetici, resepsiyon veya kat hizmetleri rolüyle menü bağlantısını ve `/settings/activity` adresini açmayı deneyin.
6. API üzerinden 50'den fazla kayıt bulunduğunda yalnız en yeni 50 kaydın döndüğünü kontrol edin.

Beklenen sonuç: İşletme sahibi seçili tesisteki son denetim hareketlerini sade ve anlaşılır biçimde görür; diğer roller ve diğer tesislerin kayıtları bu ekrana erişemez.

## Kasa ve günlük tahsilat

### CS-KASA-001 — Günlük kasa özeti

Mevcut davranış:

- Kasa sayfasını işletme sahibi, yönetici ve resepsiyon rolleri görüntüleyebilir; kat hizmetleri rolüne sayfa ve menü bağlantısı sunulmaz.
- İşletme sahibi ve yönetici için kasa toplamlarının altında güncel açık alacak özeti gösterilir. Bu tutar seçili işletme gününün kasasına dahil değildir; `Görüntüle` bağlantısı Raporlar ekranındaki açık bakiyelere gider.
- Sayfa varsayılan olarak tesisin saat dilimi ve iş günü kapanış saati kullanılarak hesaplanan güncel işletme gününü gösterir.
- İşletme günü, seçili tarihteki kapanış saatinden ertesi tarihteki aynı saate kadar olan zaman aralığıdır.
- Toplam tahsilat yalnızca folyo `payment` hareketlerinden; toplam iade yalnızca folyo `refund` hareketlerinden hesaplanır.
- Tahsilat ve ödeme iadesinin ait olduğu işletme tarihi ile işlem anında kullanılan tesis kapanış saati finansal hareket üzerinde sabitlenir.
- Geçmiş kasa raporları hareketlerin sabitlenen işletme tarihini kullanır; tesis kapanış saatinde daha sonra yapılacak bir değişiklik mevcut para hareketlerini başka bir işletme gününe taşımaz.
- Seçilen geçmiş günün saat aralığı o tarihte geçerli olan tesis ayar geçmişinden gösterilir; gün içinde kasa hareketi bulunmaması güncel kapanış saatinin geçmiş güne yazılmasına neden olmaz.
- Manuel ekstra ücret iptalinde misafire para çıkışı olmadığı için oluşan `reversal` hareketi ödeme iadesi toplamına eklenmez.
- Net tahsilat, toplam tahsilattan toplam iadenin düşülmesiyle hesaplanır.
- Oda ücreti, ekstra ücret, indirim ve ekstra ücret iptali kasa hareketi sayılmaz.
- Tahsilat ve iadeler `Nakit`, `Kredi / banka kartı`, `Banka havalesi` ve `Diğer` yöntemlerine göre ayrı ayrı gösterilir.
- Yöntem bilgisi bulunmayan eski tahsilat veya iade kayıtları toplamdan kaybolmaması için `Diğer` yöntemi altında değerlendirilir.
- Günlük kasa hareket listesi, özet toplamlarını oluşturan tahsilat ve ödeme iadelerini en yeni işlem önce olacak şekilde gösterir.
- Her kasa hareketinde misafir adı, rezervasyon kodu, hareket açıklaması, tahsilat veya ödeme iadesi türü, ödeme yöntemi, tesis saat dilimindeki işlem saati, işlemi yapan kullanıcı ve tutar gösterilir.
- Günlük kasa hareketleri ve özet kartları aynı para hareketlerinden hesaplanır; listede bulunmayan oda ücreti, ekstra ücret, indirim veya ekstra ücret iptali toplamları etkileyemez.
- Günlük kasa hareketleri seçilen işletme günü için yazdırılabilir. Yazdırma görünümü işletme günü aralığını, günlük toplamları, ödeme yöntemi netlerini ve listedeki tüm tahsilat/iade hareketlerini gösterir.
- Önceki/sonraki gün kontrolleri, tarih seçici ve `Bugün` butonu ile güncel veya geçmiş bir işletme günü görüntülenebilir.
- Güncel işletme gününden sonraki tarihler seçilemez; geçersiz veya gelecek tarih içeren bağlantılar güncel işletme gününe yönlendirilir.
- Seçilen işletme günü URL'deki `date` parametresinde saklanır; sayfa yenilendiğinde veya bağlantı paylaşıldığında aynı gün korunur.
- Özet kartları, ödeme yöntemi dağılımı ve hareket listesi seçilen işletme gününe göre birlikte yenilenir.
- Tesisin kapanış saatine göre hesaplanan güncel işletme günü `Devam ediyor`, geçmiş işletme günleri otomatik olarak `Tamamlandı` etiketiyle gösterilir.
- `Tamamlandı` etiketi manuel kasa mutabakatı veya fiziksel para sayımı yapıldığı anlamına gelmez; yalnızca ilgili işletme günü zaman aralığının sona erdiğini belirtir.
- Bu aşamada kasa vardiyası kapatma işlemi bulunmaz.

Manuel test:

1. Açık bir folyoya her ödeme yöntemiyle ayrı tahsilatlar ekleyin.
2. Kasa sayfasını açıp toplam tahsilatı, net tahsilatı ve yöntem dağılımını kontrol edin.
3. Yetkili kullanıcıyla tahsilatlardan birine iade ekleyip toplam iade, net tahsilat ve ilgili yöntem değerini yeniden kontrol edin.
4. Folyoya oda ücreti ve manuel ekstra ekleyip Kasa sayfasını yenileyin.
5. İşletme günü kapanış saatinden önce ve sonra oluşturulan test tahsilatlarının doğru işletme gününe dahil edildiğini kontrol edin.
6. Kat hizmetleri rolüyle Kasa menüsünü ve `/cashier` adresini açmayı deneyin.
7. Hareket listesindeki tahsilat ve ödeme iadelerinin tutarlarını ayrı ayrı toplayıp özet kartlarıyla karşılaştırın.
8. Hareketlerde doğru misafir, rezervasyon kodu, yöntem, saat ve işlemi yapan kullanıcının gösterildiğini kontrol edin.
9. Oda ücreti, ekstra ücret ve ekstra ücret iptali kayıtlarının günlük kasa hareket listesinde bulunmadığını kontrol edin.
10. Geçmiş bir işletme günü seçip `Günlük kasa hareketleri` başlığındaki `Yazdır` bağlantısını açın; tarih aralığının, toplamların, yöntem netlerinin ve hareket satırlarının seçilen günle eşleştiğini kontrol edin.
11. Önceki işletme gününe geçip özetlerin, yöntem dağılımının ve hareket listesinin birlikte değiştiğini kontrol edin.
12. Tarih seçiciden geçmiş bir gün seçin; sayfayı yenileyip aynı tarihin URL'de ve ekranda korunduğunu kontrol edin.
13. Sonraki gün düğmesiyle güncel işletme gününü aşmayı ve URL'ye gelecek veya geçersiz bir tarih yazmayı deneyin.
14. `Bugün` düğmesiyle güncel işletme gününe dönün.
15. Güncel işletme gününde `Devam ediyor`, geçmiş bir işletme gününde `Tamamlandı` etiketinin gösterildiğini kontrol edin.
16. İşletme sahibi veya yönetici olarak Kasa ekranındaki açık alacak özetini kontrol edin; `Görüntüle` bağlantısının Raporlar ekranında açık bakiyeler bölümüne gittiğini doğrulayın.
17. Açık alacak tutarının net tahsilat ve toplam tahsilat kartlarına eklenmediğini kontrol edin.

Beklenen sonuç: Yalnızca gerçek tahsilat ve ödeme iadesi hareketleri doğru işletme günü ile ödeme yöntemi altında listelenip toplanır; hareket listesi özetlerle birebir uyuşur, ücret hareketleri kasa toplamlarını değiştirmez, işletme gününün devam veya tamamlanma durumu otomatik anlaşılır ve kat hizmetleri rolü finansal özete erişemez.

## Yönetim raporları

### CS-RAP-001 — Yedi günlük beklenen doluluk

Mevcut davranış:

- `Raporlar` ekranını yalnızca işletme sahibi ve yönetici rolleri görüntüleyebilir; resepsiyon ve kat hizmetleri rollerine menü bağlantısı ve doğrudan sayfa erişimi verilmez.
- İlk rapor, tesisin güncel işletme tarihinden başlayan yedi günlük beklenen oda doluluğunu gösterir.
- Beklenen doluluk, ilgili geceyi kapsayan onaylı ve devam eden rezervasyon odalarını içerir; iptal, gelmedi ve çıkış yapmış oda kayıtlarını içermez.
- Pasif odalar ile ilgili tarihte aktif satış dışı kaydı bulunan odalar o günün satılabilir kapasitesine dahil edilmez.
- Her gün için beklenen doluluk yüzdesi, rezerve oda sayısı, satılabilir oda sayısı, müsait oda sayısı ve varsa satış dışı oda sayısı gösterilir.
- Aynı oda birden fazla sorgu satırına yol açsa bile günlük kapasite ve rezervasyon hesabında bir kez sayılır.
- Beklenen doluluk ile takvimdeki gerçekleşen günlük doluluk farklı amaçlara sahiptir: beklenen doluluk onaylı rezervasyonları da, gerçekleşen doluluk yalnız check-in yapılmış odaları içerir.
- Bu aşamada geçmiş doluluk raporu gösterilmez. Odaların geçmiş aktif/pasif kapasite tarihçesi tutulmadan güncel kapasiteyi geçmiş tarihlere uygulayıp yanıltıcı oran üretilmez.

Manuel test:

1. İşletme sahibi veya yönetici olarak `Raporlar` ekranını açın ve bugünden başlayan yedi tarih bulunduğunu kontrol edin.
2. Gelecek yedi gün içindeki iki gecelik onaylı bir rezervasyon oluşturun; yalnız kapsadığı gecelerde rezerve oda sayısının arttığını doğrulayın.
3. Rezervasyonu iptal edin veya gelmedi durumuna alın; ilgili günlerde rezerve oda sayısının azaldığını kontrol edin.
4. Rezervasyonla çakışmayan bir odayı belirli günlerde satış dışına alın; yalnız bu günlerde satılabilir ve satış dışı oda sayılarının değiştiğini kontrol edin.
5. Bir odayı pasife alın; bütün günlerde satılabilir kapasiteden çıktığını kontrol edin.
6. Aynı gün için Takvim ekranındaki gerçekleşen dolulukla Raporlar ekranındaki beklenen doluluğu karşılaştırın; henüz check-in yapılmamış onaylı rezervasyon varsa beklenen oranın daha yüksek olabildiğini doğrulayın.
7. Resepsiyon ve kat hizmetleri rolleriyle `/reports` adresine erişmeyi deneyin.

Beklenen sonuç: Yetkili kullanıcı yaklaşan yedi gecenin beklenen doluluğunu rezervasyon ve oda satış durumu kurallarıyla uyumlu görür; operasyonel gerçekleşen dolulukla projeksiyon birbirine karıştırılmaz ve yetkisiz roller rapora erişemez.

### CS-RAP-002 — Açık bakiyeler

Mevcut davranış:

- `Raporlar` ekranındaki açık bakiyeler bölümünü yalnız işletme sahibi ve yönetici rolleri görüntüleyebilir.
- Rapor yalnız açık durumda olan ve bakiyesi sıfır olmayan folyoları gösterir. Bakiyesi sıfırlanarak kapanmış folyolar listelenmez.
- Pozitif folyo bakiyesi işletmenin misafirden tahsil edeceği tutar olarak `Tahsil edilecek` grubunda gösterilir.
- Negatif folyo bakiyesi misafire iade edilmesi veya sonraki işleme aktarılması gereken fazla ödeme olarak `İade edilecek / fazla ödeme` grubunda gösterilir.
- Rezervasyonun durumu tek başına açık bakiyeyi listeden çıkarmaz. Onaylı, konaklayan, çıkış yapmış, iptal veya gelmedi durumundaki rezervasyonun folyosunda bakiye varsa finansal takip devam eder.
- Toplam kartları açık folyoların alacak ve fazla ödeme tutarlarını birbirinden ayrı gösterir; birbirini mahsup ederek tek bir net tutara dönüştürmez.
- Kullanıcı alacak ve fazla ödeme gruplarını filtreleyebilir; misafir adı, oda adı veya rezervasyon koduyla arama yapabilir ve satırdan rezervasyon detayını açabilir.
- Folyo hareketi, rezervasyon durumu, oda/tarih düzenlemesi veya konaklama süresi değiştiğinde rapor sorgusu geçersiz kılınır ve güncel veri yeniden alınır.

Manuel test:

1. İşletme sahibi veya yönetici olarak `Raporlar` ekranını açın; `Açık bakiyeler` bölümünü ve iki ayrı toplam kartını kontrol edin.
2. Bir rezervasyon folyosuna tahsil edilmemiş oda veya ekstra ücreti bırakın; kaydın `Tahsil edilecek` filtresinde doğru tutarla yer aldığını doğrulayın.
3. Bir folyoya borcundan fazla tahsilat kaydedin; kaydın `İade edilecek` filtresinde fazla ödeme tutarıyla yer aldığını kontrol edin.
4. Pozitif bakiyeli rezervasyona bakiye kadar tahsilat alın; folyo kapandığında kaydın rapordan çıktığını doğrulayın.
5. Negatif bakiyeyi uygun iade işlemiyle sıfırlayın; folyo kapandığında kaydın rapordan çıktığını doğrulayın.
6. Çıkış yapılmış fakat bakiyesi kapanmamış bir rezervasyonun raporda kalmaya devam ettiğini kontrol edin.
7. İptal veya gelmedi durumundaki bir rezervasyonda sıfır olmayan folyo bakiyesi oluşturulabiliyorsa finansal kaydın raporda görünmeye devam ettiğini doğrulayın.
8. Misafir adı, oda adı ve rezervasyon koduyla ayrı ayrı arama yapın; sonuç satırından rezervasyon detayını açın.
9. Resepsiyon ve kat hizmetleri rolleriyle `/reports` adresine erişmeyi deneyin.

Beklenen sonuç: Yetkili kullanıcı tahsilat bekleyen alacakları ve misafire ait fazla ödemeleri ayrı toplamlarla izler; sıfırlanan folyolar rapordan çıkar, rezervasyon operasyonel olarak bitse bile kapanmamış finansal bakiye kaybolmaz ve yetkisiz roller rapora erişemez.

### CS-RAP-003 — Rezervasyon kaynağı performansı

Mevcut davranış:

- `Raporlar` ekranındaki rezervasyon kaynağı performansını yalnız işletme sahibi ve yönetici rolleri görüntüleyebilir.
- Rapor varsayılan olarak güncel işletme tarihinin bulunduğu takvim ayını gösterir; kullanıcı planlanan giriş başlangıç ve bitiş tarihlerini değiştirebilir.
- Rezervasyon, kendisine atanmış odalar içindeki en geç giriş tarihi seçilen aralıktaysa rapora dahil edilir. Bu tarih, sistemdeki rezervasyon seviyesi planlanan giriş kuralıyla aynıdır.
- Her kaynak için rezervasyon sayısı, rezervasyondaki bütün odaların planlanan toplam oda gecesi, iptal sayısı ve oranı, gelmedi sayısı ve oranı gösterilir.
- `Toplam kayıp oranı`, iptal ve gelmedi durumundaki rezervasyonların seçilen kaynak veya genel rezervasyon sayısına oranıdır. Oranlar bir ondalık basamağa yuvarlanır.
- İptal ve gelmedi kayıtları kaynak talebini olduğundan düşük göstermemek için rezervasyon ve planlanan oda gecesi hacmine dahil edilir.
- Veritabanında geçmişten kalan ve tanımlı kaynaklardan biriyle eşleşmeyen değerler `Diğer` altında toplanır.
- Bu raporda gelir gösterilmez; gelir raporlaması ayrı bir geliştirme olarak ertelenmiştir.

Manuel test:

1. İşletme sahibi veya yönetici olarak `Raporlar` ekranını açın; kaynak raporunun güncel işletme ayının ilk ve son günleriyle açıldığını kontrol edin.
2. Aynı giriş aralığında doğrudan, telefon ve çevrim içi kanal gibi farklı kaynaklardan rezervasyonlar oluşturun; her kaynağın rezervasyon sayısını doğrulayın.
3. Birden fazla odalı ve farklı uzunlukta konaklamaları olan bir rezervasyon oluşturun; tüm odaların planlanan gecelerinin kaynak toplamına eklendiğini kontrol edin.
4. Aynı kaynaktaki rezervasyonlardan birini iptal, birini gelmedi durumuna alın; ilgili sayıların, ayrı oranların ve toplam kayıp oranının güncellendiğini doğrulayın.
5. Tarih aralığını değiştirin; yalnız rezervasyon seviyesi planlanan giriş tarihi yeni aralıkta olan kayıtların kaldığını kontrol edin.
6. Rezervasyonların tamamının kayıp durumunda olduğu ve hiç rezervasyon bulunmadığı ayrı aralıkları deneyin; oranların sırasıyla `%100` ve `%0` olarak hatasız gösterildiğini doğrulayın.
7. Resepsiyon ve kat hizmetleri rolleriyle kaynak raporu API adresine erişmeyi deneyin.

Beklenen sonuç: Yetkili kullanıcı seçilen planlanan giriş aralığında her rezervasyon kaynağının hacmini, planlanan oda gecesini ve iptal/gelmedi kaybını gelir verisiyle karıştırmadan karşılaştırır; yetkisiz roller rapora erişemez.

### CS-TGA-001 — Fiilî konaklama segmentleri

Mevcut davranış:

- TGA raporlamasının fiilî oda konaklama kaynağı, planlanan `booking_rooms` tarihleri değil, check-in/check-out ve oda değişikliği işlemleriyle oluşturulan `actual_stay_segments` kayıtlarıdır.
- Check-in, her aktif oda için gerçek işletme gününde açık bir segment başlatır; planlanan giriş tarihi daha erken olsa bile geçmiş plan günleri fiilî konaklama sayılmaz.
- Check-out, açık segmentleri gerçek işletme gününde kapatır. Bu nedenle planlanan çıkıştan erken çıkış sonrasındaki günler üretilmez.
- Konaklama sırasında oda değişiminde eski segment değişim işletme gününde kapanır, yeni oda segmenti aynı gün başlar. Segment aralığı yarı-açık olduğundan değişim gecesi iki kez sayılmaz.
- Check-in’de her oda segmentindeki booking guest için nationality snapshot içeren fiilî misafir segmenti açılır; oda değişimi ve check-out bu segmentleri de aynı yarı-açık tarih kuralıyla kapatır.

Manuel test:

1. Planlanan giriş tarihi geçmişte ve çıkış tarihi gelecekte olan onaylı bir rezervasyonu işletme gününde check-in yapın; `actual_stay_segments` kaydının başlangıcının planlanan giriş değil gerçek işletme günü olduğunu kontrol edin.
2. Aynı rezervasyona erken check-out uygulayın; açık segmentin gerçek check-out işletme gününde kapandığını ve planlanan çıkıştan sonraki günlerin fiilî konaklama olarak görünmediğini doğrulayın.
3. Check-in yapılmış rezervasyonda oda değiştirin; eski segmentin değişim gününde kapandığını, yeni segmentin aynı gün başladığını ve o günün tek fiilî konaklama günü olarak sayıldığını kontrol edin.
4. Farklı ülkelerden misafirleri farklı odalara atayın; `actual_stay_guest_segments` kayıtlarında oda segmentiyle eşleşen nationality snapshot’larını ve oda değişiminde misafir geçmişinin mükerrer gün üretmediğini kontrol edin.

Beklenen sonuç: Fiilî konaklama günleri yalnız gerçekleşen işlemlerden türetilir; planlanan tarih sapmaları ve oda değişiklikleri TGA için mükerrer oda gecesi oluşturmaz.

### CS-TGA-002 — TGA v6 aylık rapor hesaplama

Mevcut davranış:

- TGA v6 payload’ı yalnız `completedStay` kayıtlarından hesaplanır; fiilî segment günleri rapor ayı sınırlarında kırpılır.
- Giriş sayısı tekil `guestArrivals` kayıtlarından, geceleme kişi-gece `guestNightSegments` kayıtlarından, oda-gece ise fiziksel oda segmentleri ve açık ülke tahsislerinden üretilir. Oda değişimi yeni giriş oluşturmaz.
- Hafta içi Pazar–Perşembe, hafta sonu Cuma–Cumartesi olarak ayrılır. Oda-gecenin ülkeye dağılımı fact içinde açıkça verilmemişse hesaplama readiness hatasıyla durur; ana misafir varsayımı yapılmaz.
- Açık ayda net EUR aylık ortalama fiyatı zorunludur. Kapalı ayda tesis `id` alanı korunur, `data` boş ve fiyat alanı yoktur.

Manuel test:

1. Sentetik tamamlanmış fact’lerle ay sınırını aşan bir segment hesaplayın; yalnız rapor ayındaki fiilî günlerin gecelemeye girdiğini doğrulayın.
2. Pazar–Perşembe ve Cuma–Cumartesi check-in/geceleme örneklerini ayrı ülke tahsisleriyle hesaplayın; v6 hafta içi/hafta sonu alanlarını karşılaştırın.
3. Bir fact’te oda-gece ülke tahsisini eksik bırakın; hesaplamanın readiness hatası verdiğini ve herhangi bir varsayılan ülkeye dönmediğini kontrol edin.
4. Açık ayda fiyat vermeden, kapalı ayda fiyat ve fact vermeden hesaplama yapın; ilk işlemin reddedildiğini, ikincinin boş veri ve fiyatsız payload ürettiğini doğrulayın.

Beklenen sonuç: Ağ çağrısı yapmadan üretilen TGA v6 aylık payload’ı yalnız tamamlanmış fiilî veriyi, doğru hafta ayrımını ve açık ülke oda-gece tahsisini içerir.

### CS-TGA-003 — Tesis TGA ayarları

Mevcut davranış:

- TGA ayarları tesis başına ayrı ve tekil bir kayıtta tutulur; il/ilçe kodları başındaki sıfırlar korunarak string saklanır.
- Rapor payload'ındaki `id`, PMS'in tesis için ürettiği kalıcı UUID'dir; TGA tarafından verilen ayrı bir kimlik değildir. Yeni tesiste OtelPanel property UUID'si formda önerilir, daha önce kaydedilmiş farklı bir UUID korunur.
- Resmî oda ve yatak sayıları envanterden türetilmez; tesis sahibinin sağladığı kapasite değerleridir.
- Ayarlar yalnızca işletme sahibi tarafından okunup güncellenebilir. TGA etkinleştirilirken il, ilçe, resmî oda ve yatak sayıları zorunludur; devre dışı durumda boş ayar kaydı mümkündür.
- `Tesis ayarları` ekranındaki `TGA rapor ayarları` bölümü etkinlik anahtarını, resmî kapasite alanlarını ve kaydetme/başarı/hata durumlarını gösterir; il ve ilçe kodu alanları baştaki sıfırları korur.

Manuel test:

1. İşletme sahibi olarak TGA ayarlarını açın; `07` ve `0123` gibi başında sıfır bulunan kodları kaydedip aynı biçimde geri okunduğunu doğrulayın.
2. TGA’yı etkinleştirip zorunlu alanlardan birini eksik bırakın; doğrulama hatası alınmasını kontrol edin.
3. Mevcut ayarı TGA’yı devre dışı ve dört alanı açıkça boş (`null`) göndererek kaydedin; alanların temizlendiğini ve boş ayarın kabul edildiğini doğrulayın.
4. Yönetici rolüyle aynı GET/PATCH işlemlerini deneyin; erişimin reddedildiğini kontrol edin.
5. İşletme sahibi olarak formu açın; etkinlik anahtarını, kodları ve kapasite alanlarını doldurup kaydedin. Başarı mesajını, eksik etkin alanlarda satır içi doğrulamayı ve kaydetme sırasında yüklenme durumunu kontrol edin.
6. Yeni tesisin TGA ayarlarında PMS tesis UUID'sinin property UUID'siyle dolu önerildiğini; kayıtlı farklı bir UUID bulunan tesiste bu değerin değişmeden gösterildiğini kontrol edin.

Beklenen sonuç: TGA tesis ayarları tenant ve tesis sınırları içinde, sahip yetkisiyle ve resmî kapasite değerlerini koruyarak yönetilir.

### CS-TGA-004 — TGA aylık rapor taslak önizlemesi

- İşletme sahibi ve yönetici, `POST /v1/reports/tga-monthly-preview` ile tesis ve `YYYY-AA` rapor ayı için aylık taslak isteyebilir; resepsiyon ve kat hizmetleri rolleri reddedilir.
- Önizleme yalnız `checked_out` rezervasyonların fiilî oda ve misafir segmentlerinden derlenir. Oda taşıması tek misafir girişini çoğaltmaz; fiziksel oda segmentleri ayrı sayılır.
- TGA ayarları eksik veya devre dışıysa, segment açıksa, ülke kodu geçersizse ya da aynı oda-gece birden fazla ülkeye bağlanıyorsa yanıt `blocked` ve yapılandırılmış blocker listesi döner; kişisel veri dönmez.
- Ay kapalı (`openDays: 0`) ise ayarları hazır olan tesis için konaklama veya fiyat verisi aranmadan boş TGA payload’ı `ready` döner.

Manuel doğrulama:

1. Yönetici veya işletme sahibi olarak ayarları hazır bir tesis için `2026-09` ve sentetik test verisiyle önizleme isteyin.
2. Oda taşımalı kapalı bir rezervasyon kullanın; `sourceSummary` oda segmentlerini ayrı, tamamlanmış konaklamayı ve misafir girişini tekil göstermelidir.
3. Açık oda segmenti, eksik ülke kodu veya aynı odada farklı ülke misafirleri oluşturun; yanıtın `blocked` olduğunu ve ilgili blocker kodunu kontrol edin.
4. `openDays: 0` gönderin; konaklama/fiyat olmadan `ready` ve boş `data` payload’ı döndüğünü doğrulayın.

5. Panelde owner veya manager olarak `Raporlar > TGA aylık taslak` sekmesini açın; ay, açık gün ve açık ay için net EUR fiyatını girip `Taslağı oluştur` düğmesine basın. Hazır sonucu kapasite, kaynak özeti ve ülke kırılımı ile inceleyin.
   Açık gün alanı başlangıçta boştur ve geçerli bir tam sayı girilene kadar düğme pasiftir; `0` yalnızca kapalı ay için bilinçli olarak seçilmelidir.
6. TGA ayarı eksik bir tesisle aynı işlemi tekrarlayın; owner için tesis ayarlarına bağlantı, manager için işletme sahibine yönlendirme gösterildiğini doğrulayın.

Beklenen sonuç: Önizleme dış kuruma istek atmadan ve veritabanına kayıt yazmadan, yalnız toplulaştırılmış TGA payload’ı veya düzeltilebilir blocker’ları sunar.

### CS-TGA-005 — TGA aylık taslak snapshot geçmişi

- İşletme sahibi ve yönetici, hazır durumdaki TGA aylık önizlemeyi `Taslağı kaydet` ile kalıcı, gönderilmemiş bir snapshot olarak saklayabilir. Kaydetme sırasında API önizlemeyi mevcut sunucu verileriyle yeniden hesaplar; istemcinin gönderdiği payload kabul edilmez.
- Aynı tesis ve ay için birden fazla sürüm tutulur. Aynı hesaplama girdisi ve sonucu tekrar kaydedilirse mevcut snapshot döndürülür; veri veya kaynak özeti değiştiğinde yeni revision oluşturulur. Snapshot listesi yeniler önce sıralanır.
- Snapshot listesinde yalnız seçili tesis ve ayın kayıtları görünür. Her kayıt ayı, revision, oluşturma zamanı, oluşturan kullanıcı ve toplulaştırılmış kaynak özetini gösterir; açılır ayrıntı kişisel veri içermeyen kapasite, fiyat ve ülke kırılımı payload’ını gösterir.
- Preview formu değiştirildikten sonra eski preview kaydedilemez; önce yeni preview oluşturulmalıdır. Hazır olmayan preview için kayıt isteği anlamlı bir 409 blocker yanıtıyla reddedilir.

Manuel test:

1. Owner veya manager olarak `Raporlar > TGA aylık taslak` ekranında ay, açık gün ve gerekiyorsa fiyat girip `Taslağı oluştur` düğmesine basın.
2. Hazır sonuçta `Taslağı kaydet` düğmesine basın; `Taslak kaydedildi, TGA’ya gönderilmedi.` bildirimini ve kaydedilmiş taslaklar alanında ilk revision’ı doğrulayın.
3. Ay, açık gün veya fiyatı değiştirin; yeni preview oluşturmadan kaydetme düğmesinin pasif olduğunu kontrol edin.
4. Yeni preview oluşturup tekrar kaydedin; aynı içerikte yeni kayıt yerine mevcut snapshot’ın dönmesini, farklı kaynak/fiyat sonucunda ise revision’ın artmasını kontrol edin.
5. Resepsiyon veya kat hizmetleri rolüyle TGA sekmesinin görünmediğini doğrulayın; farklı tesis kimliğiyle liste/ayrıntı sorgusunun reddedildiğini kontrol edin.

Beklenen sonuç: TGA’ya gönderim yapılmadan, tenant ve tesis sınırları içinde denetlenebilir aylık taslak geçmişi tutulur; audit kaydı yalnız ay, revision ve kişisel veri içermeyen hesaplama özeti taşır.

### CS-TGA-006 — TGA test ortamı gönderim denemesi

- TGA ayarlarında PMS'in tesis için seçtiği kalıcı UUID ayrı olarak saklanır; yeni tesiste yerel property UUID'si önerilir. Önceden kaydedilmiş farklı UUID ve eski snapshot'lar sessizce değiştirilmez.
- Owner ve manager kaydedilmiş bir snapshot için yalnız test ortamına gönderim başlatabilir. Test API anahtarı tesis ayarlarından tanımlanmamışsa dış çağrı yapılmaz ve açık bir yapılandırma hatası döner. Anahtar veritabanında tesis/tenant bağlamına bağlı şifreli saklanır; API veya panel üzerinden tekrar okunmaz.
- Gönderim denemesi `sending`, `accepted`, `rejected` veya `outcome_unknown` olarak immutable geçmişte tutulur; anahtar, ham yanıt veya kişisel veri panelde gösterilmez.
- Aynı snapshot için kabul edilmiş veya devam eden deneme tekrar başlatılamaz; belirsiz sonuçlar otomatik tekrar denenmez.
- Gönderim geçmişi yalnız aktif tenant ve tesise ait mevcut bir snapshot için okunabilir; bilinmeyen veya kapsam dışındaki snapshot kimliği boş liste yerine `404` döner.

Manuel test: Tesis ayarlarında test API anahtarı tanımlı değilken gönderim isteğinin dış çağrı yapmadan reddedildiğini, owner tarafından anahtar kaydedildiğinde test endpointine `X-API-Key` ile istek atılıp request ID ve hata özetinin kaydedildiğini doğrulayın. Anahtarın panel/API yanıtında görünmediğini, yalnız sürüm ve tanımlı durumu gösterildiğini doğrulayın. Bilinmeyen bir snapshot kimliğiyle gönderim geçmişini isteyip `404` döndüğünü kontrol edin. Canlı ortam seçeneği veya canlı anahtar davranışı bulunmamalıdır.

TGA'nın `request_id: null` döndüren 401/403/422 hata yanıtları `rejected` olarak, HTTP status, `api_version`, mesaj ve varsa alan hatalarıyla kaydedilmelidir; bilinmeyen ağ veya yanıt sonucu ise `outcome_unknown` kalmalıdır.

### CS-REZ-014 — Tek rezervasyon belgesi ve paylaşım yönlendirmeleri

Mevcut davranış:

- Owner, manager ve resepsiyon kullanıcıları rezervasyon detay çekmecesinin sağ üstündeki üç nokta menüsünden `Rezervasyon belgesini aç` seçeneğiyle tek rezervasyonun yazdırılabilir belgesini yeni sekmede açabilir; kat hizmetleri bu görünüme yönlendirilmez.
- Aynı menüde `WhatsApp ile paylaş` ve `E-posta ile paylaş` seçenekleri bulunur. Bunlar yalnızca cihazdaki WhatsApp/e-posta uygulamasına yönlendirme yapar; WhatsApp alıcısını kullanıcı seçer, e-postada ana misafirin adresi varsa alıcı alanı doldurulur.
- Belge işletme adını, oluşturulma zamanını, `Rezervasyon kodu`nu, rezervasyon durumunu, ana misafiri, tüm misafirlerin yalnız ad-soyad ve yetişkin/çocuk etiketini ve her oda için oda tipi, oda adı, giriş/çıkış tarihleri ile gece sayısını gösterir. İptal edilmiş kayıtlarda başlık `İptal edilmiş rezervasyon` olur; iptal nedeni, notu ve uygulayan kişi gösterilmez.
- Folyo mevcutsa yalnız toplu toplam, net tahsilat ve kalan/fazla/kapandı bakiyesi gösterilir. Hareket satırları, açıklamalar, ödeme yöntemi, referans, oluşturan ve audit bilgileri belgeye aktarılmaz. Folyo yoksa finans bölümü gösterilmez.
- Belge `Mali belge değildir` uyarısını taşır; `Yazdır` ve `Rezervasyonlara dön` aksiyonları vardır.

Manuel test:

1. Owner, manager veya resepsiyon olarak takvimde bir rezervasyon açın ve sağ üstteki üç nokta menüsünden `Rezervasyon belgesini aç` seçeneğini seçin; yeni sekmede belgenin açıldığını doğrulayın.
2. Oda tipi, oda adı, tarih, gece, durum, rezervasyon kodu ve misafir adlarını kontrol edin. Telefon, e-posta, kimlik, not, iptal nedeni/açıklaması ve audit bilgisinin görünmediğini doğrulayın.
3. Folyosu olan rezervasyonda yalnız toplu finans özetini; folyosu olmayan rezervasyonda finans bölümünün olmadığını kontrol edin. Hareket satırı, ödeme yöntemi ve referans gösterilmemelidir.
4. `Yazdır` ile tarayıcı yazdırma penceresini, `Rezervasyonlara dön` ile takvim dönüşünü doğrulayın. Kat hizmetleri rolüyle aynı URL’nin kat hizmetlerine yönlendiğini kontrol edin.

Beklenen sonuç: Tek rezervasyon belgesi operasyonel, sınırlı ve yazdırılabilir bir görünüm olarak sunulur; paylaşım seçenekleri yalnızca kullanıcıyı seçtiği uygulamaya yönlendirir, kişisel ve finansal işlem ayrıntıları gereksiz yere dışarı taşınmaz.

## Uygulama kabuğu ve görsel durum dili

### CS-ARA-001 — Gruplandırılmış navigasyon ve sade durum renkleri

Mevcut davranış:

- Masaüstü sol menü `Ön büro`, `Tesis`, `Finans ve rapor` ve `Yönetim` başlıkları altında gruplanır. Kullanıcı yalnız rolünün erişebildiği grupları ve bağlantıları görür.
- Menü grupları ayrı ayrı kapatılıp açılabilir; tüm sol menü ikon görünümüne daraltılabilir ve yeniden genişletilebilir.
- Mobil alt menü en sık kullanılan Takvim, Rezervasyonlar, Operasyon ve Kat hizmetleri bağlantılarını doğrudan gösterir. Yetkiye göre kalan bağlantılar gruplandırılmış `Menü` çekmecesinde bulunur.
- Aktif menü bağlantısı açık turkuaz zemin ve sol turkuaz vurgu çizgisiyle diğer bağlantılardan ayrılır.
- Temel durum paletinde turkuaz normal, hazır, aktif veya devam eden durumları; mor onaylı veya yaklaşan rezervasyonları; turuncu dikkat veya operasyon takibi gerektiren durumları ifade eder.
- Kırmızı durum sınıflandırması için kullanılmaz; doğrulama hataları, başarısız sistem işlemleri ve geri dönüşü zor tehlikeli aksiyonlar için ayrılır.
- `Raporlar` ekranı beklenen doluluk, rezervasyon kaynakları ve açık bakiyeleri ayrı sekmelerde gösterir. Yalnız aktif sekmenin rapor isteği yapılır.
- Kasa ekranındaki açık bakiye bağlantısı `Açık bakiyeler` sekmesini doğrudan açar; bilinmeyen veya boş rapor bağlantısı beklenen doluluğa döner.
- Rapor kartlarında renkli sınırlar yerine boşluk, yumuşak zemin ve gölge hiyerarşisi tercih edilir.
- Rezervasyonlar ekranındaki yedi günlük geliş ve çıkış özeti iki kompakt grup halinde gösterilir; özet değerleri mevcut liste filtrelerini çalıştırmaya devam eder.
- Yedi günlük özetin kapsadığı başlangıç ve bitiş tarihleri görünür. Geliş sayaçları rezervasyon, çıkış sayaçları oda ve rezervasyon adetlerini açıkça belirtir; sıfır değerleri açıklayıcı boş durum metniyle gösterilir.
- Rezervasyon durumu, arama ve `Filtreler` aksiyonu tek araç çubuğunda yer alır. Durum chip'leri alan daraldığında yatay kaydırma yerine kompakt durum seçicisine dönüşür. Konaklama tarihleri, kaynak ve sıralama kontrolleri listeyi aşağı itmeyen popover'da açılır; düğmedeki sayaç tüm aktif filtre sayısını gösterir. Akış özetinden uygulanan geliş ve çıkış tarihleri popover içinde ayrı ayrı kaldırılabilir; `Tümünü temizle` araç çubuğunda boşluk veya kayma yaratmadan popover'ın altında bulunur.
- Rezervasyon listesinin masaüstü görünümü yatay kaymaz. Misafir, konaklama, oda, durum ve ödeme her masaüstü genişliğinde korunur; kaynak ile rezervasyon kodu tek düşük öncelikli sütunda birleştirilir ve yalnız geniş ekranlarda gösterilir. Özel not misafir bilgisinin altında yer alır, konaklama alanı gece sayısını, durum rozeti ikonla birlikte metni gösterir. Ödeme alanı folyo bakiyesine göre tamamlandı, tahsil edilecek, fazla ödeme/iade veya bilgi yok durumunu tutarıyla açıklar.
- Rezervasyon satırları bütünüyle tıklanarak detay çekmecesini açar; satır içinde ayrıca check-in düğmesi veya üç nokta menüsü bulunmaz. Operasyonel check-in ve check-out işlemleri doğrulama kurallarıyla birlikte detay çekmecesinde kalır.
- `Yazdır` menüsü işletme tarihine göre bugünkü girişleri, gelecek yedi günlük girişleri ve içinde bulunulan ayın girişlerini hazır seçeneklerle açar. `Mevcut filtreler` seçeneği ekrandaki arama, durum, kaynak, konaklama, planlanan giriş/çıkış ve sıralama ölçütlerini korur. Yazdırma görünümü sayfalama sınırına takılmadan eşleşen bütün rezervasyonları getirir.
- Rezervasyonlar ve Operasyon ekranlarındaki `Yazdır` menüleri aynı açılır menü görünümünü ve başlık-açıklama satırı düzenini kullanır; doğrudan yazdırma ve çıktı açma denetimleri de aynı yazdırma stiliyle gösterilir.
- Filtreli arama sonuç vermediğinde filtreleri temizleme aksiyonu sunulur; tesiste hiç rezervasyon yoksa yeni kayıtların burada görüneceği açıklanır.
- Operasyon ekranındaki geliş ve çıkış listesi bağlantıları tek `Yazdır` menüsünde gruplanır. Operasyon kartlarında ayırıcı çizgiler yerine zemin, boşluk ve gölge katmanları kullanılır.
- CTA butonlarının etiketi işlem sırasında daha uzun bir yüklenme metniyle değiştirilmez. Buton kendi genişliğini korur, mevcut içerik alanında spinner gösterir ve erişilebilir yüklenme durumu bildirir.

Manuel test:

1. İşletme sahibi olarak masaüstünde sol menü gruplarını kapatıp açın; ardından tüm menüyü daraltıp ikonların erişilebilir başlıklarını kontrol edin.
2. Farklı sayfalara geçerek aktif bağlantının açık turkuaz zemin ve sol çizgiyle güncellendiğini doğrulayın.
3. Yönetici, resepsiyon ve kat hizmetleri rolleriyle giriş yapıp yalnız yetkili menü bağlantılarının kaldığını kontrol edin.
4. Takvim, Rezervasyonlar, Operasyon, Kat hizmetleri, Odalar ve Kasa ekranlarındaki durum renklerini karşılaştırın; normal durumların turkuaz, onaylı/yaklaşan kayıtların mor, dikkat kayıtlarının turuncu olduğunu doğrulayın.
5. `Raporlar` ekranındaki üç sekme arasında geçiş yapın; yalnız seçili raporun içeriğinin gösterildiğini ve yenile düğmesinin seçili raporu yenilediğini kontrol edin.
6. Kasa ekranındaki açık bakiye bağlantısını seçin; Raporlar ekranının doğrudan `Açık bakiyeler` sekmesiyle açıldığını doğrulayın.
7. Mobil genişlikte alt menüde en fazla dört ana sayfa ile `Menü` düğmesinin bulunduğunu; diğer yetkili sayfaların açılan gruplu menüden erişilebildiğini doğrulayın.
8. Rezervasyonlar ekranında durum, arama ve `Filtreler` kontrollerinin tek araç çubuğunda kaldığını doğrulayın. Geliş ve çıkış özetlerinden filtre uygulayıp popover içindeki etiketlerin ve `Tümünü temizle` aksiyonunun sonuçlarla birlikte güncellendiğini kontrol edin.
9. Özet tarih aralığını, gelişlerde rezervasyon sayısını ve çıkışlarda oda ile rezervasyon sayısını kontrol edin; sıfır olan bir günde açıklayıcı boş durum metninin gösterildiğini doğrulayın.
10. Masaüstü rezervasyon listesinin gece sayısını, ikonlu durum rozetini, folyo bakiyesine uygun ödeme metnini ve önemli not uyarısını kontrol edin. Pencereyi daraltın; listenin yatay kaymadığını, temel beş alanın kaldığını ve kaynak/kod sütununun düşük öncelikli olarak gizlendiğini doğrulayın.
11. Herhangi bir rezervasyon satırına tıklayarak detay çekmecesini açın; satır içinde ayrıca check-in düğmesi, üç nokta menüsü veya seçim kutusu bulunmadığını doğrulayın.
12. `Yazdır` menüsünden bugün, gelecek yedi gün ve bu ay seçeneklerini açıp planlanan giriş aralıklarını karşılaştırın. Ardından arama ve filtre uygulayarak `Mevcut filtreler` çıktısında bütün eşleşen kayıtların sayfalama olmadan yer aldığını doğrulayın.
13. Sonuç üretmeyen bir filtre uygulayıp `Filtreleri temizle` aksiyonunu kullanın; filtresiz ve kayıtsız tesiste farklı boş durum açıklamasının gösterildiğini doğrulayın.
14. Operasyon ekranındaki `Yazdır` menüsünün Rezervasyonlar menüsüyle aynı öğe düzenini kullandığını kontrol edip geliş ve çıkış listelerini ayrı ayrı açın; kartlardaki işlem düğmelerinin ve hazırlık uyarılarının çalışmaya devam ettiğini doğrulayın.
15. Kaydetme, yenileme, giriş, check-in/out ve onay CTA’larını çalıştırın; yüklenme sırasında buton genişliğinin, yanındaki öğelerin ve sayfa yerleşiminin değişmediğini doğrulayın.

Beklenen sonuç: Kullanıcı rolüne uygun navigasyonu daha az görsel yükle tarar, aktif konumunu kolayca anlar ve aynı renk ailesini uygulamanın farklı ekranlarında aynı operasyonel anlamla yorumlar.

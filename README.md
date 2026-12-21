# Dobarlan — Zayıflama, Karatay Beslenme & Günlük Alışkanlık PWA

Sunucusuz (100% istemci tarafı), koyu & neon yeşil (`#B4F82D`) fitness temalı, mobil öncelikli ve PC geniş ekran uyumlu Progressive Web App (PWA).

## Özellikler
1. **Bugün**: Sabah tartı girişi, sıradaki kısa hedef motivasyon fotoğrafı, tek dokunuşla su sayacı (2.5 L), **Halsiz / Yorgun / Bitkinim** hızlı destek paneli (nefes egzersizi + Karatay önerileri), özelleştirilebilir Karatay günlük kural kutucukları ve günün notu.
2. **Beslenme**: Prof. Dr. Canan Karatay temel ilkeleri & serbest/yasak listesi, acıkınca/halsizken pratik öneriler, fotoğraflı kişisel **Favori Öğünlerim** galerisi ve isteğe bağlı **Gemini AI Karatay Uzmanı** (tabak fotoğrafı & metin analizi).
3. **Antrenman**: 43 yaş / ~100 kg dostu, evde ekipmansız, zıplamasız **Sabah Başlangıç Programı (Seviye 1)**; çalışma/dinlenme süresi ve tur özelleştirme; her harekete kendi video/GIF/görselini ekleme; tam ekran sesli-titreşimli geri sayım oynatıcısı.
4. **Gelişim**: Tarihli kilo ve mezura (bel, kalça, göğüs, kol) kayıtları, özet istatistik kartları, koyu zemin üzerinde neon yeşil **Chart.js** çizgi ve sütun grafikleri.
5. **Dönüşüm**: Sabit 9 kilo aşaması (`Başlangıç, -3, -5, -8, -10, -13, -15, -17, -20 kg`), fotoğraf yükleme (IndexedDB) ve dokunmatik **Before / After** kaydırıcı karşılaştırıcı.
6. **Ayarlar & Yedekleme**: Düzenlenebilir profil, Notification API hatırlatıcıları, yerel Gemini API Key ayarı, fotoğraflı/hafif **JSON dışa & içe aktarma** ve çevrimdışı PWA desteği.

## Bilgisayarda (PC) Hemen Test Etme
Build adımı gerektirmez. Diğer projelerle (8080, 3000, 5173 vb.) çakışmaması için bu proje **5143** portuna ayarlanmıştır.

- **En kolay yol:** Klasördeki `baslat.bat` dosyasına çift tıklayın (sunucuyu `5143` portunda açar ve tarayıcıyı başlatır).
- **Terminalden:**
```bash
python -m http.server 5143
```
Ardından tarayıcıdan `http://localhost:5143` adresini açın.

## GitHub Pages ile Yayınlama & Android'e (Xiaomi Redmi Note 14) Kurulum
1. Bu klasördeki tüm dosyaları yeni bir GitHub deposuna (`main` dalı) yükleyin.
2. GitHub deposunda **Settings → Pages → Source: Deploy from a branch (`main` / `/root`)** seçin ve kaydedin.
3. Oluşan `https://<kullanici-adin>.github.io/<depo-adin>/` bağlantısını telefonunuzda **Chrome** ile açın.
4. Sağ üst menüden **"Ana ekrana ekle / Uygulamayı yükle"** seçeneğine dokunun (veya uygulama içi **"Uygulamayı Kur"** butonunu kullanın).
5. Uygulama telefonunuzda tam ekran, kendi ikonuyla ve çevrimdışı çalışır hale gelecektir.

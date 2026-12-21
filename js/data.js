// Varsayılan içerikler: Karatay İlkeleri, Acil Enerji Destekleri, Atıştırmalıklar, Antrenman Programı ve Dönüşüm Aşamaları

export const DEFAULT_PROFILE = {
  name: 'Dostum',
  age: 43,
  heightCm: 175,
  startWeight: 100,
  targetWeight: 80,
  waterGoalCups: 10, // 10 bardak = 2.5 L
  cupMl: 250,
  avatarMediaId: null
};

export const DEFAULT_RULES = [
  { id: 'rule_weigh', text: 'Sabah namazı sonrası tartıldım', autoKey: 'weigh' },
  { id: 'rule_breakfast', text: 'Kahvaltıda şeker/ekmek/hamur işi yok (yumurta, peynir, zeytin, ceviz vb.)' },
  { id: 'rule_fasting', text: 'Öğünler arası en az 4-5 saat bekledim' },
  { id: 'rule_evening', text: "Akşam 19:00'dan sonra yemek yemedim" },
  { id: 'rule_water', text: 'Günlük 2.5 L su içtim', autoKey: 'water' },
  { id: 'rule_workout', text: 'Sabah 10-15 dk hafif antrenmanımı yaptım', autoKey: 'workout' }
];

export const DEFAULT_REMINDERS = {
  morningWeigh: { enabled: true, time: '06:00', label: 'Sabah tartılma & hedef görseline bakma' },
  morningWorkout: { enabled: true, time: '06:30', label: 'Sabah 10 dk hafif antrenman vakti' },
  waterInterval: { enabled: true, intervalHours: 2, startHour: 8, endHour: 20, label: 'Su içme hatırlatması' },
  eveningCutoff: { enabled: true, time: '19:00', label: "Akşam 19:00 sonrası yemek/şeker yok" }
};

export const MILESTONE_OFFSETS = [
  { id: 'ms_0', offsetKg: 0, title: 'Başlangıç', subtitle: 'Yolculuğun ilk adımı' },
  { id: 'ms_3', offsetKg: 3, title: '-3 kg', subtitle: 'İlk büyük ivme' },
  { id: 'ms_5', offsetKg: 5, title: '-5 kg', subtitle: 'Ödem gitti, kıyafetler rahat' },
  { id: 'ms_8', offsetKg: 8, title: '-8 kg', subtitle: 'Gözle görülür incelme' },
  { id: 'ms_10', offsetKg: 10, title: '-10 kg', subtitle: 'Çift haneli zafer!' },
  { id: 'ms_13', offsetKg: 13, title: '-13 kg', subtitle: 'Yeni enerji seviyesi' },
  { id: 'ms_15', offsetKg: 15, title: '-15 kg', subtitle: 'Büyük dönüşüm eşiği' },
  { id: 'ms_17', offsetKg: 17, title: '-17 kg', subtitle: 'Hedefe son düzlük' },
  { id: 'ms_20', offsetKg: 20, title: '-20 kg', subtitle: 'Büyük hedef tamamlandı!' }
];

export const ENERGY_SOS_TIPS = [
  {
    emoji: '💧',
    title: '1 Bardak Soğuk Su + Kaya Tuzu',
    detail: 'Düşük karbonhidrat döneminde halsizliğin en sık sebebi su ve mineral (sodyum/elektrolit) kaybıdır. 1 büyük bardak soğuk suya 2-3 kristal doğal kaya tuzu atıp yudumla.'
  },
  {
    emoji: '🫧',
    title: 'Doğal Maden Suyu + Taze Limon',
    detail: '1 şişe doğal mineralli maden suyuna yarım limon sık. Şekersiz şekilde mineral depolarını hızlıca tazeler ve baş dönmesini alır.'
  },
  {
    emoji: '☕',
    title: 'Şekersiz Türk Kahvesi veya Sade Filtre Kahve',
    detail: 'Şekersiz ve kremasız 1 fincan Türk kahvesi odağı toplar, hafif metabolik canlılık verir. Yanında mutlaka 1 bardak su iç.'
  },
  {
    emoji: '🥜',
    title: '1 Küçük Avuç Çiğ Badem veya Ceviz',
    detail: 'Gerçekten açlıktan kaynaklı bitkinlik varsa 6-8 çiğ badem veya 3-4 tam ceviz sağlıklı yağ ve magnezyum desteği sağlar; kan şekerini zıplatmaz.'
  },
  {
    emoji: '🌬️',
    title: '15 Dakika Dinlenme & Derin Nefes',
    detail: 'Gözlerini kapat, 4 saniye burundan nefes al, 4 saniye tut, 6 saniye yavaşça ver. Stres hormonu kortizol düştüğünde yorgunluk hissi hızla azalır.'
  },
  {
    emoji: '🙆',
    title: '5 Dakika Hafif Boyun-Omuz Esnetme',
    detail: 'Oturduğun yerde omuzlarını geriye doğru 10 kez çevir, boynunu sağa-sola nazikçe esnet. Beyne giden kan akışı canlanır.'
  }
];

export const KARATAY_PRINCIPLES = [
  {
    badge: 'Temel Kural 1',
    title: 'Günde 2 veya 3 Sağlam Ana Öğün — Ara Öğün Yok',
    text: 'Sık sık yemek yemek insülini sürekli yüksek tutar ve yağ yakımını kilitler. Öğünler arası en az 4-5 saat sadece su, şekersiz çay/kahve veya sade maden suyu içerek leptin (yağ yakım) hormonunu devreye al.'
  },
  {
    badge: 'Temel Kural 2',
    title: 'İnsülin Direncini Kır, Sağlıklı Yağlardan Korkma',
    text: 'Kilo aldıran sağlıklı doğal yağlar değil; şeker, un, nişasta ve işlenmiş karbonhidratlardır. Köy tereyağı, soğuk sıkım zeytinyağı ve doğal yumurta uzun süre tok tutar.'
  },
  {
    badge: 'Temel Kural 3',
    title: 'Güçlü Kahvaltı & 19:00 Kuralı',
    text: 'Güne yumurta, tam yağlı peynir, zeytin ve çiğ ceviz/bademle başla. Akşam yemeğini mümkünse 19:00’a kadar bitir; gece boyunca mide dinlensin ve vücut kendi yağ depolarını kullansın.'
  },
  {
    badge: 'Temel Kural 4',
    title: 'Su, Kaya Tuzu ve Hareket Üçlüsü',
    text: 'Günde en az 2.5 L su iç, rafine sofra tuzu yerine doğal kaya/kristal tuz kullan ve her gün eklemleri yormayan düzenli hareketle kaslarını koru.'
  }
];

export const KARATAY_ALLOWED = [
  'Serbest gezen yumurta (tereyağlı omlet, rafadan, haşlanmış)',
  'Tam yağlı doğal beyaz peynir, kaşar, tulum, lor',
  'Az tuzlu doğal siyah/yeşil zeytin (8-12 adet)',
  'Soğuk sıkım sızma zeytinyağı & gerçek köy tereyağı',
  'Çiğ badem, ceviz, fındık, kabak çekirdeği (kavrulmamış)',
  'Kuzu/dana eti, köy tavuğu, mevsim balıkları, kemik suyu',
  'Ev yapımı tam yağlı yoğurt, kefir, doğal turşu, elma/üzüm sirkesi',
  'Mevsim yeşillikleri, salatalık, domates, biber, brokoli, karnabahar, kabak',
  'Bol su, şekersiz çay, Türk kahvesi, doğal sade maden suyu'
];

export const KARATAY_AVOID = [
  'Her türlü rafine şeker, tatlı, çikolata, bal/reçel fazlası',
  'Beyaz ekmek, tam buğday/kepekli ekmek, simit, poğaça, börek',
  'Pirinç pilavı, makarna, patates kızartması ve nişastalı gıdalar',
  'Paketli atıştırmalıklar, bisküvi, kraker, gofret, hazır soslar',
  'Meyve suları (taze sıkılmış dahil), gazlı ve şekerli içecekler',
  'Margarin, ayçiçek, mısırözü ve kanola gibi rafine tohum yağları',
  'Light / diyet etiketli işlenmiş ürünler ve tatlandırıcılar',
  'Akşam 19:00–20:00 sonrası meyve veya atıştırmalık tüketimi'
];

export const CRAVING_TIPS = [
  {
    id: 'tip_nuts',
    category: 'acikinca',
    emoji: '🌰',
    title: 'Çiğ Ceviz veya Badem',
    desc: '4 tam ceviz veya 10 adet çiğ badem. Yavaş çiğneyerek tüketildiğinde açlık hissini hızla yatıştırır.',
    tags: ['Acıkınca', 'Sağlıklı Yağ']
  },
  {
    id: 'tip_coffee',
    category: 'halsiz',
    emoji: '☕',
    title: 'Şekersiz Türk Kahvesi / Yeşil Çay',
    desc: 'İnsülini yükseltmez; öğünler arasındaki 4-5 saatlik açlık penceresini bozmadan enerji verir.',
    tags: ['Halsizken', 'Açlık Penceresine Uygun']
  },
  {
    id: 'tip_yogurt',
    category: 'tatli',
    emoji: '🥣',
    title: 'Ev Yoğurdu + Tarçın + Keten Tohumu',
    desc: '1 kase ev yoğurduna yarım çay kaşığı Seylan tarçını ve 1 tatlı kaşığı öğütülmüş keten tohumu. Tatlı isteğini dengeler.',
    tags: ['Tatlı Krizinde', 'Probiyotik']
  },
  {
    id: 'tip_ayran',
    category: 'halsiz',
    emoji: '🥛',
    title: 'Kaya Tuzlu Bol Köpüklü Ev Ayranı',
    desc: 'Tansiyon düşüklüğü veya bitkinlik hissettiğinde doğal kaya tuzu eklenmiş 1 büyük bardak ev ayranı birebirdir.',
    tags: ['Halsizken', 'Elektrolit']
  },
  {
    id: 'tip_olive',
    category: 'acikinca',
    emoji: '🫒',
    title: '8-10 Zeytin + 1 Dilim Tam Yağlı Beyaz Peynir',
    desc: 'Ana öğün saati geciktiyse hızlı ve sıfır şekerli protein-yağ ikilisi.',
    tags: ['Acıkınca', 'Pratik']
  },
  {
    id: 'tip_soda',
    category: 'aksam',
    emoji: '🍋',
    title: 'Doğal Maden Suyu + Taze Limon',
    desc: 'Akşam 19:00 sonrası mide kazıntısı geldiğinde kalori almadan ferahlama sağlar.',
    tags: ['Akşam', 'Halsizken']
  },
  {
    id: 'tip_egg',
    category: 'acikinca',
    emoji: '🥚',
    title: 'Haşlanmış Yumurta + Zeytinyağı + Kekik',
    desc: 'En kaliteli protein kaynağı; 1-2 adet haşlanmış yumurta üstüne sızma zeytinyağı ve pul biber.',
    tags: ['Acıkınca', 'Yüksek Protein']
  },
  {
    id: 'tip_broth',
    category: 'aksam',
    emoji: '🍲',
    title: '1 Kupa Sıcak Kemik Suyu (+ Limon)',
    desc: 'Soğuk günlerde veya akşam saatlerinde hem eklemleri destekler hem derin tokluk verir.',
    tags: ['Akşam', 'Eklem Dostu']
  }
];

export const DEFAULT_FAVORITE_MEALS = [
  {
    id: 'fav_sample_1',
    title: 'Klasik Karatay Sabah Tabağı',
    note: '2 tereyağlı yumurta, 1 dilim tam yağlı beyaz peynir, 10 zeytin, 3 tam ceviz, bol yeşillik ve domates-salatalık.',
    tags: ['Kahvaltı', 'Yüksek Protein'],
    mediaId: null,
    createdAt: Date.now()
  },
  {
    id: 'fav_sample_2',
    title: 'Zeytinyağlı Izgara & Ev Yoğurdu',
    note: 'Izgara köfte/tavuk veya balık yanında zeytinyağlı bol yeşil salata ve 1 kase ev yoğurdu.',
    tags: ['Akşam Yemeği', 'Tok Tutan'],
    mediaId: null,
    createdAt: Date.now() - 1000
  }
];

// Varsayılan 43 yaş / 100 kg eklem dostu (zıplamasız) Sabah Başlangıç Programı
export const DEFAULT_PROGRAMS = [
  {
    id: 'prog_morning_lvl1',
    name: 'Sabah Başlangıç Programı (Seviye 1)',
    description: '43 yaş / ~100 kg dostu, evde ekipmansız, diz ve bel eklemlerini yormayan (zıplamasız) sabah canlanma rutini.',
    workSec: 30,
    restSec: 30,
    rounds: 1,
    exercises: [
      {
        id: 'ex_neck',
        phase: 'warmup',
        name: 'Boyun & Omuz Çevirme',
        durationSec: 60,
        animType: 'neck-shoulder',
        cue: 'Omuzları geriye doğru büyük dairelerle yavaşça çevir, boynu zorlamadan sağa-sola esnet.',
        mediaId: null,
        mediaUrl: ''
      },
      {
        id: 'ex_march',
        phase: 'warmup',
        name: 'Yerinde Çok Hafif Adımlama',
        durationSec: 60,
        animType: 'march',
        cue: 'Zıplamadan, ayak tabanlarını yumuşakça yere basarak kollarla ritmik hafif adımla.',
        mediaId: null,
        mediaUrl: ''
      },
      {
        id: 'ex_wall_push',
        phase: 'main',
        name: 'Duvar Şınavı (Wall Push-up)',
        animType: 'wall-pushup',
        cue: 'Duvara 1 adım mesafede dur, gövdeni düz tutarak kontrollü yaklaş ve yavaşça it. Belini çukurlaştırma.',
        mediaId: null,
        mediaUrl: ''
      },
      {
        id: 'ex_chair_squat',
        phase: 'main',
        name: 'Sandalye Destekli Yarım Çömelme',
        animType: 'chair-squat',
        cue: 'Arkanda sağlam bir sandalye olsun. Kalçayı geriye vererek sandalyeye hafifçe dokun ve topuklardan güç alıp kalk. Dizler ayak ucunu geçmesin.',
        mediaId: null,
        mediaUrl: ''
      },
      {
        id: 'ex_knee_raise',
        phase: 'main',
        name: 'Ayakta Diz Çekme',
        animType: 'knee-raise',
        cue: 'Dik dur, karın kasını hafifçe sık, sağ ve sol dizini sırayla kalça hizasına doğru kontrollü çek. Gerekirse elinle duvardan/sandalyeden destek al.',
        mediaId: null,
        mediaUrl: ''
      },
      {
        id: 'ex_side_leg',
        phase: 'main',
        name: 'Ayakta Yan Bacak Açma',
        animType: 'side-leg',
        cue: 'Bir elinle sandalyeden destek al. Gövdeni eğmeden bacağını yana doğru kontrollü açıp kapat; yarı sürede diğer bacağa geç.',
        mediaId: null,
        mediaUrl: ''
      },
      {
        id: 'ex_wall_sit',
        phase: 'main',
        name: 'Kısa Süreli Duvar Oturma (Wall Sit)',
        animType: 'wall-sit',
        cue: 'Sırtını duvara yasla, dizlerini hafifçe bük (45-60 derece yeterlidir, dizin ağrımamalı). Nefesini tutmadan sabit bekle.',
        mediaId: null,
        mediaUrl: ''
      },
      {
        id: 'ex_breathe',
        phase: 'cooldown',
        name: 'Derin Nefes & Göğüs Açma',
        durationSec: 60,
        animType: 'breathe',
        cue: 'Burundan 4 sn derin nefes alırken kolları iki yana aç, ağızdan 6 sn yavaşça verirken omuzları gevşet.',
        mediaId: null,
        mediaUrl: ''
      },
      {
        id: 'ex_stretch',
        phase: 'cooldown',
        name: 'Bel & Arka Bacak Esnetme',
        durationSec: 60,
        animType: 'stretch',
        cue: 'Sandalyeden destek alarak bir bacağını öne uzat, belini düz tutarak hafifçe öne eğil ve arka bacağın rahatladığını hisset.',
        mediaId: null,
        mediaUrl: ''
      }
    ]
  }
];

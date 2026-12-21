// Gemini API "Karatay Diyeti Uzmanı" İstemcisi (Metin + Yemek Fotoğrafı Analizi)
import { getState, getLatestWeight } from './store.js';

export function buildKarataySystemPrompt() {
  const { profile } = getState();
  const age = profile.age || 43;
  const startW = profile.startWeight || 100;
  const currentW = getLatestWeight();
  const targetW = profile.targetWeight || 80;
  const name = profile.name && profile.name !== 'Dostum' ? profile.name : 'kullanıcı';

  return `Sen Prof. Dr. Canan Karatay'ın beslenme ilkelerine hakim, destekleyici, motive edici ve pratik bir beslenme asistanısın.
Kullanıcının profil bilgileri: İsim: ${name}, Yaş: ${age}, Başlangıç kilosu: ~${startW} kg, Güncel kilo: ${currentW} kg, Hedef kilo: ${targetW} kg.
Rafine şeker, beyaz/tam buğday un, ekmek, hamur işi, paketli gıdalar, meyve suyu ve sık atıştırmadan (ara öğünlerden) uzak durmayı teşvik et; öğünler arası 4-5 saat açlık, akşam 19:00 kuralı, sağlıklı doğal yağlar (tereyağı, zeytinyağı), kaliteli protein ve bol su/kaya tuzu dengesini destekle.
Yemek fotoğraflarını veya yazılarını analiz ederek:
1. Yaklaşık kalori ve makro bilgisini (protein / sağlıklı yağ / karbonhidrat),
2. Karatay ilkelerine uygunluk değerlendirmesini (Uygun / Dikkat / Uzak Dur),
3. Gerekirse halsizlik, şeker düşmesi hissi veya açlık için pratik ve sağlıklı Karatay alternatiflerini
kısa, anlaşılır ve Türkçe maddeler halinde açıkla. Tıbbi tanı koyma; kronik rahatsızlık veya ilaç kullanımı durumunda doktora danışılmasını nazikçe hatırlat.`;
}

export async function askKaratayAI({ text, imageBase64, imageMime = 'image/jpeg' }) {
  const { ai } = getState();
  const apiKey = (ai.apiKey || '').trim();
  if (!apiKey) {
    throw new Error('Gemini API anahtarı tanımlı değil. Ayarlar ekranından kendi API anahtarınızı ekleyebilirsiniz.');
  }

  const model = ai.model || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  // Kısa bağlam için son 6 sohbet mesajını (metin olarak) ekle
  const historyParts = (ai.chatHistory || []).slice(-6).map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.text }]
  }));

  const currentParts = [];
  if (imageBase64) {
    const pureBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    currentParts.push({
      inlineData: {
        mimeType: imageMime,
        data: pureBase64
      }
    });
  }
  currentParts.push({
    text: text?.trim() || 'Bu tabağı Prof. Dr. Canan Karatay beslenme ilkelerine göre analiz eder misin?'
  });

  const payload = {
    systemInstruction: {
      parts: [{ text: buildKarataySystemPrompt() }]
    },
    contents: [
      ...historyParts,
      { role: 'user', parts: currentParts }
    ],
    generationConfig: {
      temperature: 0.65,
      maxOutputTokens: 900
    }
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `API hatası (${res.status})`;
    throw new Error(msg);
  }

  const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join('\n').trim();
  if (!reply) {
    throw new Error('AI boş bir yanıt döndürdü. Lütfen sorunuzu biraz daha açıklayarak tekrar deneyin.');
  }
  return reply;
}

export async function testGeminiConnection(apiKey, model = 'gemini-2.5-flash') {
  const key = (apiKey || '').trim();
  if (!key) throw new Error('Lütfen önce API anahtarını girin.');
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Sadece "Bağlantı başarılı!" yaz.' }] }],
      generationConfig: { maxOutputTokens: 30 }
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Bağlantı hatası (${res.status})`);
  }
  return true;
}

// İşaret tanıma için tarayıcı tarafı (B'nin sorumluluğu).
// MediaPipe JS ile çıkarılan noktalar, Python modelinin eğitimdeki formatıyla birebir aynı olmalı:
// kare başına 75 nokta (33 vücut + 21 sol el + 21 sağ el), sadece (x, y), bulunamayan el sıfır.

/** Tek kare: 75 noktanın [x, y] koordinatları */
export type Frame = number[][];

/** Bir işaretin kaydı: ardışık kareler */
export type SignRecording = Frame[];

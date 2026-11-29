// PDF'teki seçilebilir metni tarayıcıda çıkarır (pdf.js). Bu modül sadece PDF seçilince yüklenir.
// Ders kitabı sayfalarındaki yönergeler, boş cevap satırları, sayfa numaraları ve kaynak bilgisi ayıklanır.
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export interface PdfText {
  /** Başlık: PDF bilgisinden ya da büyük harfle yazılmış ilk satırdan */
  title?: string;
  text: string;
}

// Ders kitabı yönergesi: "okuyalım, yazalım, tahmin edelim..." gibi biten satırlar
const INSTRUCTION = /(alım|elim|ayalım|eyelim|yalım|yelim)[.!:]?\s*$/i;
const SOURCE_NOTE = /^\((Kısaltılmıştır|Uyarlanmıştır|Sadeleştirilmiştir)\.?\)$/i;

const isUpperTitle = (line: string) =>
  line.length >= 4 && /\p{L}/u.test(line) && line === line.toLocaleUpperCase("tr") && line.split(/\s+/).length <= 6;

const toTitleCase = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/^\p{L}/u, (c) => c.toLocaleUpperCase("tr"));

/** Taranmış (resim) PDF'te metin boş döner: o zaman "Fotoğraftan al" kullanılmalı. */
export async function pdfToText(file: File): Promise<PdfText> {
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const lines: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    let line = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      line += item.str;
      if (item.hasEOL) {
        lines.push(line);
        line = "";
      }
    }
    if (line) lines.push(line);
  }

  const all = lines.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  // Yönerge iki satıra bölünmüş olabilir: yönergeden önceki, cümle sonuyla bitmeyen satır da yönergedir
  const instruction = all.map((l) => INSTRUCTION.test(l));
  for (let i = all.length - 2; i >= 0; i--)
    if (instruction[i + 1] && !/[.!?…”"]$/.test(all[i])) instruction[i] = true;

  let rows = all.filter((_, i) => !instruction[i])
    .filter((l) => !/\.{4,}/.test(l)) // boş cevap satırları
    .filter((l) => !/^\d{1,3}$/.test(l)) // sayfa numaraları
    .filter((l) => !/^(Tahminim|Cevabım|Cevap)\s*:/i.test(l));

  // Kaynak notunda dur, üstündeki yazar ve kitap satırlarını (noktalama ile bitmeyen) da at
  const source = rows.findIndex((l) => SOURCE_NOTE.test(l));
  if (source >= 0) {
    let end = source;
    while (end > 0 && !/[.!?…”"]$/.test(rows[end - 1])) end--;
    rows = rows.slice(0, end);
  }

  // Başlık: PDF bilgisi, yoksa büyük harfle yazılmış ilk satır (metin o satırdan sonra başlar)
  const info = (await pdf.getMetadata()).info as { Title?: string };
  let title = info.Title?.trim() || undefined;
  const heading = rows.findIndex(isUpperTitle);
  if (heading >= 0) {
    title ??= toTitleCase(rows[heading]);
    rows = rows.slice(heading + 1);
  }

  const text = rows.join("\n")
    .replace(/-\n(\p{Ll})/gu, "$1") // satır sonu tireleri
    .replace(/\s*\(\.\.\.\)\s*/g, " ") // kısaltma işaretleri
    .replace(/\s+/g, " ")
    .trim();
  return { title, text };
}

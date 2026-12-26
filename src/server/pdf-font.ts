import { Font } from "@react-pdf/renderer";

// Bawaannya memenggal kata dengan aturan bahasa Inggris ("tang-gung"). Hanya kata yang tidak
// muat satu baris yang dipotong.
Font.registerHyphenationCallback((word) =>
  word.length > 24 ? (word.match(/.{1,20}/gu) ?? [word]) : [word],
);

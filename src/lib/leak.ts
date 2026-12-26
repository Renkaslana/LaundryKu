/** Kalkulator kebocoran di halaman depan (§16.1). Semua dalam rupiah bulat. */
export const LEAK = { min: 5_000, max: 200_000, step: 5_000, initial: 20_000 };

export function monthlyLeak(perDay: number, planPrice: number) {
  const loss = perDay * 30;
  return {
    loss,
    /** Berapa bulan langganan yang bisa dibayar dengan uang yang hilang sebulan. */
    months: planPrice > 0 ? Math.floor(loss / planPrice) : 0,
  };
}

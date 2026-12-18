/** Play chips (SPEC "Play chips", ADR 0019): a seat's balance, shown as "🀄 1,250". They have no real value. */
export const CHIP = '🀄';

/** Balance from a score and the table's starting chips (old tables, made before chips, start at 1,000). */
export const chipBalance = (score: number, startingChips: number | undefined): number => (startingChips ?? 1000) + score;

/** "🀄 1,250", or "🀄 -40" below zero. */
export const chipText = (n: number): string => `${CHIP} ${n < 0 ? '-' : ''}${Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

import { TranslateService } from '@ngx-translate/core';
import { unitKey } from '../../Utils/pipes/stock-packs.pipe';

/** "2 Kreti + 4" when kept by the crate; the plain count otherwise (owner, 2026-12-05). */
export function packCount(tr: TranslateService, q: number, per?: number | null, pack?: string | null): string {
  const p = per ?? 1;
  if (p <= 1 || !pack || Math.abs(q) < p) return String(q);
  const k = unitKey(pack);
  const name = k === pack ? pack : tr.instant(k);
  const packs = Math.floor(q / p), loose = q % p;
  return `${packs} ${name}` + (loose > 0 ? ` + ${loose}` : '');
}

export function packName(tr: TranslateService, pack?: string | null): string {
  if (!pack) return '';
  const k = unitKey(pack);
  return k === pack ? pack : tr.instant(k);
}

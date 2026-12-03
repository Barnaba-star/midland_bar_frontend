import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AreaStore } from '../areas/area-store';
import { Authentication } from '../../Utils/services/authentication';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Inject, Optional } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { BranchCatalogItem, CatalogPickResult, CatalogService, kipimoBuyUnit, kipimoSummary, CatalogGroup } from '../../settings/catalog-setting/catalog-service';

interface Row extends BranchCatalogItem {
  ticked: boolean;
  sell: number | null;
  buy: number | null;
}

/**
 * POS > Setting > Huduma (owner, 2026-11-14): the main office's drinks, ticked
 * for this branch, then this branch's own selling and buying price for each.
 * Ticking one the branch already has only changes its prices.
 *
 * kind KIPIMO (owner, 2026-11-14): the main office's vipimo (meat, rice)
 * instead - only a buying price, since a kipimo is not sold itself.
 *
 * MAPISHI (owner, 2026-11-15): a dish of the main office, made from vipimo -
 * only a selling price; it waits until the branch has taken its vipimo.
 */
@Component({
  selector: 'app-catalog-pick',
  imports: [CommonModule, FormsModule, MatIconModule, TranslatePipe],
  templateUrl: './catalog-pick.html',
  styleUrl: './catalog-pick.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPick implements OnInit {
  readonly rows = signal<Row[]>([]);
  readonly loading = signal(true);
  readonly step = signal<1 | 2>(1);
  readonly search = signal('');
  readonly error = signal('');
  readonly saving = signal(false);
  readonly failed = signal<CatalogPickResult[]>([]);
  private saved = 0;

  /** Huduma na Malighafi (owner, 2026-12-03): the main office's groups, to filter by. */
  readonly groups = signal<CatalogGroup[]>([]);
  readonly group = signal<string>('');

  /** The group a row shows in: its own, else the first of its kind; dishes under 'MAPISHI'. */
  groupOf(r: Row): string {
    if (r.category === 'MAPISHI') return 'MAPISHI';
    if (r.groupUid && this.groups().some((g) => g.uid === r.groupUid)) return r.groupUid;
    return this.groups().find((g) => g.baseCategory === (r.category || 'DRINK'))?.uid || '';
  }

  groupCount(uid: string): number {
    return this.rows().filter((r) => this.groupOf(r) === uid).length;
  }

  readonly shown = computed(() => {
    const q = this.search().trim().toLowerCase();
    const g = this.group();
    const all = g ? this.rows().filter((r) => this.groupOf(r) === g) : this.rows();
    return q ? all.filter((r) => [r.displayName, r.barcode, r.packBarcode, r.qrCode].some((v) => (v || '').toLowerCase().includes(q))) : all;
  });
  readonly ticked = computed(() => this.rows().filter((r) => r.ticked));

  /** Areas with their own prices (owner, 2026-12-04): set here too, as in the app. */
  readonly areaStore = inject(AreaStore);
  readonly canAreas = inject(Authentication).hasPermission('MANAGE_AREAS');
  /** Typed area prices: row uid -> area uid -> price (null = blank = Kawaida). */
  private readonly areaEdits = signal<Record<string, Record<string, number | null>>>({});

  areaValue(r: Row, areaUid: string): number | null {
    const typed = this.areaEdits()[r.uid];
    if (typed && areaUid in typed) return typed[areaUid];
    return r.serviceUid ? (this.areaStore.prices()[r.serviceUid]?.[areaUid] ?? null) : null;
  }

  setArea(r: Row, areaUid: string, value: any): void {
    const n = value === '' || value === null || value === undefined ? null : Number(value);
    const all = this.areaEdits();
    this.areaEdits.set({ ...all, [r.uid]: { ...(all[r.uid] || {}), [areaUid]: n } });
  }

  constructor(
    private catalog: CatalogService,
    private ref: MatDialogRef<CatalogPick, number | 'manual'>,
    private translate: TranslateService,
    @Optional() @Inject(MAT_DIALOG_DATA) data: { offerManual?: boolean; preselected?: string[]; kind?: 'SERVICE' | 'KIPIMO' } | null,
  ) {
    this.kind = data?.kind || 'SERVICE';
    this.offerManual = !!data?.offerManual;
    this.preselected = new Set(data?.preselected || []);
  }

  /** Ticked already on the Huduma page: open straight at their prices. */
  private readonly preselected: Set<string>;

  /** SERVICE: drinks and juice; KIPIMO: the stock items (owner, 2026-11-14). */
  readonly kind: 'SERVICE' | 'KIPIMO';

  /** Opened from Ongeza Huduma: a way out to type one not in the catalog (owner, 2026-11-14). */
  readonly offerManual: boolean;

  manual(): void {
    this.ref.close('manual');
  }

  ngOnInit(): void {
    if (this.kind === 'SERVICE') this.areaStore.load();
    if (this.kind === 'SERVICE') this.catalog.groups().subscribe({ next: (r) => this.groups.set(r.data || []) });
    this.catalog.forBranch().subscribe({
      next: (r) => {
        const isKipimo = this.kind === 'KIPIMO';
        this.rows.set((r.data || []).filter((c) => (c.category === 'KIPIMO') === isKipimo).map((c) => ({ ...c, ticked: this.preselected.has(c.uid) && !(c.category === 'MAPISHI' && c.missing?.length), sell: c.price ?? null, buy: c.buyingPrice ?? null })));
        if (this.preselected.size && this.ticked().length) this.step.set(2);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  isDish(r: Row): boolean {
    return r.category === 'MAPISHI';
  }

  /** Chakula, Shisha, Pool: only a selling price at the branch. */
  isPlain(r: Row): boolean {
    return ['FOOD', 'SHISHA', 'POOL'].includes(r.category || '');
  }

  /** A dish whose vipimo the branch has not taken yet cannot be ticked. */
  blocked(r: Row): boolean {
    return this.isDish(r) && !!r.missing?.length;
  }

  toggle(row: Row): void {
    if (this.blocked(row)) return;
    this.rows.set(this.rows().map((r) => (r.uid === row.uid ? { ...r, ticked: !r.ticked } : r)));
    this.error.set('');
  }

  setPrice(row: Row, field: 'sell' | 'buy', value: any): void {
    const n = value === '' || value === null ? null : Number(value);
    this.rows.set(this.rows().map((r) => (r.uid === row.uid ? { ...r, [field]: n } : r)));
  }

  /** Ladha and size, under the name rather than in it, so a long one reads. */
  detail(r: Row): string {
    return [r.flavour, r.size].filter((v) => !!v).join(' · ');
  }

  pack(r: Row): string {
    if (r.category === 'KIPIMO') return kipimoSummary(r, this.translate.instant('CATALOG.CUT_WORD'));
    if (r.category === 'MAPISHI') return r.recipeText || '';
    if (this.isPlain(r)) return r.unit || '';
    return r.packUnit ? `${r.unitsPerPack} ${r.unit || ''} / ${r.packUnit}` : (r.unit || '');
  }

  /** What a kipimo is bought by: Kilo, or its ladder's top rung. */
  buyUnit(r: Row): string {
    return kipimoBuyUnit(r);
  }

  next(): void {
    if (this.ticked().length === 0) {
      this.error.set(this.translate.instant('CATALOG.NONE_SELECTED'));
      return;
    }
    this.error.set('');
    this.step.set(2);
  }

  save(): void {
    const picks = this.ticked();
    const isKipimo = this.kind === 'KIPIMO';
    if (picks.some((r) => (!isKipimo && (!r.sell || r.sell <= 0)) || (!this.isDish(r) && !this.isPlain(r) && (!r.buy || r.buy <= 0)))) {
      this.error.set(this.translate.instant(isKipimo ? 'CATALOG.BUY_PRICE_REQUIRED' : 'CATALOG.PRICES_REQUIRED'));
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.catalog.addToBranch(picks.map((r) => ({ catalogUid: r.uid, price: isKipimo ? null : r.sell!, buyingPrice: this.isDish(r) || this.isPlain(r) ? 0 : r.buy! }))).subscribe({
      next: (res) => {
        this.saving.set(false);
        const results = res.data || [];
        const bad = results.filter((x) => !x.ok);
        this.saved += results.length - bad.length;
        if (bad.length === 0) {
          this.saveAreaPrices(picks, results, () => this.ref.close(this.saved));
          return;
        }
        this.saveAreaPrices(picks, results, () => {});
        // Keep only the ones that did not go in, ticked, so they can be fixed.
        const badIds = new Set(bad.map((b) => b.catalogUid));
        this.rows.set(this.rows().map((r) => ({ ...r, ticked: badIds.has(r.uid), added: r.added || (r.ticked && !badIds.has(r.uid)) })));
        this.failed.set(bad);
      },
      error: () => this.saving.set(false),
    });
  }

  /** Each saved drink's price per area, once it is a branch service (as the app does). */
  private saveAreaPrices(picks: Row[], results: CatalogPickResult[], then: () => void): void {
    const areas = this.areaStore.areas();
    if (this.kind === 'KIPIMO' || !areas.length || !this.canAreas) {
      then();
      return;
    }
    const serviceOf = new Map(results.filter((x) => x.ok && x.serviceUid).map((x) => [x.catalogUid, x.serviceUid!] as [string, string]));
    const calls = picks
      .filter((r) => this.areaEdits()[r.uid])
      .map((r) => ({ r, serviceUid: serviceOf.get(r.uid) || r.serviceUid }))
      .filter((x) => !!x.serviceUid)
      .map(({ r, serviceUid }) => {
        const byArea: Record<string, number | null> = {};
        for (const a of areas) byArea[a.uid] = this.areaValue(r, a.uid) ?? 0;
        return this.areaStore.setPrices(serviceUid!, byArea).pipe(catchError(() => of(null)));
      });
    if (!calls.length) {
      then();
      return;
    }
    forkJoin(calls).subscribe({ next: () => { this.areaStore.loadPrices(); then(); }, error: () => then() });
  }

  close(): void {
    this.ref.close(this.saved);
  }
}

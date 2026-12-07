import { ChangeDetectionStrategy, Component, OnInit, computed, signal, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Title2 } from '../../Utils/component/title2/title2';
import { Authentication } from '../../Utils/services/authentication';
import { CutItem, StockCut, StockCutService } from './stock-cut-service';
import { MatDialog } from '@angular/material/dialog';
import { CutPiecesDialog } from './cut-pieces-dialog/cut-pieces-dialog';
import { AlertService } from '../../Utils/services/alert';
import { CatalogService } from '../../settings/catalog-setting/catalog-service';
import { Observable, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';

/** The open Gawanya form of one item: kilo cut, a count per piece, a note. */
interface CutForm {
  rawUid: string;
  amount: number | null;
  counts: Record<string, number | null>;
  /** Vipimo of Mipangilio not yet pieces of this malighafi, added here (owner, 2026-12-07). */
  added: { name: string; count: number | null }[];
  note: string;
}

/**
 * POS > Kugawanya nyama (owner, 2026-11-14). Meat is bought by the kilo but
 * sold as mishkaki, portions, pande - and no fixed "1 kilo = 50" ever matches
 * the cook's knife. So the cook cuts some kilos, counts what came out, and
 * those counts become the pieces' stock. The fixed ladder still works for
 * items that are not cut.
 */
@Component({
  selector: 'app-stock-cut',
  imports: [CommonModule, FormsModule, MatIconModule, TranslatePipe, Title2],
  templateUrl: './stock-cut.html',
  styleUrl: './stock-cut.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockCutPage implements OnInit {
  /** Inside Store as a tab (owner, 2026-11-19): Store's title is enough. */
  @Input() embedded = false;
  readonly items = signal<CutItem[]>([]);
  readonly loading = signal(true);
  readonly form = signal<CutForm | null>(null);
  readonly saving = signal(false);
  readonly error = signal('');
  /** The cut just saved, shown on top until the next one. */
  readonly last = signal<StockCut | null>(null);

  readonly history = signal<StockCut[]>([]);
  readonly historyLoading = signal(false);
  readonly historyFilter = signal('');
  private historyPage = 0;
  readonly historyMore = signal(false);

  /** The store keeper, the manager and the cook cut; VIEW_STORE only reads. */
  readonly canCut: boolean;
  /** Ongeza malighafi and Vipande: who may register stock items. */
  readonly canSetup: boolean;

  /** Mipangilio ya jumla > Kipimo: what "Ongeza kipimo" offers. */
  readonly scales = signal<string[]>([]);

  readonly formItem = computed(() => {
    const f = this.form();
    return f ? this.items().find((i) => i.uid === f.rawUid) || null : null;
  });

  constructor(private cuts: StockCutService, private translate: TranslateService, auth: Authentication,
              private dialog: MatDialog, private alert: AlertService, private catalog: CatalogService) {
    this.canCut = auth.hasPermission('SAVE_STORE') || auth.hasPermission('CUT_STOCK');
    this.canSetup = auth.hasPermission('SAVE_SERVICE') || auth.hasPermission('SAVE_STORE');
  }

  /** Ongeza malighafi (owner, 2026-12-03): Nyama, Bisi, Juisi... with what each is split into. */
  addRaw(): void {
    this.dialog.open(CutPiecesDialog, { width: '680px', maxWidth: '96vw', autoFocus: false, data: {} })
      .afterClosed().subscribe((made?: boolean | string) => {
        if (!made) return;
        this.alert.show('success', this.translate.instant('CUT.CREATED', { name: typeof made === 'string' ? made : '' }));
        this.loadItems();
      });
  }

  /** Change or add the pieces of one raw material. */
  editPieces(item: CutItem): void {
    this.dialog.open(CutPiecesDialog, {
      width: '680px', maxWidth: '96vw', autoFocus: false,
      data: { rawUid: item.uid, rawName: item.name, cutSource: !!item.pieces?.length },
    }).afterClosed().subscribe((changed?: boolean) => {
      if (changed) this.loadItems();
    });
  }

  ngOnInit(): void {
    this.loadItems();
    this.loadHistory(true);
    if (this.canSetup) {
      this.catalog.scales().subscribe({ next: (r) => this.scales.set((r.data || []).map((x) => `${x.name}`)), error: () => {} });
    }
  }

  loadItems(): void {
    this.cuts.items().subscribe({
      // Only malighafi with stock in the store (owner, 2026-12-07).
      next: (r) => { this.items.set((r.data || []).filter((i) => (i.stock || 0) > 0)); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  loadHistory(reset: boolean): void {
    if (reset) this.historyPage = 0;
    this.historyLoading.set(true);
    this.cuts.history({ rawUid: this.historyFilter() || undefined, page: this.historyPage, size: 20 }).subscribe({
      next: (r) => {
        const rows = r.data || [];
        this.history.set(reset ? rows : [...this.history(), ...rows]);
        this.historyMore.set(!r.last && rows.length > 0);
        this.historyLoading.set(false);
      },
      error: () => this.historyLoading.set(false),
    });
  }

  moreHistory(): void {
    this.historyPage++;
    this.loadHistory(false);
  }

  filterHistory(uid: string): void {
    this.historyFilter.set(uid);
    this.loadHistory(true);
  }

  /** The buying unit the cook types: Kilo, or the ladder's top rung. */
  unitOf(item: CutItem | null): string {
    if (!item) return 'Kilo';
    const ladder = item.ladder || [];
    return (ladder.length ? ladder[ladder.length - 1].name : item.unit) || 'Kilo';
  }

  /** "20-25 kwa kilo 1" under a piece, when the office gave a range. */
  rangeText(p: { min?: number | null; max?: number | null }, unit: string): string {
    if (!p.min && !p.max) return '';
    const span = p.min && p.max && p.min !== p.max ? `${p.min}-${p.max}` : `${p.min || p.max}`;
    return this.translate.instant('CUT.RANGE_PER', { n: span, unit });
  }

  open(item: CutItem): void {
    this.error.set('');
    const counts: Record<string, number | null> = {};
    item.pieces.forEach((p) => (counts[p.uid] = null));
    this.form.set({ rawUid: item.uid, amount: null, counts, added: [], note: '' });
  }

  /** The store's stock in the unit the cook types (Kilo). */
  stockInUnits(item: CutItem): number {
    return (item.stock || 0) / (item.unitsPerPack || 1);
  }

  /** "Store itabaki na 6 Kilo" while the amount fits what is in store. */
  leftText(item: CutItem, amount: number | null): string {
    const have = this.stockInUnits(item);
    if (!amount || amount <= 0 || amount > have) return '';
    const left = Math.round((have - amount) * 10) / 10;
    return `Store itabaki na ${left} ${this.unitOf(item)}`;
  }

  /** Vipimo of Mipangilio this item has no piece of yet, and not already added. */
  freeScales(item: CutItem, f: CutForm): string[] {
    const have = new Set([...item.pieces.map((p) => p.name.toLowerCase()), ...f.added.map((a) => a.name.toLowerCase())]);
    return this.scales().filter((n) => !have.has(n.toLowerCase()));
  }

  addScale(name: string): void {
    const f = this.form();
    if (f) this.form.set({ ...f, added: [...f.added, { name, count: null }] });
  }

  setAdded(i: number, v: any): void {
    const f = this.form();
    if (f) this.form.set({ ...f, added: f.added.map((a, j) => (j === i ? { ...a, count: v === '' || v === null ? null : Number(v) } : a)) });
  }

  removeAdded(i: number): void {
    const f = this.form();
    if (f) this.form.set({ ...f, added: f.added.filter((_, j) => j !== i) });
  }

  cancel(): void {
    this.form.set(null);
    this.error.set('');
  }

  setAmount(v: any): void {
    const f = this.form();
    if (f) this.form.set({ ...f, amount: v === '' || v === null ? null : Number(v) });
  }

  setCount(uid: string, v: any): void {
    const f = this.form();
    if (f) this.form.set({ ...f, counts: { ...f.counts, [uid]: v === '' || v === null ? null : Number(v) } });
  }

  setNote(v: string): void {
    const f = this.form();
    if (f) this.form.set({ ...f, note: v });
  }

  submit(): void {
    const f = this.form();
    const item = this.formItem();
    if (!f || !item || this.saving()) return;
    const unitsUsed = Math.round((f.amount || 0) * (item.unitsPerPack || 1));
    if (unitsUsed <= 0) {
      this.error.set(this.translate.instant('CUT.AMOUNT_REQUIRED', { unit: this.unitOf(item) }));
      return;
    }
    const pieces = Object.entries(f.counts)
      .map(([uid, count]) => ({ uid, count: Math.round(Number(count) || 0) }))
      .filter((p) => p.count > 0);
    const fresh = f.added
      .map((a) => ({ name: a.name, count: Math.round(Number(a.count) || 0) }))
      .filter((a) => a.count > 0);
    if (!pieces.length && !fresh.length) {
      this.error.set(this.translate.instant('CUT.COUNT_REQUIRED'));
      return;
    }
    this.error.set('');
    this.saving.set(true);
    // New vipimo become pieces of this malighafi first, then the cut counts them.
    const ready: Observable<{ uid: string; count: number }[] | string> = !fresh.length ? of(pieces) : this.cuts.setPieces(item.uid, [
      ...item.pieces.map((p) => ({ uid: p.uid, name: p.name, min: p.min ?? null, max: p.max ?? null })),
      ...fresh.map((a) => ({ name: a.name })),
    ]).pipe(map((r) => {
      if (!r?.data) return r?.message || 'Imeshindikana kuongeza vipimo';
      const made = (r.data.pieces || []) as { uid: string; name: string }[];
      const all = [...pieces];
      for (const a of fresh) {
        const p = made.find((x) => (x.name || '').toLowerCase() === a.name.toLowerCase());
        if (p) all.push({ uid: p.uid, count: a.count });
      }
      return all;
    }));
    ready.pipe(switchMap((list) => {
      if (typeof list === 'string') return of({ data: null, message: list } as any);
      return this.cuts.cut({ rawUid: item.uid, unitsUsed, pieces: list, note: f.note?.trim() || undefined });
    })).subscribe({
      next: (r) => {
        this.saving.set(false);
        if (r.data) {
          this.last.set(r.data);
          this.form.set(null);
          this.loadItems();
          this.loadHistory(true);
        } else {
          this.error.set(r.message || '');
        }
      },
      error: () => this.saving.set(false),
    });
  }

  servicesText(p: { services?: { name: string }[] }): string {
    return (p.services || []).map((x) => x.name).join(', ');
  }

  /** "Portion 30, Mshikaki 40, Pande 15". */
  piecesText(c: StockCut): string {
    return (c.pieces || []).map((p) => `${p.name} ${p.count}`).join(', ');
  }

  offRangeText(c: StockCut): string {
    const item = this.items().find((i) => i.uid === c.rawUid) || null;
    const fmt = (n?: number | null) => (n == null ? '-' : String(Math.round(n * 10) / 10));
    return this.translate.instant('CUT.OFF_RANGE', {
      low: fmt(c.usualLow),
      high: fmt(c.usualHigh),
      used: c.usedText,
      unit: this.unitOf(item).toLowerCase(),
    });
  }
}

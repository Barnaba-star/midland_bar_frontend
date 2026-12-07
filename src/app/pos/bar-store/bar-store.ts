import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MatDialog } from '@angular/material/dialog';
import { StickerDialog } from './sticker-dialog/sticker-dialog';
import { DialogComponent } from '../../Utils/component/dialog/dialog';
import { StockAdjustDialogComponent, StockAdjustResult } from '../../Utils/component/dialogs/stock-adjust-dialog-component/stock-adjust-dialog-component';
import { StockHistoryDialogComponent } from '../../Utils/component/dialogs/stock-history-dialog-component/stock-history-dialog-component';
import { AlertService } from '../../Utils/services/alert';
import { FormField } from '../../Utils/models/form-field';
import { unitKey } from '../../Utils/pipes/stock-packs.pipe';
import { Authentication } from '../../Utils/services/authentication';
import { TitleAction } from '../../Utils/component/title/title.component';
import { Title2 } from '../../Utils/component/title2/title2';
import { EmptyStateComponent } from '../../Utils/component/empty-state/empty-state';
import { PageableParam } from '../../Utils/models/responces';
import { StockPacksPipe } from '../../Utils/pipes/stock-packs.pipe';
import { ServiceBarMethod } from '../service-bar-method';
import { isStoreKeeperOnly, STOCK_CUT_PERMISSIONS } from '../pos-role.guard';
import { ActivatedRoute } from '@angular/router';
import { StockCutPage } from '../stock-cut/stock-cut';
import { CutPiecesDialog } from '../stock-cut/cut-pieces-dialog/cut-pieces-dialog';
import { StockTake } from '../stock-take/stock-take';
import { Suppliers } from '../suppliers/suppliers';
import { StockSplitDialog } from '../store-locations/split-dialog/split-dialog';
import { BarServiceEntity, StockReceiptDTO } from '../BarModel';
import { CategoryIconPipe, CategoryLabelPipe } from '../../Utils/pipes/product-category.pipe';
import { StockCutService } from '../stock-cut/stock-cut-service';
import { CatalogService } from '../../settings/catalog-setting/catalog-service';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

/** Where a product's count stands, for the status badge. */
export type StockState = 'OUT' | 'LOW' | 'OK' | 'NOT_COUNTED';

/**
 * The bar's store: every service registered under Setting > Services, with
 * what is on hand. Nothing is added here by hand - a service appears the
 * moment it is registered, at 0, and its count moves through Add Stock and
 * sales.
 */
@Component({
  selector: 'app-bar-store',
  imports: [StockCutPage, StockTake, Suppliers, CategoryIconPipe, CategoryLabelPipe, EmptyStateComponent, Title2, MatIconModule, DecimalPipe, TranslatePipe, StockPacksPipe, MatTooltipModule],
  templateUrl: './bar-store.html',
  styleUrl: './bar-store.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarStore implements OnInit {
  private destroyRef = inject(DestroyRef);
  private cuts = inject(StockCutService);
  private catalog = inject(CatalogService);

  /**
   * The makundi of Setting > Huduma, as Mipangilio sets them (owner,
   * 2026-12-07): base aina -> first kundi name, in their order.
   */
  private kundi = new Map<string, string>();

  /**
   * Mipangilio > Malighafi not yet in this store (owner, 2026-12-07): shown
   * under Malighafi so its first stock is added in the unit it is bought in.
   */
  waiting: { uid: string; name: string; unit: string }[] = [];
  bringing = '';
  constructor(
    private visibility: Authentication,
    private barService: ServiceBarMethod,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    private alert: AlertService,
    private translate: TranslateService,
    private route: ActivatedRoute,
  ) {}

  /**
   * Adding stock needs SAVE_STORE, which the seed gives CEO, MANAGER and
   * STORE_KEEPER (ROOT passes every check). Hiding the button from the rest
   * only spares them a refusal - the backend is what enforces it.
   */
  get canAddStock(): boolean {
    // Settings > Role decides once it knows (owner, 2026-11-20): SAVE_STORE alone.
    return this.visibility.hasPermission('SAVE_STORE')
      || (!this.visibility.uiStrict() && ['ROOT', 'DIRECTOR', 'CEO', 'MANAGER'].some(role => this.visibility.hasRole(role)));
  }

  /** Ongeza malighafi: who may register a stock item. */
  get canAddRaw(): boolean {
    return this.visibility.hasPermission('SAVE_SERVICE') || this.canAddStock;
  }

  /**
   * Ongeza malighafi (owner, 2026-12-03): Ulezi, Nyama, Mahindi ya Bisi -
   * bought by the kilo, split in Kugawanya into the Huduma made from it.
   */
  addRaw(): void {
    this.dialog.open(CutPiecesDialog, { width: '680px', maxWidth: '96vw', autoFocus: false, data: {} })
      .afterClosed().subscribe((made?: boolean | string) => {
        if (!made) return;
        this.alert.show('success', this.translate.instant('CUT.CREATED', { name: typeof made === 'string' ? made : '' }));
        this.loadStock();
      });
  }

  /**
   * A malighafi of Mipangilio comes into the store, then its first stock -
   * in Kilo, Lita... as Mipangilio set it (owner, 2026-12-07).
   */
  bringIn(m: { uid: string; name: string }): void {
    if (!this.canAddStock) {
      this.alert.show('error', 'Huna ruhusa ya kuongeza stock');
      return;
    }
    if (this.bringing) return;
    this.bringing = m.uid;
    this.cuts.create({ catalogUid: m.uid } as any).subscribe({
      next: (res) => {
        const uid = (res?.data as any)?.uid as string | undefined;
        if (!uid) {
          this.bringing = '';
          if (res?.message) this.alert.show('error', res.message);
          this.cdr.markForCheck();
          return;
        }
        this.loadStock(() => {
          this.bringing = '';
          const item = this.allProducts.find((p) => p.uid === uid);
          if (item) this.onAddStock(item);
        });
      },
      error: () => { this.bringing = ''; this.cdr.markForCheck(); },
    });
  }

  /** The store keeper counts bottles, not money: buying price and stock value stay hidden from them. */
  get seesMoney(): boolean {
    return !isStoreKeeperOnly(this.visibility);
  }

  /** ?tab= on the link: the old pages (/pos/cut, /pos/stockTake, /pos/suppliers) land on their tab. */
  private static readonly TABS: Record<string, string> = {
    cut: 'MENU.STOCK_CUT', count: 'MENU.STOCK_COUNT', suppliers: 'MENU.SUPPLIERS',
  };

  ngOnInit(): void {
    // Kugawanya malighafi, Hesabu Stock and Wasambazaji live inside Store now (owner, 2026-11-19).
    const extra: TitleAction[] = [];
    // Each has its own tick in Settings > Role (owner, 2026-11-20); roles/permissions are the old rule.
    extra.push({ icon: 'stock', title: 'MENU.STOCK_CUT', ui: 'TAB_STORE_CUT', permissions: STOCK_CUT_PERMISSIONS });
    extra.push({ icon: 'stock', title: 'MENU.STOCK_COUNT', ui: 'TAB_STORE_COUNT', permissions: ['SAVE_STORE'] });
    extra.push({ icon: 'store', title: 'MENU.SUPPLIERS', ui: 'TAB_STORE_SUPPLIERS', roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'STORE_KEEPER'] });
    this.titleActions = [...this.titleActions, ...extra];
    const shown = this.getTitled(this.titleActions).map((a) => a.title);
    const wanted = BarStore.TABS[this.route.snapshot.queryParamMap.get('tab') ?? ''];
    this.selectedAction = wanted && shown.includes(wanted) ? wanted : (shown[0] ?? 'STORE.MANAGE');
    // The cook sees only Kugawanya malighafi: no stock list to read for them.
    if (shown.includes('STORE.MANAGE')) this.loadStock();
    // Group names are this page's own words: rename them when EN | SW flips.
    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.regroup());
  }

  selectedAction = '';

  titleActions: TitleAction[] = [
    {
      icon: 'setting',
      title: 'STORE.MANAGE', ui: 'TAB_STORE_MANAGE',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER', 'STORE_KEEPER'],
    },
    {
      // Carries purchase costs, so it stays with those who see money -
      // not the cashier, as on the POS home.
      icon: 'more',
      title: 'STORE.USED', ui: 'TAB_STORE_USED',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER'],
    },
  ];

  getTitled(title: TitleAction[]): TitleAction[] {
    return this.visibility.filteredTitleActions(title);
  }

  /** Stika za barcode (owner, 2026-11-15); new codes show in the list after. */
  openStickers(): void {
    this.dialog.open(StickerDialog, { width: '640px', maxWidth: '96vw' })
      .afterClosed().subscribe(() => this.loadStock());
  }

  onAction(action: string) {
    this.selectedAction = action;
    if (action === 'STORE.MANAGE') {
      this.loadStock();
    }
    if (action === 'STORE.USED') {
      this.loadMovements();
    }
  }

  // ---------------------------------------------------------------
  // USED - what was bought and what was used over a period
  // ---------------------------------------------------------------

  /** yyyy-MM-dd, both ends included. Defaults to this month so far. */
  fromDate = toIsoDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  toDate = toIsoDate(new Date());
  movements: any[] = [];
  movementPage = 0;
  movementSize = 10;
  movementTotalPages = 0;
  movementTotalElements = 0;
  movementSearch = '';
  private movementSearchTimer?: ReturnType<typeof setTimeout>;

  loadMovements() {
    const params: PageableParam = {
      page: this.movementPage,
      size: this.movementSize,
      searchParam: this.movementSearch || undefined,
      fromDate: this.fromDate,
      toDate: this.toDate,
    };
    this.barService.findStockMovementPage(params).subscribe({
      next: (res) => {
        this.movements = res.data ?? [];
        this.movementTotalPages = res.totalPages ?? 0;
        this.movementTotalElements = res.totalElements ?? 0;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error loading stock movements:', err),
    });
  }

  onDateChange(which: 'from' | 'to', event: Event) {
    const value = (event.target as HTMLInputElement).value;
    if (!value) {
      return;
    }
    if (which === 'from') {
      this.fromDate = value;
    } else {
      this.toDate = value;
    }
    this.movementPage = 0;
    this.loadMovements();
  }

  /** Quick ranges: today, the last 7 days, this month. */
  setRange(range: 'TODAY' | 'WEEK' | 'MONTH') {
    const today = new Date();
    this.toDate = toIsoDate(today);
    if (range === 'TODAY') {
      this.fromDate = this.toDate;
    } else if (range === 'WEEK') {
      this.fromDate = toIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
    } else {
      this.fromDate = toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1));
    }
    this.movementPage = 0;
    this.loadMovements();
  }

  onMovementSearch(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    clearTimeout(this.movementSearchTimer);
    this.movementSearchTimer = setTimeout(() => {
      this.movementSearch = value.trim();
      this.movementPage = 0;
      this.loadMovements();
    }, 300);
  }

  changeMovementPage(page: number) {
    if (page < 0 || page >= this.movementTotalPages) {
      return;
    }
    this.movementPage = page;
    this.loadMovements();
  }

  /** A unit count shown as packs + loose, the way the Store tab shows stock. */
  asPacks(units: number, row: any) {
    return new StockPacksPipe().transform({ stockQuantity: units, unit: row.unit, packUnit: row.packUnit, unitsPerPack: row.unitsPerPack, unitLadder: row.unitLadder });
  }

  get movementTotals() {
    return this.movements.reduce(
      (t, m) => ({
        purchasedCost: t.purchasedCost + (m.purchasedCost ?? 0),
        usedValue: t.usedValue + (m.usedUnits ?? 0) * (m.price ?? 0),
      }),
      { purchasedCost: 0, usedValue: 0 },
    );
  }

  /**
   * Every counted product, loaded once and folded by group: drinks, food,
   * shisha, pool, juice, and the store's own measures (Mchele, Nyama ya
   * kuku - the malighafi a dish is made from). A group opens on a click;
   * a search opens every group that has a match (owner, 2026-11-12).
   */
  allProducts: BarServiceEntity[] = [];
  loaded = false;
  groups: StoreGroup[] = [];
  private openGroups = new Set<string>();

  /** Matched against name, code and description, as on the Services page. */
  searchTerm = '';
  private searchTimer?: ReturnType<typeof setTimeout>;

  /**
   * What each stock item can still make (owner, 2026-11-19): by stock item
   * uid, the dishes drawing on it and how much one sale takes, in its
   * smallest measure. Rice 10 kg feeds Wali and Pilau alike.
   */
  private uses = new Map<string, { name: string; per: number }[]>();

  private loadUses() {
    this.barService.findBarServiceList().subscribe({
      next: (res) => {
        const out = new Map<string, { name: string; per: number }[]>();
        const add = (uid: string | null | undefined, name: string, per: number) => {
          if (!uid || !(per > 0)) return;
          out.set(uid, [...(out.get(uid) ?? []), { name, per }]);
        };
        for (const d of (res?.data ?? []) as any[]) {
          if (d.kind === 'STOCK_ITEM' || !d.stockSourceUid) continue;
          const name = d.serviceName ?? '';
          add(d.stockSourceUid, name, Number(d.unitsPerSale ?? 1));
          let extras: any[] = [];
          try { extras = d.extraIngredients ? JSON.parse(d.extraIngredients) : []; } catch { extras = []; }
          for (const i of Array.isArray(extras) ? extras : []) {
            if (i?.uid && i.uid !== d.stockSourceUid) add(i.uid, name, Number(i.units ?? 0));
          }
        }
        for (const l of out.values()) l.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
        this.uses = out;
        this.cdr.markForCheck();
      },
      error: () => {
        // The store still shows, without the counts.
      },
    });
  }

  /** "Wali 40 · Pilau 33": what this item (and pieces cut from it) can still make. */
  canMakeText(p: BarServiceEntity): string {
    const parts: string[] = [];
    for (const x of [p, ...this.piecesOf(p)]) {
      const have = x.stockQuantity ?? 0;
      for (const u of this.uses.get(x.uid ?? '') ?? []) {
        parts.push(`${u.name} ${have > 0 ? Math.floor(have / u.per) : 0}`);
      }
    }
    return parts.join(' · ');
  }

  loadStock(then?: () => void) {
    this.loadUses();
    const params: PageableParam = { page: 0, size: 1000, filter: 'COUNTED' };
    forkJoin({
      page: this.barService.findBarServicePage(params),
      groups: this.catalog.groups(true).pipe(catchError(() => of(null))),
      // Only those who may bring a malighafi in are asked (SAVE_SERVICE / SAVE_STORE).
      raws: this.canAddRaw ? this.cuts.catalog(true).pipe(catchError(() => of(null))) : of(null),
    }).subscribe({
      next: ({ page, groups, raws }) => {
        this.allProducts = page.data ?? [];
        const kundi = new Map<string, string>();
        for (const g of (groups?.data ?? []) as any[]) {
          const base = `${g.baseCategory ?? ''}`.toUpperCase();
          if (g.isActive !== false && base && !kundi.has(base)) kundi.set(base, `${g.name}`);
        }
        if (kundi.size) this.kundi = kundi;
        // One already in the store by the same name is not waiting.
        const have = new Set(this.allProducts.filter((p) => p.kind === 'STOCK_ITEM').map((p) => (p.serviceName ?? '').trim().toLowerCase()));
        this.waiting = ((raws?.data ?? []) as any[])
          .filter((m) => m.added !== true && !have.has(`${m.name ?? ''}`.trim().toLowerCase()));
        this.loaded = true;
        this.regroup();
        then?.();
      },
      error: (err) => {
        console.error('Error loading store:', err);
      },
    });
  }

  /**
   * Pieces cut from each raw item (Portion, Mshikaki of the Nyama), by the
   * raw item's uid. A piece is not a line of its own: it shows inside its
   * raw item - one Nyama, not three (owner, 2026-11-16).
   */
  piecesBy = new Map<string, BarServiceEntity[]>();

  piecesOf(p: BarServiceEntity): BarServiceEntity[] {
    return this.piecesBy.get(p.uid ?? '') ?? [];
  }

  /** "Portion" for "Portion (Nyama ya Ng'ombe)". */
  pieceLabel(p: BarServiceEntity): string {
    const u = (p.unit ?? '').trim();
    if (u) return u;
    const name = p.serviceName ?? '';
    const i = name.indexOf(' (');
    return i > 0 ? name.substring(0, i) : name;
  }

  piecesText(p: BarServiceEntity): string {
    return this.piecesOf(p).map((x) => `${this.pieceLabel(x)} ${x.stockQuantity ?? 0}`).join(' · ');
  }

  /** The products shown as lines: every counted one except cut pieces. */
  get mainProducts(): BarServiceEntity[] {
    return this.allProducts.filter((p) => !p.cutFromUid);
  }

  private regroup() {
    this.piecesBy = new Map();
    for (const p of this.allProducts) {
      if (p.cutFromUid) this.piecesBy.set(p.cutFromUid, [...(this.piecesBy.get(p.cutFromUid) ?? []), p]);
    }
    const words = this.searchTerm.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (p: BarServiceEntity) => {
      const hay = [p.serviceName, p.serviceCode, p.description].join(' ').toLowerCase();
      return words.every((w) => hay.includes(w));
    };
    const shown = this.mainProducts.filter((p) => matches(p) || this.piecesOf(p).some(matches));
    const by = new Map<string, BarServiceEntity[]>();
    for (const p of shown) {
      const key = p.kind === 'STOCK_ITEM' ? 'STOCK' : (p.category || 'DRINK');
      by.set(key, [...(by.get(key) ?? []), p]);
    }
    // The waiting malighafi keep the Malighafi group on show (not while searching).
    if (this.waiting.length && !words.length && !by.has('STOCK')) by.set('STOCK', []);
    // Makundi order first, then the fixed one; Malighafi always last (owner, 2026-12-07).
    const order = [...this.kundi.keys(), 'DRINK', 'JUICE', 'FOOD', 'SHISHA', 'POOL'];
    const rank = (k: string) => (k === 'STOCK' ? 1000 : order.indexOf(k) < 0 ? 99 : order.indexOf(k));
    this.groups = [...by.entries()]
      .sort((x, y) => rank(x[0]) - rank(y[0]))
      .map(([key, items]) => ({
        key,
        name: this.groupName(key),
        icon: GROUP_ICONS[key] ?? 'local_bar',
        items,
        value: items.reduce((sum, p) => sum + this.stockValue(p) + this.piecesOf(p).reduce((a, x) => a + this.stockValue(x), 0), 0),
        out: items.filter((p) => this.stockState(p) === 'OUT').length,
        low: items.filter((p) => this.stockState(p) === 'LOW').length,
      }));
    this.cdr.detectChanges();
  }

  private groupName(key: string): string {
    const own = this.kundi.get(key);
    if (own) return own;
    const en = this.translate.getCurrentLang() === 'en';
    const names: Record<string, [string, string]> = {
      DRINK: ['Vinywaji', 'Drinks'],
      FOOD: ['Chakula', 'Food'],
      SHISHA: ['Shisha', 'Shisha'],
      POOL: ['Pool table', 'Pool table'],
      JUICE: ['Fresh Juice', 'Fresh Juice'],
      STOCK: ['Malighafi', 'Ingredients'],
    };
    const n = names[key] ?? [key, key];
    return en ? n[1] : n[0];
  }

  isOpen(key: string): boolean {
    return !!this.searchTerm || this.openGroups.has(key);
  }

  toggleGroup(key: string) {
    if (this.openGroups.has(key)) {
      this.openGroups.delete(key);
    } else {
      this.openGroups.add(key);
    }
    this.cdr.detectChanges();
  }

  get totalStockValue(): number {
    return this.allProducts.reduce((sum, p) => sum + this.stockValue(p), 0);
  }

  onSearch(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.searchTerm = value.trim();
      this.regroup();
    }, 200);
  }

  clearSearch(input: HTMLInputElement) {
    input.value = '';
    clearTimeout(this.searchTimer);
    this.searchTerm = '';
    this.regroup();
  }

  stockState(product: BarServiceEntity): StockState {
    if (!product.trackStock) {
      return 'NOT_COUNTED';
    }
    const pieces = this.piecesOf(product).reduce((a, x) => a + Math.max(x.stockQuantity ?? 0, 0), 0);
    if ((product.stockQuantity ?? 0) + pieces <= 0) {
      return 'OUT';
    }
    return product.lowStock ? 'LOW' : 'OK';
  }

  /** What the units on hand cost to buy: buying price is per pack. */
  stockValue(product: BarServiceEntity): number {
    const perPack = product.unitsPerPack || 1;
    return ((product.stockQuantity ?? 0) * (product.buyingPrice ?? 0)) / perPack;
  }

  onAddStock(product: BarServiceEntity) {
    const hasPack = !!product.packUnit && (product.unitsPerPack ?? 1) > 1;
    const pack = hasPack ? this.translate.instant(unitKey(product.packUnit!)) : '';
    const fields: FormField[] = [];
    if (hasPack) {
      fields.push({
        name: 'packs',
        type: 'number',
        label: this.translate.instant('STOCK_FORM.PACKS', { pack }),
        placeholder: this.translate.instant('STOCK_FORM.PACKS_PH', { pack, units: product.unitsPerPack }),
      });
    }
    fields.push(
      {
        name: 'looseUnits',
        type: 'number',
        label: hasPack ? 'STOCK_FORM.LOOSE' : 'STOCK_FORM.UNITS',
        placeholder: hasPack ? 'STOCK_FORM.LOOSE_PH' : 'STOCK_FORM.UNITS',
      },
      {
        name: 'packPrice',
        type: 'number',
        label: hasPack ? this.translate.instant('STOCK_FORM.PACK_PRICE', { pack }) : 'STOCK_FORM.UNIT_PRICE',
        placeholder: 'STOCK_FORM.PRICE_PH',
        required: true,
      },
      {
        name: 'supplier',
        type: 'text',
        label: 'STOCK_FORM.SUPPLIER',
        placeholder: 'STOCK_FORM.SUPPLIER_PH',
        required: true,
      },
      {
        name: 'note',
        type: 'textarea',
        label: 'STOCK_FORM.NOTE',
        placeholder: 'STOCK_FORM.OPTIONAL',
      },
    );

    const dialogRef = this.dialog.open(DialogComponent, {
      width: '720px',
      maxWidth: '95vw',
      autoFocus: false,
      data: {
        formTitle: this.translate.instant('STOCK_FORM.TITLE', { name: product.serviceName }),
        fields,
        // Last delivery's price as the starting point - usually unchanged.
        formData: { packPrice: product.buyingPrice },
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (!result) {
        return;
      }
      const dto: StockReceiptDTO = {
        barServiceUID: product.uid!,
        packs: hasPack ? Number(result.packs) || 0 : 0,
        looseUnits: Number(result.looseUnits) || 0,
        packPrice: result.packPrice === '' || result.packPrice == null ? undefined : Number(result.packPrice),
        supplier: result.supplier,
        note: result.note,
      };
      if ((dto.packs ?? 0) <= 0 && (dto.looseUnits ?? 0) <= 0) {
        this.alert.show('error', this.translate.instant('STOCK_FORM.NOTHING_ENTERED'));
        return;
      }
      this.barService.addStock(dto).subscribe({
        next: (res) => {
          if (!res?.data) {
            return;
          }
          this.alert.show('success', this.translate.instant('STOCK_FORM.SAVED', { name: product.serviceName }));
          this.loadStock();
        },
        error: (err) => console.error('Error adding stock:', err),
      });
    });
  }

  onAdjust(product: BarServiceEntity) {
    const dialogRef = this.dialog.open(StockAdjustDialogComponent, {
      width: '620px',
      maxWidth: '95vw',
      autoFocus: false,
      data: product,
    });
    dialogRef.afterClosed().subscribe((result?: StockAdjustResult) => {
      if (!result) {
        return;
      }
      this.barService.adjustStock({ barServiceUID: product.uid!, ...result }).subscribe({
        next: (res) => {
          if (res?.data) {
            this.alert.show('success', this.translate.instant('STOCK_ADJUST.SAVED', { name: product.serviceName }));
            this.loadStock();
          }
        },
        error: (err) => console.error('Error adjusting stock:', err),
      });
    });
  }

  /** Gawa kwa store: the item's stock over the stores; the rest stays in Main Store (owner, 2026-12-05). */
  onSplit(product: BarServiceEntity) {
    this.dialog.open(StockSplitDialog, { width: '560px', maxWidth: '95vw', autoFocus: false, data: product });
  }

  onHistory(product: BarServiceEntity) {
    this.dialog.open(StockHistoryDialogComponent, {
      width: '900px',
      maxWidth: '95vw',
      data: product,
    });
  }
}

interface StoreGroup {
  key: string;
  name: string;
  icon: string;
  items: BarServiceEntity[];
  value: number;
  out: number;
  low: number;
}

const GROUP_ICONS: Record<string, string> = {
  DRINK: 'local_bar',
  FOOD: 'restaurant',
  SHISHA: 'smoking_rooms',
  POOL: 'sports_baseball',
  JUICE: 'blender',
  STOCK: 'inventory_2',
};

/** Local calendar date as yyyy-MM-dd (toISOString would shift it to UTC). */
function toIsoDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

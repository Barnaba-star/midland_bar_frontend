import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Inject, OnInit, ViewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { SellableItems } from '../../../services/sellable-items';
import { StockPacksPipe } from '../../../pipes/stock-packs.pipe';
import { CategoryIconPipe } from '../../../pipes/product-category.pipe';
import { AreaStore } from '../../../../pos/areas/area-store';

/** What the dialog hands back: one service and how many of it. */
export interface SaleItemResult {
  service: any;
  quantity: number;
  /** A drink at Staff Sell: how the customer wants it, for the supervisor to have ready. */
  serving?: 'COLD' | 'WARM' | null;
  /** A change (Badilisho): how many of the old item go back. */
  returnQuantity?: number;
}

/**
 * Adding to a bill, made for a touch screen: tap the first letter (C), tap
 * the drink (Castle Lite), say how many. Typing a name still works. The
 * seller is whoever is logged in, so there is no staff to choose.
 */
@Component({
  selector: 'app-sale-item-dialog-component',
  imports: [CategoryIconPipe, FormsModule, MatIconModule, DecimalPipe, TranslatePipe, StockPacksPipe],
  templateUrl: './sale-item-dialog-component.html',
  styleUrl: './sale-item-dialog-component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaleItemDialogComponent implements OnInit, AfterViewInit {
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('quantityInput') quantityInput?: ElementRef<HTMLInputElement>;

  services: any[] = [];
  loading = true;
  search = '';
  /** The letter tapped in the A-Z grid; its services are listed. */
  letter: string | null = null;
  selected: any = null;
  /** A touch screen: no auto-focus on text boxes, which would pop the on-screen keyboard up. */
  private readonly touch = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  readonly letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...'0123456789', '#'];
  quantity = 1;
  /** A change: how many of the old item go back (all of them unless said). */
  returnQty = 1;
  /** Cold or warm, when asked (Staff Sell) and the item is a drink; null = not said. */
  serving: 'COLD' | 'WARM' | null = null;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: {
      billCode?: string;
      /** The bill's area (VIP...): items show at that area's price. */
      areaUid?: string | null;
      areaName?: string | null;
      askServing?: boolean;
      preselect?: any;
      /** Staff Sell, a change: the item going back and how many are on the bill. */
      exchange?: { name: string; max: number };
    },
    private dialogRef: MatDialogRef<SaleItemDialogComponent, SaleItemResult>,
    private sellable: SellableItems,
    private cdr: ChangeDetectorRef,
    private areas: AreaStore,
  ) {}

  /** What one of [s] costs on this bill: its area's price, else its own. */
  priceOf(s: any): number {
    return this.areas.priceOf(s?.uid, s?.price, this.data?.areaUid);
  }

  ngOnInit(): void {
    // A change sends the whole line back unless the waiter says fewer.
    this.returnQty = this.data?.exchange?.max ?? 1;
    // Already found (Staff Sell's drink search): straight to "how many".
    if (this.data?.preselect) {
      this.selected = this.data.preselect;
    }
    // The list already in memory shows at once; a fresh copy (prices, stock)
    // replaces it behind the scenes.
    const known = this.sellable.current();
    if (known) {
      this.services = known;
      this.loading = false;
    }
    this.sellable.refresh().subscribe({
      next: (items) => {
        this.services = items;
        this.loading = false;
        // The chosen one with its fresh price and stock.
        if (this.selected) {
          this.selected = items.find((i) => i.uid === this.selected.uid) ?? this.selected;
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  ngAfterViewInit(): void {
    if (!this.touch) {
      setTimeout(() => this.searchInput?.nativeElement.focus());
    }
  }

  /**
   * Every grid key a name falls under: the first character of each of its
   * words - "7UP Cola Kubwa 2L" is under 7 and C, so a waiter finds it by
   * tapping C (owner, 2026-12-04). Size words (Kubwa/Kati/Ndogo) and volumes
   * (2L, 500ml) are left out, or K and the digits would hold every drink.
   */
  private keysOf(service: any): Set<string> {
    const keys = new Set<string>();
    const words = String(service?.serviceName ?? '').toUpperCase().replace(/[()\[\],\/+&-]/g, ' ').split(/\s+/).filter(Boolean);
    words.forEach((w, i) => {
      if (i > 0 && (/^(KUBWA|KATI|NDOGO)$/.test(w) || /^\d+([.,]\d+)?(ML|L|CL|LTR|LITRE|LITA|G|KG)?$/.test(w))) {
        return;
      }
      const c = w.charAt(0);
      keys.add(/[A-Z0-9]/.test(c) ? c : '#');
    });
    return keys;
  }

  /** The key its name starts with - those come first under a key. */
  private firstKey(service: any): string {
    const c = String(service?.serviceName ?? '').trim().charAt(0).toUpperCase();
    return /[A-Z0-9]/.test(c) ? c : '#';
  }

  /** How many services sit under each letter - empty letters are greyed out. */
  get letterCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const s of this.services) {
      for (const k of this.keysOf(s)) {
        counts[k] = (counts[k] || 0) + 1;
      }
    }
    return counts;
  }

  pickLetter(letter: string): void {
    this.letter = letter;
    this.search = '';
    this.cdr.detectChanges();
  }

  backToLetters(): void {
    this.letter = null;
    this.search = '';
    this.cdr.detectChanges();
  }

  /**
   * Names starting with what was typed come first - "C" brings Castle Lite,
   * Coca Cola... - then any other name or code containing it, so "lager"
   * still finds Kilimanjaro Lager, then those whose description or category
   * holds every word typed - the flavours live in the description, so
   * "tamu ndimu" finds the sweet lime ones.
   */
  get matches(): any[] {
    const term = this.search.trim().toLowerCase();
    if (!term) {
      // A tapped letter: every service under it, A to Z.
      if (!this.letter) {
        return [];
      }
      return this.services
        .filter((s) => this.keysOf(s).has(this.letter!))
        .sort((a, b) => (Number(this.firstKey(b) === this.letter) - Number(this.firstKey(a) === this.letter))
          || String(a.serviceName).localeCompare(String(b.serviceName)));
    }
    const words = term.split(/\s+/).filter(Boolean);
    const starts: any[] = [];
    const contains: any[] = [];
    const described: any[] = [];
    for (const s of this.services) {
      const name = (s.serviceName ?? '').toLowerCase();
      const code = (s.serviceCode ?? '').toLowerCase();
      if (name.startsWith(term) || code.startsWith(term)) {
        starts.push(s);
      } else if (name.includes(term) || code.includes(term)) {
        contains.push(s);
      } else {
        const text = `${name} ${code} ${(s.description ?? '').toLowerCase()} ${(s.category ?? '').toLowerCase()}`;
        if (words.every((w) => text.includes(w))) {
          described.push(s);
        }
      }
    }
    return [...starts, ...contains, ...described].slice(0, 20);
  }

  choose(service: any): void {
    this.selected = service;
    this.quantity = 1;
    this.serving = null;
    this.cdr.detectChanges();
    if (!this.touch) {
      setTimeout(() => this.quantityInput?.nativeElement.select());
    }
  }

  changeService(): void {
    this.selected = null;
    this.cdr.detectChanges();
    if (!this.touch) {
      setTimeout(() => this.searchInput?.nativeElement.focus());
    }
  }

  /** Staff Sell, a drink: ask whether the customer wants it cold or warm. */
  get asksServing(): boolean {
    return !!this.data?.askServing && !!this.selected && !['FOOD', 'SHISHA', 'POOL', 'JUICE'].includes(this.selected.category);
  }

  /** Tap the chosen one again to take it back. */
  setServing(v: 'COLD' | 'WARM'): void {
    this.serving = this.serving === v ? null : v;
  }

  stepBack(by: number): void {
    const max = this.data?.exchange?.max ?? 1;
    this.returnQty = Math.min(max, Math.max(1, (Number(this.returnQty) || 0) + by));
  }

  get validReturn(): boolean {
    if (!this.data?.exchange) {
      return true;
    }
    const q = Number(this.returnQty);
    return Number.isInteger(q) && q >= 1 && q <= this.data.exchange.max;
  }

  step(by: number): void {
    this.quantity = Math.max(1, (Number(this.quantity) || 0) + by);
  }

  /** Enter in the search box takes the first match. */
  onSearchEnter(): void {
    const first = this.matches[0];
    if (first) {
      this.choose(first);
    }
  }

  get total(): number {
    return (this.selected ? this.priceOf(this.selected) : 0) * (Number(this.quantity) || 0);
  }

  get validQuantity(): boolean {
    const q = Number(this.quantity);
    return Number.isInteger(q) && q >= 1;
  }

  /**
   * How many of a service can still be sold, or null when it is not counted:
   * its own stock, or - for a mshikaki made from beef - the beef on hand
   * divided by what one sale takes.
   */
  available(service: any): number | null {
    if (service?.stockSourceUid) {
      const perSale = service.unitsPerSale || 1;
      return Math.floor((service.sourceStockQuantity ?? 0) / perSale);
    }
    return service?.trackStock ? (service.stockQuantity ?? 0) : null;
  }

  /** Counted and asking for more than is on hand. */
  get overStock(): boolean {
    const left = this.available(this.selected);
    return left !== null && Number(this.quantity) > left;
  }

  confirm(): void {
    if (!this.selected || !this.validQuantity || this.overStock || !this.validReturn) {
      return;
    }
    this.dialogRef.close({
      service: this.selected,
      quantity: Number(this.quantity),
      serving: this.asksServing ? this.serving : null,
      ...(this.data?.exchange ? { returnQuantity: Number(this.returnQty) } : {}),
    });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}

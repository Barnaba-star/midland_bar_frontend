import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Authentication } from '../../Utils/services/authentication';
import { ConfirmDeleteDialogComponent } from '../../Utils/component/dialogs/confirm-delete-dialog-component/confirm-delete-dialog-component';
import { CatalogCutPiece, CatalogItem, CatalogRung, CatalogService, RecipePart, kipimoMeasures, kipimoSummary } from './catalog-service';

/**
 * Settings > Vinywaji (owner, 2026-11-14): the main office describes each
 * drink once - name, flavour, size, bottles to a crate, barcodes. Branches
 * then tick the ones they sell (POS > Setting > Huduma) and add only their
 * own prices.
 *
 * Vipimo too (owner, 2026-11-14): meat, rice - bought by the kilo and either
 * cut and counted (Mshikaki, Portion, Pande) or on a fixed ladder. Same list,
 * own tab.
 *
 * Mapishi (owner, 2026-11-15): a dish made from vipimo - which ones and how
 * much of each per sale - written once here; a branch only adds its price.
 */
@Component({
  selector: 'app-catalog-setting',
  imports: [CommonModule, FormsModule, MatIconModule, TranslatePipe],
  templateUrl: './catalog-setting.html',
  styleUrl: './catalog-setting.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogSetting implements OnInit {
  readonly items = signal<CatalogItem[]>([]);
  readonly loading = signal(false);
  readonly search = signal('');
  readonly form = signal<CatalogItem | null>(null);
  readonly saving = signal(false);
  readonly error = signal('');
  /** Vinywaji (drinks and juice) or Vipimo (stock items) - one tab at a time. */
  readonly view = signal<'DRINKS' | 'VIPIMO' | 'MAPISHI'>('DRINKS');

  /** ROOT, DIRECTOR and ADMIN keep the list; STAFF only reads it. */
  readonly canEdit: boolean;

  readonly drinkCount = computed(() => this.items().filter((c) => this.tab(c) === 'DRINKS').length);
  readonly kipimoCount = computed(() => this.items().filter((c) => c.category === 'KIPIMO').length);
  readonly dishCount = computed(() => this.items().filter((c) => c.category === 'MAPISHI').length);
  /** The vipimo a dish can be made from. */
  readonly vipimo = computed(() => this.items().filter((c) => c.category === 'KIPIMO'));

  readonly shown = computed(() => {
    const q = this.search().trim().toLowerCase();
    const list = this.items().filter((c) => this.tab(c) === this.view());
    if (!q) return list;
    return list.filter((c) =>
      [c.name, c.flavour, c.size, c.barcode, c.packBarcode, c.qrCode].some((v) => (v || '').toLowerCase().includes(q)));
  });

  constructor(
    private catalog: CatalogService,
    private dialog: MatDialog,
    private translate: TranslateService,
    auth: Authentication,
  ) {
    // Its own tick in Settings > Role (owner, 2026-11-20).
    this.canEdit = auth.canSee('BTN_CATALOG_EDIT', () => ['ROOT', 'DIRECTOR', 'ADMIN'].some((r) => auth.hasRole(r)));
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.catalog.items().subscribe({
      next: (r) => { this.items.set(r.data || []); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  private tab(c: CatalogItem): 'DRINKS' | 'VIPIMO' | 'MAPISHI' {
    return c.category === 'KIPIMO' ? 'VIPIMO' : c.category === 'MAPISHI' ? 'MAPISHI' : 'DRINKS';
  }

  label(c: CatalogItem): string {
    return [c.name, c.flavour, c.size].filter((v) => !!v).join(' ');
  }

  packText(c: CatalogItem): string {
    if (c.category === 'KIPIMO') return kipimoSummary(c, this.translate.instant('CATALOG.CUT_WORD'));
    if (c.category === 'MAPISHI') return this.recipeText(c);
    return c.packUnit ? `${c.unitsPerPack} ${c.unit || ''} / ${c.packUnit}` : (c.unit || '');
  }

  add(): void {
    this.error.set('');
    if (this.view() === 'VIPIMO') {
      this.form.set(this.asKipimo({ name: '', flavour: '', size: '', barcode: '', packBarcode: '', qrCode: '' }));
      return;
    }
    if (this.view() === 'MAPISHI') {
      this.form.set(this.asDish({ name: '', flavour: '', size: '', barcode: '', packBarcode: '', qrCode: '' }));
      return;
    }
    this.form.set({ name: '', flavour: '', size: '', category: 'DRINK', unit: 'Chupa', packUnit: 'Kreti', unitsPerPack: 24, barcode: '', packBarcode: '', qrCode: '' });
  }

  edit(c: CatalogItem): void {
    this.error.set('');
    if (c.category === 'MAPISHI') {
      this.form.set(this.asDish({ ...c, recipe: (c.recipe || []).map((p) => ({ ...p })) }));
      return;
    }
    if (c.category !== 'KIPIMO') {
      this.form.set({ ...c });
      return;
    }
    this.form.set(this.asKipimo({ ...c, ladder: (c.ladder || []).map((r) => ({ ...r })), cutPieces: (c.cutPieces || []).map((p) => ({ ...p })) }));
  }

  /** A Kipimo starts as kukata na kuhesabu, by the kilo, with one empty piece and one empty rung. */
  private asKipimo(f: CatalogItem): CatalogItem {
    return {
      ...f,
      category: 'KIPIMO',
      method: f.method || 'CUT',
      unit: f.method === 'LADDER' ? f.unit : (f.unit && f.unit !== 'Chupa' ? f.unit : 'Kilo'),
      packUnit: null,
      unitsPerPack: 1,
      cutPieces: f.cutPieces?.length ? f.cutPieces : [{ name: '', min: null, max: null }],
      ladder: f.ladder?.length ? f.ladder : [{ name: '', per: 1 }],
    };
  }

  /** A dish starts sold by the plate, with one empty kipimo to choose. */
  private asDish(f: CatalogItem): CatalogItem {
    return {
      ...f,
      category: 'MAPISHI',
      method: null,
      unit: f.unit && f.unit !== 'Chupa' ? f.unit : 'Sahani',
      packUnit: null,
      unitsPerPack: 1,
      packBarcode: null,
      recipe: f.recipe?.length ? f.recipe : [{ kipimoUid: '', unit: '', count: 1 }],
    };
  }

  /** "3 x Mshikaki (Nyama) + 1 x Sahani (Mchele)". */
  recipeText(c: CatalogItem): string {
    return (c.recipe || []).map((p) => {
      const k = this.items().find((x) => x.uid === p.kipimoUid);
      return `${p.count} x ${p.unit} (${k ? this.label(k) : '?'})`;
    }).join(' + ');
  }

  measures(kipimoUid: string): string[] {
    const k = this.items().find((x) => x.uid === kipimoUid);
    return k ? kipimoMeasures(k) : [];
  }

  patchPart(i: number, field: keyof RecipePart, value: any): void {
    const f = this.form();
    if (!f) return;
    const recipe = (f.recipe || []).map((p, j) => {
      if (j !== i) return p;
      if (field === 'kipimoUid') return { ...p, kipimoUid: value, unit: this.measures(value)[0] || '' };
      return { ...p, [field]: field === 'count' ? this.num(value) : value };
    });
    this.form.set({ ...f, recipe });
  }

  addPart(): void {
    const f = this.form();
    if (f) this.form.set({ ...f, recipe: [...(f.recipe || []), { kipimoUid: '', unit: '', count: 1 }] });
  }

  removePart(i: number): void {
    const f = this.form();
    if (f) this.form.set({ ...f, recipe: (f.recipe || []).filter((_, j) => j !== i) });
  }

  /** Changing the kundi: into Kipimo gets its fields; back to a drink gets bottle/crate again. */
  setCategory(value: string): void {
    const f = this.form();
    if (!f) return;
    if (value === 'MAPISHI') {
      this.form.set(this.asDish({ ...f, unit: null }));
    } else if (f.category === 'MAPISHI') {
      this.form.set(value === 'KIPIMO' ? this.asKipimo({ ...f, recipe: null, unit: null }) : { ...f, category: value, recipe: null, unit: 'Chupa', packUnit: 'Kreti', unitsPerPack: 24 });
    } else if (value === 'KIPIMO') {
      this.form.set(this.asKipimo({ ...f, unit: null }));
    } else if (f.category === 'KIPIMO') {
      this.form.set({ ...f, category: value, method: null, unit: 'Chupa', packUnit: 'Kreti', unitsPerPack: 24 });
    } else {
      this.patch('category', value);
    }
  }

  patchPiece(i: number, field: keyof CatalogCutPiece, value: any): void {
    const f = this.form();
    if (!f) return;
    const pieces = (f.cutPieces || []).map((p, j) => (j === i ? { ...p, [field]: field === 'name' ? value : this.num(value) } : p));
    this.form.set({ ...f, cutPieces: pieces });
  }

  addPiece(): void {
    const f = this.form();
    if (f) this.form.set({ ...f, cutPieces: [...(f.cutPieces || []), { name: '', min: null, max: null }] });
  }

  removePiece(i: number): void {
    const f = this.form();
    if (f) this.form.set({ ...f, cutPieces: (f.cutPieces || []).filter((_, j) => j !== i) });
  }

  patchRung(i: number, field: keyof CatalogRung, value: any): void {
    const f = this.form();
    if (!f) return;
    const ladder = (f.ladder || []).map((r, j) => (j === i ? { ...r, [field]: field === 'name' ? value : this.num(value) } : r));
    this.form.set({ ...f, ladder });
  }

  addRung(): void {
    const f = this.form();
    if (f) this.form.set({ ...f, ladder: [...(f.ladder || []), { name: '', per: 2 }] });
  }

  removeRung(i: number): void {
    const f = this.form();
    if (f) this.form.set({ ...f, ladder: (f.ladder || []).filter((_, j) => j !== i) });
  }

  private num(v: any): number | null {
    return v === '' || v === null || v === undefined ? null : Number(v);
  }

  /** The Kipimo's own body: only the fields of its method go up; the server checks it again. */
  private kipimoBody(f: CatalogItem): CatalogItem | string {
    const base: CatalogItem = { ...f, packUnit: null, unitsPerPack: 1, packBarcode: null };
    if (f.method === 'LADDER') {
      const ladder = (f.ladder || []).filter((r) => r.name?.trim()).map((r, i) => ({ name: r.name.trim(), per: i === 0 ? 1 : Number(r.per) || 0, base: null }));
      if (!ladder.length) return this.translate.instant('CATALOG.LADDER_REQUIRED');
      if (ladder.some((r, i) => i > 0 && r.per < 2)) return this.translate.instant('CATALOG.LADDER_PER_MIN');
      return { ...base, ladder, cutPieces: null };
    }
    const cutPieces = (f.cutPieces || []).filter((p) => p.name?.trim()).map((p) => ({ uid: null, name: p.name.trim(), min: p.min || null, max: p.max || null }));
    if (!cutPieces.length) return this.translate.instant('CATALOG.PIECES_REQUIRED');
    if (cutPieces.some((p) => p.min && p.max && p.min > p.max)) return this.translate.instant('CATALOG.PIECE_RANGE_BAD');
    return { ...base, method: 'CUT', unit: f.unit?.trim() || 'Kilo', cutPieces, ladder: null };
  }

  cancel(): void {
    this.form.set(null);
  }

  patch(field: keyof CatalogItem, value: any): void {
    const f = this.form();
    if (f) this.form.set({ ...f, [field]: value });
  }

  save(): void {
    const f = this.form();
    if (!f || this.saving()) return;
    if (!f.name?.trim()) {
      this.error.set(this.translate.instant('CATALOG.NAME_REQUIRED'));
      return;
    }
    let body: CatalogItem;
    if (f.category === 'KIPIMO') {
      const k = this.kipimoBody(f);
      if (typeof k === 'string') {
        this.error.set(k);
        return;
      }
      body = k;
    } else if (f.category === 'MAPISHI') {
      const recipe = (f.recipe || []).filter((p) => p.kipimoUid);
      if (!recipe.length) {
        this.error.set(this.translate.instant('CATALOG.RECIPE_REQUIRED'));
        return;
      }
      if (recipe.some((p) => !p.unit || !p.count || p.count < 1)) {
        this.error.set(this.translate.instant('CATALOG.RECIPE_AMOUNT'));
        return;
      }
      body = { ...f, packUnit: null, unitsPerPack: 1, packBarcode: null, recipe };
    } else {
      body = {
        ...f,
        packUnit: f.packUnit?.trim() || null,
        unitsPerPack: f.packUnit?.trim() ? Number(f.unitsPerPack) || null : 1,
      };
    }
    this.saving.set(true);
    this.catalog.save(body).subscribe({
      next: (r) => {
        this.saving.set(false);
        if (r.data) {
          this.form.set(null);
          this.load();
        } else {
          this.error.set(r.message || '');
        }
      },
      error: () => this.saving.set(false),
    });
  }

  remove(c: CatalogItem): void {
    this.dialog.open(ConfirmDeleteDialogComponent, {
      width: '450px',
      data: {
        title: this.translate.instant('CATALOG.DELETE_TITLE'),
        message: this.translate.instant('CATALOG.DELETE_TEXT'),
        item: { branchName: this.label(c), branchCode: '' },
      },
    }).afterClosed().subscribe((ok) => {
      if (ok && c.uid) this.catalog.remove(c.uid).subscribe(() => this.load());
    });
  }
}

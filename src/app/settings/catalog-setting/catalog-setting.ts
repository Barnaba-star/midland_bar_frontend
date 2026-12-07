import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Authentication } from '../../Utils/services/authentication';
import { ConfirmDeleteDialogComponent } from '../../Utils/component/dialogs/confirm-delete-dialog-component/confirm-delete-dialog-component';
import { CatalogCutPiece, CatalogGroup, CatalogItem, CatalogRung, CatalogScale, CatalogService, RecipePart, kipimoMeasures, kipimoSummary } from './catalog-service';

type View = 'HUDUMA' | 'MALIGHAFI' | 'VIPIMO' | 'MAPISHI' | 'MGAWANYO' | 'KUNDI';
const DRINK_BASES = ['DRINK', 'JUICE'];
const HUDUMA_BASES = ['DRINK', 'JUICE', 'FOOD', 'SHISHA', 'POOL'];

/** Mgawanyo being written: a malighafi, what it is bought by, what it splits into and where each goes. */
interface MgForm {
  kipimoUid: string;
  /** Typed (owner, 2026-12-03): Malighafi is now this form - name, maelezo, bought by, gives what. */
  name: string;
  flavour: string;
  unit: string;
  pieces: CatalogCutPiece[];
}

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
  /**
   * Huduma na Malighafi (owner, 2026-12-03): Huduma (in groups), Malighafi,
   * Vipimo (scales), Mapishi and Mgawanyo - one tab at a time.
   * Since 2026-12-07 in the order the work is done: Kipimo, Malighafi, Kundi
   * (its own list), Huduma, Mapishi - Kipimo opens first (as the app, 1.0.238).
   */
  readonly view = signal<View>('VIPIMO');
  readonly groups = signal<CatalogGroup[]>([]);
  readonly group = signal<string>('');
  readonly groupForm = signal<CatalogGroup | null>(null);
  readonly scales = signal<CatalogScale[]>([]);
  readonly scaleName = signal('');
  readonly scaleEdit = signal<CatalogScale | null>(null);
  readonly mg = signal<MgForm | null>(null);
  readonly bases = HUDUMA_BASES;

  /** ROOT, DIRECTOR and ADMIN keep the list; STAFF only reads it. */
  readonly canEdit: boolean;

  readonly hudumaCount = computed(() => this.items().filter((c) => this.tab(c) === 'HUDUMA').length);
  readonly kipimoCount = computed(() => this.items().filter((c) => c.category === 'KIPIMO').length);
  /** The malighafi that are cut (not a fixed ladder) - what Mgawanyo is about. */
  readonly cutMalighafi = computed(() => this.items().filter((c) => c.category === 'KIPIMO' && c.method !== 'LADDER'));
  readonly mgCount = computed(() => this.items().filter((c) => c.category === 'KIPIMO').length);
  /** The Huduma a piece can go to. */
  readonly huduma = computed(() => this.items().filter((c) => HUDUMA_BASES.includes(c.category || 'DRINK')));
  readonly currentGroup = computed(() => this.groups().find((g) => g.uid === this.group()) || null);
  readonly dishCount = computed(() => this.items().filter((c) => c.category === 'MAPISHI').length);
  /** The vipimo a dish can be made from. */
  readonly vipimo = computed(() => this.items().filter((c) => c.category === 'KIPIMO'));

  readonly shown = computed(() => {
    const q = this.search().trim().toLowerCase();
    const v = this.view() === 'MGAWANYO' ? 'MALIGHAFI' : this.view();
    let list = this.items().filter((c) => this.tab(c) === v);
    if (v === 'HUDUMA' && this.group()) list = list.filter((c) => this.groupOf(c) === this.group());
    if (!q) return list;
    return list.filter((c) =>
      [c.name, c.flavour, c.size, c.brand, c.drinkType, c.taste, c.barcode, c.packBarcode, c.qrCode].some((v) => (v || '').toLowerCase().includes(q)));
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

  /** "Pakia Excel" (owner, 2026-12-04): busy, and what the last upload did. */
  readonly importing = signal(false);
  readonly importNote = signal<string | null>(null);

  uploadExcel(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.importing()) {
      return;
    }
    this.importing.set(true);
    this.importNote.set(null);
    this.catalog.importExcel(file).subscribe({
      next: (res) => {
        this.importing.set(false);
        const r = res?.data;
        if (r) {
          this.importNote.set(this.translate.instant('CATALOG.IMPORT_DONE', { added: r.added, skipped: r.skipped, rows: r.rows }));
          this.load();
        }
      },
      error: () => this.importing.set(false),
    });
  }

  ngOnInit(): void {
    this.load();
    this.loadGroups();
    this.loadScales();
  }

  loadGroups(): void {
    this.catalog.groups().subscribe({
      next: (r) => {
        this.groups.set(r.data || []);
        if (!this.group() || !this.groups().some((g) => g.uid === this.group())) this.group.set(this.groups()[0]?.uid || '');
      },
    });
  }

  loadScales(): void {
    this.catalog.scales().subscribe({ next: (r) => this.scales.set(r.data || []) });
  }

  /** The group a Huduma shows in: its own, else the first group of its kind. */
  groupOf(c: CatalogItem): string {
    if (c.groupUid && this.groups().some((g) => g.uid === c.groupUid)) return c.groupUid;
    return this.groups().find((g) => g.baseCategory === (c.category || 'DRINK'))?.uid || '';
  }

  groupCount(uid: string): number {
    return this.items().filter((c) => this.tab(c) === 'HUDUMA' && this.groupOf(c) === uid).length;
  }

  groupName(uid: string | null | undefined): string {
    return this.groups().find((g) => g.uid === uid)?.name || '';
  }

  baseLabel(b: string): string {
    return this.translate.instant('CATALOG.BASE_' + b);
  }

  setView(v: View): void {
    this.view.set(v);
    this.form.set(null);
    this.mg.set(null);
    this.groupForm.set(null);
  }

  // ------------------------------------------------------------ groups

  newGroup(): void {
    this.error.set('');
    this.groupForm.set({ name: '', baseCategory: 'FOOD' });
  }

  editGroup(from?: CatalogGroup): void {
    const g = from || this.currentGroup();
    if (g) {
      this.error.set('');
      this.groupForm.set({ ...g });
    }
  }

  patchGroup(field: keyof CatalogGroup, value: any): void {
    const g = this.groupForm();
    if (g) this.groupForm.set({ ...g, [field]: value });
  }

  saveGroup(): void {
    const g = this.groupForm();
    if (!g || this.saving()) return;
    this.saving.set(true);
    this.catalog.saveGroup(g).subscribe({
      next: (r) => {
        this.saving.set(false);
        if (r.data) {
          this.groupForm.set(null);
          this.group.set(r.data.uid || '');
          this.loadGroups();
        } else this.error.set(r.message || '');
      },
      error: () => this.saving.set(false),
    });
  }

  removeGroup(from?: CatalogGroup): void {
    const g = from || this.currentGroup();
    if (!g?.uid) return;
    this.dialog.open(ConfirmDeleteDialogComponent, {
      width: '450px',
      data: { title: 'Futa kundi', message: 'Kundi hili litafutwa.', item: { branchName: g.name, branchCode: '' } },
    }).afterClosed().subscribe((ok) => {
      if (!ok || !g.uid) return;
      this.catalog.removeGroup(g.uid).subscribe((r) => {
        if (r.data) {
          if (this.group() === g.uid) this.group.set('');
          this.loadGroups();
        } else this.error.set(r.message || '');
      });
    });
  }

  /** Kundi tab (owner, 2026-12-07): tapping a kundi opens Huduma on it. */
  openGroup(g: CatalogGroup): void {
    this.group.set(g.uid || '');
    this.setView('HUDUMA');
  }

  readonly shownGroups = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.groups().filter((g) => !q || (g.name || '').toLowerCase().includes(q));
  });

  // ------------------------------------------------------------ vipimo (scales)

  saveScale(): void {
    const name = this.scaleName().trim();
    if (!name || this.saving()) return;
    const edit = this.scaleEdit();
    this.saving.set(true);
    this.catalog.saveScale({ uid: edit?.uid, name }).subscribe({
      next: (r) => {
        this.saving.set(false);
        if (r.data) {
          this.scaleName.set('');
          this.scaleEdit.set(null);
          this.error.set('');
          this.loadScales();
        } else this.error.set(r.message || '');
      },
      error: () => this.saving.set(false),
    });
  }

  hasScale(name: string | null | undefined): boolean {
    return this.scales().some((x) => x.name === name);
  }

  editScale(x: CatalogScale): void {
    this.scaleEdit.set(x);
    this.scaleName.set(x.name);
  }

  removeScale(x: CatalogScale): void {
    if (x.uid) this.catalog.removeScale(x.uid).subscribe(() => this.loadScales());
  }

  // ------------------------------------------------------------ mgawanyo

  /** "Kilo → Mshikaki (Mshikaki Nyama), Portion" */
  mgText(c: CatalogItem): string {
    const pieces = (c.cutPieces || []).map((p) => {
      const h = p.serviceCatalogUid ? this.huduma().find((x) => x.uid === p.serviceCatalogUid) : null;
      return h ? `${p.name} (${this.label(h)})` : p.name;
    });
    return pieces.length ? `${c.unit || 'Kilo'} → ${pieces.join(', ')}` : '';
  }

  hudumaName(uid?: string | null): string {
    const h = uid ? this.huduma().find((x) => x.uid === uid) : null;
    return h ? this.label(h) : '';
  }

  newMg(): void {
    this.error.set('');
    this.mg.set({ kipimoUid: '', name: '', flavour: '', unit: 'Kilo', pieces: [{ name: '', min: null, max: null, serviceCatalogUid: null }] });
  }

  editMg(c: CatalogItem): void {
    this.error.set('');
    const unit = c.method === 'LADDER' ? 'Kilo' : (c.unit || 'Kilo');
    this.mg.set({ kipimoUid: c.uid || '', name: c.name || '', flavour: c.flavour || '', unit,
      pieces: c.method !== 'LADDER' && (c.cutPieces || []).length ? (c.cutPieces || []).map((p) => ({ ...p })) : [{ name: '', min: null, max: null, serviceCatalogUid: null }] });
  }

  /** The item being edited was on a fixed ladder: saving makes it split. */
  mgWasLadder(): boolean {
    const m = this.mg();
    return !!m?.kipimoUid && this.items().find((x) => x.uid === m.kipimoUid)?.method === 'LADDER';
  }

  mgSet(field: 'name' | 'flavour', value: string): void {
    const m = this.mg();
    if (m) this.mg.set({ ...m, [field]: value });
  }

  mgPatch(field: 'unit', value: string): void {
    const m = this.mg();
    if (m) this.mg.set({ ...m, [field]: value });
  }

  mgPiece(i: number, field: keyof CatalogCutPiece, value: any): void {
    const m = this.mg();
    if (!m) return;
    const v = field === 'name' || field === 'serviceCatalogUid' ? (value || null) : this.num(value);
    this.mg.set({ ...m, pieces: m.pieces.map((p, j) => (j === i ? { ...p, [field]: field === 'name' ? (value || '') : v } : p)) });
  }

  mgAdd(): void {
    const m = this.mg();
    if (m) this.mg.set({ ...m, pieces: [...m.pieces, { name: '', min: null, max: null, serviceCatalogUid: null }] });
  }

  mgRemove(i: number): void {
    const m = this.mg();
    if (m) this.mg.set({ ...m, pieces: m.pieces.filter((_, j) => j !== i) });
  }

  saveMg(): void {
    const m = this.mg();
    if (!m || this.saving()) return;
    const name = m.name.trim();
    if (!name) {
      this.error.set(this.translate.instant('CATALOG.NAME_REQUIRED'));
      return;
    }
    const k: CatalogItem = this.items().find((x) => x.uid === m.kipimoUid) || { name, barcode: null, qrCode: null };
    const pieces = m.pieces.filter((p) => p.name?.trim()).map((p) => ({ uid: null, name: p.name.trim(), min: p.min || null, max: p.max || null, serviceCatalogUid: p.serviceCatalogUid || null }));
    if (pieces.some((p) => p.min && p.max && p.min > p.max)) {
      this.error.set(this.translate.instant('CATALOG.PIECE_RANGE_BAD'));
      return;
    }
    this.saving.set(true);
    this.catalog.save({ ...k, name, flavour: m.flavour.trim() || null, size: k.size || null, recipe: null, category: 'KIPIMO', method: 'CUT', unit: m.unit || 'Kilo', cutPieces: pieces, ladder: null, packUnit: null, unitsPerPack: 1, packBarcode: null }).subscribe({
      next: (r) => {
        this.saving.set(false);
        if (r.data) {
          this.mg.set(null);
          this.error.set('');
          this.load();
        } else this.error.set(r.message || '');
      },
      error: () => this.saving.set(false),
    });
  }

  load(): void {
    this.loading.set(true);
    this.catalog.items().subscribe({
      next: (r) => { this.items.set(r.data || []); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  private tab(c: CatalogItem): View {
    return c.category === 'KIPIMO' ? 'MALIGHAFI' : c.category === 'MAPISHI' ? 'MAPISHI' : 'HUDUMA';
  }

  isDrink(c: CatalogItem): boolean {
    return DRINK_BASES.includes(c.category || 'DRINK');
  }

  label(c: CatalogItem): string {
    return [c.name, c.flavour, c.size].filter((v) => !!v).join(' ');
  }

  packText(c: CatalogItem): string {
    if (c.category === 'KIPIMO') return c.method === 'LADDER' ? kipimoSummary(c, '') : (this.mgText(c) || this.translate.instant('CATALOG.NO_MG'));
    if (c.category === 'MAPISHI') return this.recipeText(c);
    if (!this.isDrink(c)) return c.unit || '';
    return c.packUnit ? `${c.unitsPerPack} ${c.unit || ''} / ${c.packUnit}` : (c.unit || '');
  }

  add(): void {
    this.error.set('');
    if (this.view() === 'KUNDI') {
      this.newGroup();
      return;
    }
    if (this.view() === 'MGAWANYO') {
      this.newMg();
      return;
    }
    if (this.view() === 'MALIGHAFI') {
      this.form.set(this.asKipimo({ name: '', flavour: '', size: '', barcode: '', packBarcode: '', qrCode: '' }));
      return;
    }
    if (this.view() === 'MAPISHI') {
      this.form.set(this.asDish({ name: '', flavour: '', size: '', barcode: '', packBarcode: '', qrCode: '' }));
      return;
    }
    const g = this.currentGroup();
    const base = g?.baseCategory || 'DRINK';
    this.form.set(DRINK_BASES.includes(base)
      ? { name: '', flavour: '', size: '', category: base, groupUid: g?.uid || null, unit: 'Chupa', packUnit: 'Kreti', unitsPerPack: 24, barcode: '', packBarcode: '', qrCode: '' }
      : { name: '', flavour: '', size: '', category: base, groupUid: g?.uid || null, unit: '', packUnit: null, unitsPerPack: 1, barcode: '', packBarcode: null, qrCode: '' });
  }

  /** Moving a Huduma to another group: its kind follows; drink fields come and go. */
  setGroup(uid: string): void {
    const f = this.form();
    const g = this.groups().find((x) => x.uid === uid);
    if (!f || !g) return;
    const drink = DRINK_BASES.includes(g.baseCategory);
    const wasDrink = DRINK_BASES.includes(f.category || 'DRINK');
    this.form.set(drink === wasDrink ? { ...f, groupUid: uid, category: g.baseCategory }
      : drink ? { ...f, groupUid: uid, category: g.baseCategory, unit: 'Chupa', packUnit: 'Kreti', unitsPerPack: 24 }
      : { ...f, groupUid: uid, category: g.baseCategory, unit: '', packUnit: null, unitsPerPack: 1, packBarcode: null });
  }

  edit(c: CatalogItem): void {
    this.error.set('');
    if (c.category === 'MAPISHI') {
      this.form.set(this.asDish({ ...c, recipe: (c.recipe || []).map((p) => ({ ...p })) }));
      return;
    }
    if (c.category !== 'KIPIMO') {
      this.form.set({ ...c, groupUid: c.groupUid || this.groupOf(c) || null });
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
      cutPieces: f.cutPieces?.length ? f.cutPieces : [],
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
    const cutPieces = (f.cutPieces || []).filter((p) => p.name?.trim()).map((p) => ({ uid: null, name: p.name.trim(), min: p.min || null, max: p.max || null, serviceCatalogUid: p.serviceCatalogUid || null }));
    if (cutPieces.some((p) => p.min && p.max && p.min > p.max)) return this.translate.instant('CATALOG.PIECE_RANGE_BAD');
    return { ...base, method: 'CUT', unit: f.unit?.trim() || 'Kilo', cutPieces, ladder: null };
  }

  cancel(): void {
    this.form.set(null);
  }

  /** Aina ndogo offered while typing - the drinks catalog's 16 (owner, 2026-12-04). */
  readonly drinkTypes = ['Beer', 'Cider & Flavoured Beer', 'Coffee & Ready-to-Drink', 'Dairy & Yoghurt Drink', 'Energy Drink',
    'Iced Tea', 'Juice', 'Malt', 'Soft Drink', 'Spirits', 'Sports Drink', 'Syrup & Concentrate', 'Vodka', 'Water', 'Whisky', 'Wine'];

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
    } else if (!this.isDrink(f)) {
      body = { ...f, packUnit: null, unitsPerPack: 1, packBarcode: null };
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

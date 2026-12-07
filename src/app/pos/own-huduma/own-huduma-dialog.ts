import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CatalogGroup, CatalogService } from '../../settings/catalog-setting/catalog-service';
import { StockCutService } from '../stock-cut/stock-cut-service';
import { AreaStore, KAWAIDA } from '../areas/area-store';
import { Authentication } from '../../Utils/services/authentication';
import { AlertService } from '../../Utils/services/alert';

/** What the dialog closes with: true = saved, 'full' = a non-food kundi, go on to the full huduma form. */
export type OwnHudumaResult = true | 'full';

interface KipimoRow {
  name: string;
  price: number | null;
  /** areaUid (VIP, Garden...) -> its price. */
  areas: Record<string, number | null>;
}

/**
 * POS > Setting > Huduma > Ongeza > Andika mwenyewe (owner, 2026-12-07), as in
 * the app (1.0.239/240). The name, then its Kundi - from Mipangilio ya jumla.
 * Chakula then asks its Malighafi and the vipimo it is sold in (Mshikaki,
 * Portion, Nusu, Robo), each with a Kawaida price and one for each eneo.
 * Another kundi goes on to the full huduma form.
 */
@Component({
  selector: 'app-own-huduma-dialog',
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './own-huduma-dialog.html',
  styleUrls: ['../catalog-pick/catalog-pick.css', './own-huduma-dialog.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwnHudumaDialog implements OnInit {
  private readonly catalog = inject(CatalogService);
  private readonly cuts = inject(StockCutService);
  private readonly alert = inject(AlertService);
  readonly areaStore = inject(AreaStore);
  private readonly ref = inject(MatDialogRef<OwnHudumaDialog, OwnHudumaResult>);
  readonly canAreas = inject(Authentication).hasPermission('MANAGE_AREAS');
  readonly kawaida = KAWAIDA;

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');

  readonly groups = signal<CatalogGroup[]>([]);
  readonly malighafi = signal<{ uid: string; name: string; unit: string }[]>([]);
  readonly scales = signal<string[]>([]);

  readonly name = signal('');
  readonly group = signal('');
  readonly raw = signal('');
  readonly rows = signal<KipimoRow[]>([]);

  readonly kundi = computed(() => this.groups().find((g) => g.uid === this.group()) || null);
  readonly food = computed(() => this.kundi()?.baseCategory === 'FOOD');
  /** The branch's maeneo, when this role may price them. */
  readonly areas = computed(() => (this.canAreas ? this.areaStore.areas() : []));

  ngOnInit(): void {
    this.areaStore.load();
    const quiet = <T>() => catchError(() => of({ data: [] as T[] } as any));
    forkJoin({
      groups: this.catalog.groups().pipe(quiet<CatalogGroup>()),
      raws: this.cuts.catalog().pipe(quiet<any>()),
      scales: this.catalog.scales().pipe(quiet<any>()),
    }).subscribe((r: any) => {
      this.groups.set(r.groups?.data || []);
      this.malighafi.set(r.raws?.data || []);
      this.scales.set((r.scales?.data || []).map((s: any) => `${s.name}`));
      if (!this.groups().length) this.error.set('Makundi hayajapatikana - yaongeze kwenye Mipangilio ya jumla > Kundi.');
      this.loading.set(false);
    });
  }

  ticked(k: string): boolean {
    return this.rows().some((r) => r.name === k);
  }

  toggle(k: string): void {
    if (this.ticked(k)) {
      this.rows.set(this.rows().filter((r) => r.name !== k));
    } else {
      const areas: Record<string, number | null> = {};
      this.areaStore.areas().forEach((a) => (areas[a.uid] = null));
      this.rows.set([...this.rows(), { name: k, price: null, areas }]);
    }
  }

  setPrice(i: number, value: any): void {
    this.rows.set(this.rows().map((r, j) => (j === i ? { ...r, price: this.num(value) } : r)));
  }

  setAreaPrice(i: number, areaUid: string, value: any): void {
    this.rows.set(this.rows().map((r, j) => (j === i ? { ...r, areas: { ...r.areas, [areaUid]: this.num(value) } } : r)));
  }

  areaList(): string {
    return [KAWAIDA, ...this.areas().map((a) => a.name)].join(', ');
  }

  private num(v: any): number | null {
    return v === '' || v === null || v === undefined ? null : Number(v);
  }

  private fail(msg: string): void {
    this.error.set(msg);
    this.alert.show('error', msg);
  }

  close(): void {
    this.ref.close();
  }

  save(): void {
    if (this.saving()) return;
    this.error.set('');
    const name = this.name().trim();
    if (!name) return this.fail('Andika jina la huduma');
    if (!this.kundi()) return this.fail('Chagua kundi');
    if (!this.food()) {
      // Vinywaji, Shisha, Pool...: the full form (stock, crates, barcode).
      this.ref.close('full');
      return;
    }
    if (!this.raw()) return this.fail('Chagua malighafi yake');
    if (!this.rows().length) return this.fail('Chagua angalau kipimo kimoja');
    for (const r of this.rows()) {
      if (!r.price || r.price <= 0) return this.fail(`Weka bei ya ${r.name} (${KAWAIDA})`);
      for (const a of this.areas()) {
        const v = r.areas[a.uid];
        if (!v || v <= 0) return this.fail(`Weka bei ya ${r.name} (${a.name})`);
      }
    }
    const vipimo = this.rows().map((r) => ({ name: r.name, price: Number(r.price) }));
    this.saving.set(true);
    this.cuts.food({ name, category: 'FOOD', malighafiCatalogUid: this.raw(), vipimo }).subscribe({
      next: (res) => {
        const made = res?.data;
        if (!made) {
          this.saving.set(false);
          this.fail(res?.message || 'Imeshindikana kuhifadhi');
          return;
        }
        // Each kipimo's huduma gets its VIP / Garden price.
        const calls = [];
        if (this.areas().length) {
          for (const piece of made.pieces || []) {
            const row = this.rows().find((r) => r.name.toLowerCase() === (piece.name || '').toLowerCase());
            if (!row) continue;
            for (const sv of piece.services || []) {
              if (!(sv.name || '').startsWith(name)) continue;
              calls.push(this.areaStore.setPrices(sv.uid, { ...row.areas }).pipe(catchError(() => of(null))));
            }
          }
        }
        (calls.length ? forkJoin(calls) : of([])).subscribe(() => {
          this.saving.set(false);
          if (calls.length) this.areaStore.loadPrices();
          this.alert.show('success', `${name} imeongezwa kwa vipimo ${vipimo.length}`);
          this.ref.close(true);
        });
      },
      error: () => this.saving.set(false),
    });
  }
}

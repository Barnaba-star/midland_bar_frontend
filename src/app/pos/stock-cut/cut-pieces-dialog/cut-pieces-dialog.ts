import { ChangeDetectionStrategy, Component, Inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { StockCutService } from '../stock-cut-service';

export interface CutPiecesData {
  /** Empty: Ongeza malighafi - a new raw material with its pieces (owner, 2026-12-03). */
  rawUid?: string;
  rawName?: string;
  /** Already cut: its pieces are read back and "Acha kukata" is offered. */
  cutSource?: boolean;
}

interface PieceRow {
  uid?: string | null;
  name: string;
  min: number | null;
  max: number | null;
}

/**
 * POS > Setting > Huduma > Kipimo > Vipande vya kukata (owner, 2026-11-14):
 * which pieces this stock item is cut into, and how many usually come from
 * one kilo. A new name becomes a new piece stock item; old ones stay.
 */
@Component({
  selector: 'app-cut-pieces-dialog',
  imports: [CommonModule, FormsModule, MatIconModule, TranslatePipe],
  templateUrl: './cut-pieces-dialog.html',
  // The pick dialog's look, plus the piece rows.
  styleUrls: ['../../catalog-pick/catalog-pick.css', './cut-pieces-dialog.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CutPiecesDialog implements OnInit {
  readonly rows = signal<PieceRow[]>([{ name: '', min: null, max: null }]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly unit = signal('Kilo');

  /** Ongeza malighafi: the raw material itself. */
  readonly isNew: boolean;
  readonly name = signal('');
  readonly price = signal<number | null>(null);
  readonly category = signal('FOOD');
  readonly template = signal('');
  readonly units = ['Kilo', 'Lita', 'Mfuko', 'Kipande'];
  readonly categories = [
    { value: 'FOOD', label: 'CUT.CAT_FOOD' },
    { value: 'JUICE', label: 'CUT.CAT_JUICE' },
    { value: 'DRINK', label: 'CUT.CAT_DRINK' },
  ];
  /** Quick starts: Nyama, Bisi, Juisi - everything stays editable. */
  readonly templates = [
    { key: 'meat', label: 'CUT.T_MEAT', name: 'Nyama ya Ngombe', unit: 'Kilo', category: 'FOOD', pieces: ['Mshikaki', 'Portion', 'Pande'] },
    { key: 'bisi', label: 'CUT.T_BISI', name: 'Mahindi ya Bisi', unit: 'Kilo', category: 'FOOD', pieces: ['CUT.BOWL'] },
    { key: 'juice', label: 'CUT.T_JUICE', name: 'Embe', unit: 'Kilo', category: 'JUICE', pieces: ['CUT.GLASS', 'CUT.JUG'] },
    { key: 'other', label: 'CUT.T_OTHER', name: '', unit: 'Kilo', category: 'FOOD', pieces: [''] },
  ];

  constructor(
    private cuts: StockCutService,
    private ref: MatDialogRef<CutPiecesDialog, boolean | string>,
    private translate: TranslateService,
    @Inject(MAT_DIALOG_DATA) readonly data: CutPiecesData,
  ) {
    this.isNew = !data.rawUid;
  }

  useTemplate(key: string): void {
    const t = this.templates.find((x) => x.key === key);
    if (!t) return;
    this.template.set(key);
    this.name.set(t.name);
    this.unit.set(t.unit);
    this.category.set(t.category);
    this.rows.set(t.pieces.map((p) => ({ name: p.startsWith('CUT.') ? this.translate.instant(p) : p, min: null, max: null })));
  }

  ngOnInit(): void {
    if (!this.data.cutSource) return;
    this.loading.set(true);
    this.cuts.items().subscribe({
      next: (r) => {
        const item = (r.data || []).find((c) => c.uid === this.data.rawUid);
        if (item) {
          const top = item.ladder?.length ? item.ladder[item.ladder.length - 1].name : item.unit;
          this.unit.set(top || 'Kilo');
          if (item.pieces?.length) {
            this.rows.set(item.pieces.map((p) => ({ uid: p.uid, name: p.name, min: p.min ?? null, max: p.max ?? null })));
          }
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  patch(i: number, field: keyof PieceRow, value: any): void {
    const v = field === 'name' ? value : (value === '' || value === null ? null : Number(value));
    this.rows.set(this.rows().map((r, j) => (j === i ? { ...r, [field]: v } : r)));
  }

  add(): void {
    this.rows.set([...this.rows(), { name: '', min: null, max: null }]);
  }

  /** Only a new row comes off; a saved piece may still have stock, so it stays. */
  remove(i: number): void {
    this.rows.set(this.rows().filter((_, j) => j !== i));
  }

  save(): void {
    const pieces = this.rows().filter((r) => r.name?.trim()).map((r) => ({ uid: r.uid || null, name: r.name.trim(), min: r.min || null, max: r.max || null }));
    if (!pieces.length) {
      this.error.set(this.translate.instant('CATALOG.PIECES_REQUIRED'));
      return;
    }
    if (pieces.some((p) => p.min && p.max && p.min > p.max)) {
      this.error.set(this.translate.instant('CATALOG.PIECE_RANGE_BAD'));
      return;
    }
    this.error.set('');
    if (this.isNew) {
      const name = this.name().trim();
      if (!name) {
        this.error.set(this.translate.instant('CUT.NAME_REQUIRED'));
        return;
      }
      this.saving.set(true);
      this.cuts.create({ name, unit: this.unit(), buyingPrice: this.price(), category: this.category(), pieces }).subscribe({
        next: (r) => {
          this.saving.set(false);
          if (r.data) this.ref.close(r.data.name || name);
          else this.error.set(r.message || '');
        },
        error: () => this.saving.set(false),
      });
      return;
    }
    this.saving.set(true);
    this.cuts.setPieces(this.data.rawUid!, pieces).subscribe({
      next: (r) => {
        this.saving.set(false);
        if (r.data) this.ref.close(true);
        else this.error.set(r.message || '');
      },
      error: () => this.saving.set(false),
    });
  }

  stopCutting(): void {
    this.saving.set(true);
    this.cuts.stop(this.data.rawUid!).subscribe({
      next: (r) => {
        this.saving.set(false);
        if (r.data) this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }

  close(): void {
    this.ref.close(false);
  }
}

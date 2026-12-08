import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { kundiOf } from '../../store-locations/store-locations';

export interface OrderStore { uid: string; name: string; mainStore?: boolean; keepers?: number; quantity?: number; station?: string; }

/** The question, by the kundi the item goes to (owner, 2026-12-08). */
const QUESTION: Record<string, string> = {
  COUNTER: 'Kutoka counter gani?', SHISHER: 'Shisha ipi?', POOL: 'Pool table ipi?',
  CHEF: 'Jiko lipi?', JUICE: 'Juisi ipi?', BISS: 'Biss ipi?',
};

/**
 * Ongeza huduma (owner, 2026-12-07): when the branch has more than one
 * counter / store, the waiter says which one the item is taken from - the
 * order then shows only at that store's keepers. Closes with the store uid.
 */
@Component({
  selector: 'app-store-choice-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './store-choice-dialog.html',
  styleUrl: './store-choice-dialog.css',
})
export class StoreChoiceDialog {
  readonly ref = inject(MatDialogRef<StoreChoiceDialog>);
  readonly data = inject<{ item: string; quantity: number; stores: OrderStore[] }>(MAT_DIALOG_DATA);

  readonly station = this.data.stores[0]?.station || 'COUNTER';
  readonly question = QUESTION[this.station] ?? QUESTION['COUNTER'];
  readonly icon = kundiOf(this.station).icon;

  pick(s: OrderStore): void {
    this.ref.close(s.uid);
  }
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export type AddHudumaHow = 'system' | 'own';

/**
 * POS > Setting > Huduma > Ongeza Huduma (owner, 2026-12-07): first ask how -
 * from Mipangilio ya jumla (Huduma za mfumo) or typed here (Andika mwenyewe).
 */
@Component({
  selector: 'app-add-huduma-choice',
  imports: [MatIconModule],
  template: `
    <div class="pick">
      <div class="pick-head">
        <div><h2>Ongeza huduma</h2></div>
        <button type="button" class="icon-btn" (click)="ref.close()" aria-label="Funga"><mat-icon>close</mat-icon></button>
      </div>
      <div class="choices">
        <button type="button" class="choice" (click)="ref.close('system')">
          <mat-icon>public</mat-icon>
          <span class="txt"><strong>Huduma za mfumo</strong><small>Kutoka Mipangilio ya jumla &gt; Huduma - tiki, weka bei.</small></span>
          <mat-icon>chevron_right</mat-icon>
        </button>
        <button type="button" class="choice" (click)="ref.close('own')">
          <mat-icon>edit</mat-icon>
          <span class="txt"><strong>Andika mwenyewe</strong><small>Jina, kundi; chakula: malighafi na vipimo vyake na bei.</small></span>
          <mat-icon>chevron_right</mat-icon>
        </button>
      </div>
    </div>
  `,
  styleUrls: ['../catalog-pick/catalog-pick.css'],
  styles: [`
    .choices { display: flex; flex-direction: column; gap: 10px; }
    .choice { display: flex; align-items: center; gap: 12px; padding: 14px; border: 1px solid #f0e6d6; border-radius: 12px; background: #fff; cursor: pointer; text-align: left; color: #1d1812; }
    .choice:hover { border-color: #d4a017; background: #fff8e6; }
    .choice > mat-icon:first-child { color: #c8862a; }
    .txt { flex: 1; display: flex; flex-direction: column; gap: 2px; }
    .txt strong { font-size: 16px; }
    .txt small { font-size: 12.5px; color: #7a6f60; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddHudumaChoice {
  constructor(readonly ref: MatDialogRef<AddHudumaChoice, AddHudumaHow>) {}
}

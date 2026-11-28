import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BurudaniSetting } from './burudani-setting';
import { QuizPanel } from './quiz-panel';

/** POS > Burudani TV, its own window in the menu (owner, 2026-11-28); the same panel is also a POS Setting tab. */
@Component({
  selector: 'app-burudani-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BurudaniSetting, QuizPanel, MatIconModule],
  template: `
    <div class="action-container db-page">
      <div class="db-card">
        <div class="db-card-header">
          <div>
            <h3><mat-icon class="bt-icon">live_tv</mat-icon>Burudani TV</h3>
            <p>Chemsha bongo kwa wateja (QR ya bill), na TV ya bar: maswali, wanaoongoza, mpira, ofa na ujumbe.</p>
          </div>
        </div>
        <app-quiz-panel />
        <app-burudani-setting />
      </div>
    </div>
  `,
  styles: [`.bt-icon { vertical-align: -4px; margin-right: 6px; color: var(--color-accent, #f5a524); }`],
})
export class BurudaniPage {}

import { JackPointPage } from '../jack-point/jack-point';
import { LoyaltyWinnersCard } from '../loyalty-rule/loyalty-winners';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { Authentication } from '../../Utils/services/authentication';
import { Offers } from '../offers/offers';
import { LoyaltyRuleCard } from '../loyalty-rule/loyalty-rule';
import { ActivatedRoute } from '@angular/router';
import { BurudaniSetting } from '../burudani-setting/burudani-setting';
import { QuizPanel } from '../burudani-setting/quiz-panel';
import { POS_FULL_ACCESS_ROLES } from '../pos-role.guard';

/**
 * POS > Ofa (was Madeni na Ofa). The owner took debts out on 2026-12-03:
 * no credit, no customer list - only the regular-customer offer, its
 * winners, happy hour offers and Jack Point.
 */
@Component({
  selector: 'app-debts',
  imports: [MatIconModule, TranslatePipe, Offers, LoyaltyRuleCard, LoyaltyWinnersCard, JackPointPage, BurudaniSetting, QuizPanel],
  templateUrl: './debts.html',
  styleUrl: './debts.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Debts {
  private auth = inject(Authentication);

  /** By role too: a login from before MANAGE_LOYALTY existed carries an old token. */
  readonly canLoyalty = this.auth.hasPermission('MANAGE_LOYALTY') || (!this.auth.uiStrict() && ['DIRECTOR', 'CEO', 'MANAGER', 'CASHIER'].some((r) => this.auth.hasRole(r)));
  /** Happy hour / offers: by permission (root passes it even without a ROOT role row), or by role. */
  readonly canOffers = this.auth.canSee('TAB_DEBTS_OFFERS', () => this.auth.hasPermission('MANAGE_PRICE_RULES') || ['ROOT', 'DIRECTOR', 'CEO', 'MANAGER'].some((r) => this.auth.hasRole(r)));
  /** Jack Point is a tab here, not a menu item of its own (owner, 2026-11-12). */
  readonly canJack = this.auth.canSee('TAB_DEBTS_JACK', () => this.auth.hasPermission('MANAGE_JACK_POINT'));
  /** Burudani TV is a tab here too (owner, 2026-12-04) - one menu, not two. */
  readonly canBurudani = this.auth.canSee('MENU_BURUDANI', () => [...POS_FULL_ACCESS_ROLES, 'MANAGER'].some((r) => this.auth.hasRole(r)));
  /** Ofa itself: the old Ofa tick or permission. */
  readonly canOfa = this.auth.canSee('MENU_DEBTS', () => this.auth.hasPermission('VIEW_DEBT'));
  tab: 'OFFERS' | 'JACK' | 'BURUDANI' = this.startTab();

  private startTab(): 'OFFERS' | 'JACK' | 'BURUDANI' {
    const asked = inject(ActivatedRoute).snapshot.queryParamMap.get('tab');
    if (asked === 'burudani' && this.canBurudani) return 'BURUDANI';
    return this.canOfa ? 'OFFERS' : this.canJack ? 'JACK' : 'BURUDANI';
  }
}

import { JackPointPage } from '../jack-point/jack-point';
import { LoyaltyWinnersCard } from '../loyalty-rule/loyalty-winners';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { Authentication } from '../../Utils/services/authentication';
import { Offers } from '../offers/offers';
import { LoyaltyRuleCard } from '../loyalty-rule/loyalty-rule';

/**
 * POS > Ofa (was Madeni na Ofa). The owner took debts out on 2026-12-03:
 * no credit, no customer list - only the regular-customer offer, its
 * winners, happy hour offers and Jack Point.
 */
@Component({
  selector: 'app-debts',
  imports: [MatIconModule, TranslatePipe, Offers, LoyaltyRuleCard, LoyaltyWinnersCard, JackPointPage],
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
  tab: 'OFFERS' | 'JACK' = 'OFFERS';
}

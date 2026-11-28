import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../Utils/enviroments/environment';
import { silent } from '../Utils/inteceptor/silent-request';
import { ActivatedRoute, NavigationEnd, Router, RouterModule } from '@angular/router';

import { filter } from 'rxjs';
import { SidenavItem } from '../Utils/component/main-sidenav-component/model';
import { Authentication } from '../Utils/services/authentication';
import { MainSidenav2 } from '../Utils/component/main-sidenav2/main-sidenav2';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { CASHIER_HOME, POS_FULL_ACCESS_ROLES, STOCK_COUNT_ROUTE, STOCK_CUT_PERMISSIONS, STOCK_CUT_ROUTE, STORE_KEEPER_HOME, isCashierOnly, isStoreKeeperOnly } from './pos-role.guard';
import { ServiceBarMethod } from './service-bar-method';
import { EmptyStateComponent } from '../Utils/component/empty-state/empty-state';
import { TableCalls } from '../Utils/component/table-calls/table-calls';

@Component({
  selector: 'app-pos',
  imports:  [
    EmptyStateComponent, TableCalls, CommonModule, RouterModule, MainSidenav2, MatIconModule, TranslatePipe],
  templateUrl: './pos.html',
  styleUrl: './pos.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export  class Pos implements OnInit{
// Injected as a field (not a constructor parameter) so it already exists
// when the field initializers below (e.g. reportLabel) run - constructor
// parameters are only assigned after those initializers.
private visibility = inject(Authentication);
private http = inject(HttpClient);
private destroyRef = inject(DestroyRef);

/**
 * What waits behind each menu item (owner, 2026-11-13), for those who act on
 * it: route -> count. Read on opening, every 30 s, and on every move.
 */
posBadges: Record<string, number> = {};
private readonly seesBadges = ['ROOT', 'DIRECTOR', 'CEO', 'MANAGER', 'ACCOUNTANT'].some(r => this.visibility.hasRole(r));

private loadBadges(): void {
  if (!this.seesBadges) {
    return;
  }
  this.http.get<{ data?: Record<string, number> }>(`${environment.baseApiUrl}/bar/posBadges`, { context: silent() }).subscribe({
    next: (res) => {
      const d = res?.data ?? {};
      this.posBadges = {
        '/pos/barSales': d['sales'] ?? 0,
        '/pos/barStore': d['store'] ?? 0,
        '/pos/suppliers': d['store'] ?? 0,
        '/pos/madeni': d['debts'] ?? 0,
        '/pos/jackPoint': d['debts'] ?? 0,
        // Maoni ya Wateja lives in Setting on the website.
        '/pos/barSetting': d['feedback'] ?? 0,
      };
      this.cdr.markForCheck();
    },
    error: () => {},
  });
}

constructor(private router: Router, private route: ActivatedRoute, private cdr: ChangeDetectorRef, private barService: ServiceBarMethod) {
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.checkIfHome();
        this.loadBadges();
        this.cdr.markForCheck();
      });
    this.loadBadges();
    // A tick changed in Settings > Role: the menu shows it at once.
    this.visibility.accessChanged.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cdr.markForCheck());
    const timer = setInterval(() => this.loadBadges(), 30000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
}
  ngOnInit(): void {
    // isHome starts true as a field default, which is not the same as being
    // on the home view - resolve it from the route before acting on it, or
    // opening straight into a sub-section would fetch a dashboard nobody is
    // looking at.
    this.checkIfHome();
    if (this.isHome) {
      this.loadDashboard();
    }
  }
isHome = true;
// Frontend visibility only - the actual security boundary is each
// endpoint's @PreAuthorize permission check on the backend. This just
// decides which of these a given role sees in the POS sidenav.
//   CEO     -> everything, including Setting
//   MANAGER -> everything except Setting; Report shows as "Matumizi"
//   CASHIER -> same as MANAGER, minus Home, Staff, Store, Messages and Help;
//              Report is named "Expenses & Cash-up" and they pay out there
// ROOT/STAFF/DIRECTOR keep full access like CEO.
private readonly fullAccessRoles = POS_FULL_ACCESS_ROLES;
private readonly allRoles = [...POS_FULL_ACCESS_ROLES, 'MANAGER', 'CASHIER'];
private readonly noCashierRoles = [...POS_FULL_ACCESS_ROLES, 'MANAGER'];

// MANAGER and CASHIER see the Report section as "Expenses & Cash-up". Anyone
// holding a full-access role sees it as "Report".
private readonly reportLabel = this.fullAccessRoles.some(role => this.visibility.hasRole(role))
  ? 'MENU.REPORT'
  : 'MENU.EXPENSES_CASHUP';

menuItems: SidenavItem[] = [
  {
    label: 'MENU.HOME',
    icon: 'home',
    // Bare /pos is the branch dashboard. Without a route this item rendered
    // but did nothing, so there was no way back to it once you had opened a
    // section.
    route: '/pos',
    ui: 'MENU_HOME',
    roles: this.noCashierRoles
  },
  {
    label: 'MENU.STAFF',
    icon: 'person',
    route: '/pos/barStaff', ui: 'MENU_STAFF',
    roles: this.noCashierRoles
  },
  {
    label: 'MENU.SERVICE',
    icon: 'service',
    route:'/pos/barService', ui: 'MENU_SERVICE',
    roles: this.allRoles
  },
  {
    label: 'MENU.STORE',
    icon: 'store',
    route: '/pos/barStore', ui: 'MENU_STORE',
    // Kugawanya malighafi, Hesabu Stock and Wasambazaji are tabs inside
    // Store (owner, 2026-11-19); the cook (CHEF) comes in for the cutting.
    roles: [...this.noCashierRoles, 'STORE_KEEPER', 'CHEF']
  },
   {
    label: 'MENU.SALES',
    icon: 'payment2',
     route:'/pos/barSales', ui: 'MENU_SALES',
    roles: this.allRoles,
  },
  {
    // Customers who drink on credit - who owes what, and paying it back.
    label: 'MENU.DEBTS',
    icon: 'pay',
    route: '/pos/madeni', ui: 'MENU_DEBTS',
    permissions: ['VIEW_DEBT']
  },
  // Jack Point (the waiters' game) is a tab inside Madeni na Ofa now (owner, 2026-11-12);
  // /pos/jackPoint still opens it on its own for old links.
  {
    // The accountant (no Madeni) still has it in the menu - their landing page.
    label: 'MENU.JACK_POINT',
    icon: 'commission',
    route: '/pos/jackPoint', ui: 'MENU_JACK_POINT',
    roles: ['ACCOUNTANT']
  },
  {
    label: this.reportLabel,
    icon: 'report',
    route: '/pos/barReports', ui: 'MENU_REPORT',
    // The accountant reads the money side.
    roles: [...this.allRoles, 'ACCOUNTANT']
  },
  {
    // Burudani TV: football, offers and a message on the bar's TV (owner, 2026-11-27/28).
    label: 'MENU.BURUDANI',
    icon: 'events',
    route: '/pos/burudani', ui: 'MENU_BURUDANI',
    roles: this.noCashierRoles
  },
  {
    label: 'MENU.SETTING',
    icon: 'setting',
    route: '/pos/barSetting', ui: 'MENU_POS_SETTING',
    roles: this.fullAccessRoles
  },
  {
    // Anyone at the till may need to ask something or report a problem, so
    // this one is not narrowed to the full-access roles.
    // Ujumbe na Msaada: one menu, two tabs (owner, 2026-11-19).
    label: 'MENU.SUPPORT_HELP',
    icon: 'announce',
    route: '/pos/barSupport', ui: 'MENU_SUPPORT',
    roles: this.noCashierRoles
  },
];

getItems(menu: SidenavItem[]){
return this.visibility.filteredMenuItems(menu);
}

  private checkIfHome() {
    const wasHome = this.isHome;
    this.isHome = this.route.firstChild === null;

    // Settings > Role decides (owner, 2026-11-20): without the Home tick,
    // bare /pos goes to the first menu item they do have.
    if (this.isHome && this.visibility.uiStrict() && !this.visibility.canSee('MENU_HOME')) {
      this.isHome = false;
      const first = this.menuItems.find(i => i.route && i.route !== '/pos' && i.ui && this.visibility.canSee(i.ui));
      // A station login with no POS menu belongs on its orders queue, not Staff Sell.
      const station = ['COUNTER', 'CHEF', 'JUICE', 'BISS', 'SHISHER', 'POOL', 'SUPERVISOR'].some(r => this.visibility.hasRole(r));
      this.router.navigateByUrl(first?.route ?? (station ? '/supervisor' : '/staff-sell'), { replaceUrl: true });
      return;
    }
    // CASHIER has no POS home: bare /pos (the dashboard card, "go home",
    // a guard bouncing them back) goes straight to the till.
    if (this.isHome && !this.visibility.uiStrict() && isCashierOnly(this.visibility)) {
      this.isHome = false;
      this.router.navigateByUrl(CASHIER_HOME, { replaceUrl: true });
      return;
    }
    // Nor the store keeper: their home is the Store.
    if (this.isHome && !this.visibility.uiStrict() && isStoreKeeperOnly(this.visibility)) {
      this.isHome = false;
      this.router.navigateByUrl(STORE_KEEPER_HOME, { replaceUrl: true });
      return;
    }

    // This component owns the router-outlet, so it is never destroyed while
    // moving between POS sections - ngOnInit runs once and once only. Without
    // this, coming back to the home view would show the figures from whenever
    // POS was first opened rather than the ones from now.
    if (this.isHome && !wasHome) {
      this.loadDashboard();
    }
  }

  get fullName(): string {
    return this.visibility.getFullName() || this.visibility.getUsername();
  }


  // ============================================================
  // BRANCH DASHBOARD (POS home)
  // ============================================================
  //
  // Everything here is scoped to the signed-in user's own branch by the
  // backend, which reads it off the token - nothing on this page chooses a
  // branch.
  //
  // The money figures are kept away from CASHIER: they take payments, they
  // do not need the branch's takings or where the owner's share goes. The
  // backend's @PreAuthorize is the real boundary; this only decides what is
  // worth rendering.

  summary: any = null;
  /** Every branch this login may use - today and yesterday (shown when there is more than one). */
  branches: any[] = [];

  branchTotal(key: 'today' | 'yesterday', field: string): number {
    return this.branches.reduce((sum, b) => sum + (Number(b?.[key]?.[field]) || 0), 0);
  }
  dashboardLoading = false;

  /** Trend geometry, computed once per load rather than per change detection pass. */
  trendPath = '';
  trendArea = '';
  trendPoints: { x: number; y: number; date: string; amount: number }[] = [];
  trendMax = 0;
  hoveredPoint: { x: number; y: number; date: string; amount: number } | null = null;

  /**
   * Vertical columns rather than bars: the services are few and their names
   * short, and standing them up beside each other makes the drop from the
   * top seller to the rest easier to see at a glance.
   */
  serviceColumns: { label: string; amount: number; percent: number }[] = [];
  splitBars: { label: string; amount: number; percent: number }[] = [];
  stockRows: { label: string; total: number; paid: number; remaining: number; percent: number }[] = [];
  stockTotals = { total: 0, paid: 0, remaining: 0 };

  /**
   * Three slices, not eleven: a ring only reads as parts of a whole while the
   * parts stay countable. The eleven buckets are grouped into who the money
   * ends up with - the staff who did the work, the owner, and the cost of
   * running the place.
   *
   * Colours are the first three categorical slots, which clear every
   * separation gate on the all-pairs list. Each slice is labelled with its
   * share, so identity never rests on colour alone.
   */
  donutSlices: { label: string; amount: number; percent: number; dash: string; offset: number; color: string }[] = [];
  donutTotal = 0;
  readonly donutCircumference = 2 * Math.PI * 42;

  /** Axis ticks for the trend, rendered as HTML beside the plot. */
  trendYTicks: string[] = [];
  trendXTicks: { label: string; percent: number }[] = [];

  // The trend chart's drawing box. Fixed viewBox, scaled by CSS - so the
  // maths stays in one coordinate system whatever the screen width.
  readonly chartWidth = 720;
  readonly chartHeight = 180;
  private readonly padLeft = 8;
  private readonly padRight = 8;
  private readonly padTop = 12;
  private readonly padBottom = 22;

  get seesMoney(): boolean {
    return POS_FULL_ACCESS_ROLES.some(role => this.visibility.hasRole(role))
      || this.visibility.hasRole('MANAGER');
  }

  loadDashboard(): void {
    this.dashboardLoading = true;

    this.barService.findBranchDashboard().subscribe({
      next: (response) => {
        this.summary = response?.data ?? null;
        this.dashboardLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.summary = null;
        this.dashboardLoading = false;
        this.cdr.markForCheck();
      }
    });

    if (!this.seesMoney) {
      return;
    }

    // An owner with more than one bar: every branch side by side.
    this.barService.findOwnerBranches().subscribe({
      next: (response) => {
        this.branches = response?.data ?? [];
        this.cdr.markForCheck();
      },
      error: () => {
        this.branches = [];
        this.cdr.markForCheck();
      }
    });

    this.barService.findRevenueTrend(30).subscribe({
      next: (response) => {
        this.buildTrend(response?.data ?? []);
        this.cdr.markForCheck();
      },
      error: () => {
        this.buildTrend([]);
        this.cdr.markForCheck();
      }
    });

    this.barService.findCurrentBarRevenueByService('MONTH').subscribe({
      next: (response) => {
        this.serviceColumns = this.toBars(
          (response?.data ?? []).map((row: any) => ({
            label: row.serviceName ?? row.serviceCode ?? '-',
            // The projection carries the eleven buckets, not a total, so a
            // service's revenue is their sum.
            amount: this.sumBuckets(row)
          })),
          6
        );
        this.cdr.markForCheck();
      },
      error: () => {
        this.serviceColumns = [];
        this.cdr.markForCheck();
      }
    });

    this.barService.getStockAndPurchaseByFilter('THIS_WEEK').subscribe({
      next: (response) => {
        this.buildStock(response?.data ?? []);
        this.cdr.markForCheck();
      },
      error: () => {
        this.buildStock([]);
        this.cdr.markForCheck();
      }
    });

    this.barService.findCurrentBarRevenueReport('MONTH').subscribe({
      next: (response) => {
        // Not folded: every bucket a service price is split into is worth
        // seeing by name. Rolling eight of them into "Other" was hiding
        // exactly the ones being asked about - electricity, water, loan.
        const split = this.toSplit(response?.data);
        this.splitBars = this.toBars(split, 0);
        this.buildDonut(split);
        this.cdr.markForCheck();
      },
      error: () => {
        this.splitBars = [];
        this.cdr.markForCheck();
      }
    });
  }


  /** The eleven columns a service price is split across, added back together. */
  private sumBuckets(row: any): number {
    if (!row) {
      return 0;
    }
    return [
      'staffAmount', 'ownerAmount', 'stockPurchaseAmount', 'traAmount',
      'rentAmount', 'lukuAmount', 'waterAmount', 'maintenanceAmount',
      'emergencyAmount', 'loanAmount', 'othersAmount'
    ].reduce((sum, key) => sum + Number(row[key] ?? 0), 0);
  }

  /** The eleven buckets a service price is divided into, as chartable rows. */
  private toSplit(data: any): { label: string; amount: number }[] {
    if (!data) {
      return [];
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return [];
    }
    return [
      { label: 'POS_HOME.SPLIT_STAFF', amount: Number(row.staffAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_OWNER', amount: Number(row.ownerAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_STOCK', amount: Number(row.stockPurchaseAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_TRA', amount: Number(row.traAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_RENT', amount: Number(row.rentAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_LUKU', amount: Number(row.lukuAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_WATER', amount: Number(row.waterAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_MAINTENANCE', amount: Number(row.maintenanceAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_EMERGENCY', amount: Number(row.emergencyAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_LOAN', amount: Number(row.loanAmount ?? 0) },
      { label: 'POS_HOME.SPLIT_OTHER', amount: Number(row.othersAmount ?? 0) }
    ];
  }

  /**
   * Ranked bars, largest first, with everything past the sixth folded into
   * one "Other" row - a chart with eleven near-zero bars says less than one
   * with six real ones.
   */
  private toBars(rows: { label: string; amount: number }[], limit = 8): { label: string; amount: number; percent: number }[] {
    const sorted = rows.filter(r => r.amount > 0).sort((a, b) => b.amount - a.amount);
    // limit 0 means show everything.
    const top = limit > 0 ? sorted.slice(0, limit) : sorted;
    const rest = limit > 0 ? sorted.slice(limit) : [];
    if (rest.length) {
      top.push({ label: 'POS_HOME.OTHER', amount: rest.reduce((sum, r) => sum + r.amount, 0) });
    }
    const max = top.length ? top[0].amount : 0;
    return top.map(r => ({ ...r, percent: max > 0 ? (r.amount / max) * 100 : 0 }));
  }

  /** This week's stock money: what was set aside per service, and what is left. */
  private buildStock(rows: any[]): void {
    const list = (Array.isArray(rows) ? rows : []).map((row: any) => ({
      label: row.serviceName ?? '-',
      total: Number(row.totalAmount ?? 0),
      paid: Number(row.payedAmount ?? 0),
      remaining: Number(row.remainingAmount ?? 0)
    })).filter(r => r.total > 0).sort((a, b) => b.total - a.total);

    const max = list.reduce((m, r) => Math.max(m, r.total), 0);
    this.stockRows = list.map(r => ({ ...r, percent: max > 0 ? (r.total / max) * 100 : 0 }));
    this.stockTotals = {
      total: list.reduce((s, r) => s + r.total, 0),
      paid: list.reduce((s, r) => s + r.paid, 0),
      remaining: list.reduce((s, r) => s + r.remaining, 0)
    };
  }

  private buildDonut(split: { label: string; amount: number }[]): void {
    const pick = (key: string) => split.find(r => r.label === key)?.amount ?? 0;
    const staff = pick('POS_HOME.SPLIT_STAFF');
    const owner = pick('POS_HOME.SPLIT_OWNER');
    const costs = split.reduce((sum, r) => sum + r.amount, 0) - staff - owner;

    const groups = [
      { label: 'POS_HOME.GROUP_STAFF', amount: staff, color: '#2a78d6' },
      { label: 'POS_HOME.GROUP_OWNER', amount: owner, color: '#eb6834' },
      { label: 'POS_HOME.GROUP_COSTS', amount: Math.max(costs, 0), color: '#1baf7a' }
    ].filter(g => g.amount > 0);

    this.donutTotal = groups.reduce((sum, g) => sum + g.amount, 0);

    let consumed = 0;
    this.donutSlices = groups.map(g => {
      const share = this.donutTotal > 0 ? g.amount / this.donutTotal : 0;
      const length = share * this.donutCircumference;
      const slice = {
        ...g,
        percent: Math.round(share * 100),
        dash: `${length.toFixed(2)} ${(this.donutCircumference - length).toFixed(2)}`,
        // Negative offset walks each arc forward from twelve o'clock.
        offset: -consumed
      };
      consumed += length;
      return slice;
    });
  }

  private buildTrend(rows: any[]): void {
    this.trendPoints = [];
    this.trendPath = '';
    this.trendArea = '';
    this.trendMax = 0;

    if (!rows.length) {
      return;
    }

    const amounts = rows.map(r => Number(r.amount ?? 0));
    // A flat zero series would divide by zero below; 1 keeps the line on the
    // baseline instead.
    const max = Math.max(...amounts, 1);
    this.trendMax = Math.max(...amounts);

    const plotWidth = this.chartWidth - this.padLeft - this.padRight;
    const plotHeight = this.chartHeight - this.padTop - this.padBottom;
    const step = rows.length > 1 ? plotWidth / (rows.length - 1) : 0;

    this.trendPoints = rows.map((row, i) => ({
      x: this.padLeft + step * i,
      y: this.padTop + plotHeight - (Number(row.amount ?? 0) / max) * plotHeight,
      date: row.date,
      amount: Number(row.amount ?? 0)
    }));

    this.trendPath = this.trendPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

    const baseline = this.padTop + plotHeight;
    const first = this.trendPoints[0];
    const last = this.trendPoints[this.trendPoints.length - 1];
    this.trendArea = `${this.trendPath} L${last.x.toFixed(1)},${baseline} L${first.x.toFixed(1)},${baseline} Z`;

    // Axis labels live in HTML, not in the SVG: the plot is stretched to fit
    // its box (preserveAspectRatio="none"), which would squash any text drawn
    // inside it.
    this.trendYTicks = [this.shortMoney(max), this.shortMoney(max / 2), '0'];

    const tickCount = Math.min(5, rows.length);
    this.trendXTicks = [];
    for (let i = 0; i < tickCount; i++) {
      const index = Math.round((i / (tickCount - 1 || 1)) * (rows.length - 1));
      this.trendXTicks.push({
        label: this.shortDate(rows[index].date),
        percent: rows.length > 1 ? (index / (rows.length - 1)) * 100 : 0
      });
    }
  }

  /** 1.2M / 340K / 900 - an axis has no room for full figures. */
  private shortMoney(value: number): string {
    if (value >= 1_000_000) {
      return (value / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
    }
    if (value >= 1_000) {
      return Math.round(value / 1_000) + 'K';
    }
    return String(Math.round(value));
  }

  private shortDate(value: any): string {
    const date = new Date(value);
    return isNaN(date.getTime())
      ? String(value ?? '')
      : `${date.getDate()}/${date.getMonth() + 1}`;
  }

  onTrendHover(point: { x: number; y: number; date: string; amount: number } | null): void {
    this.hoveredPoint = point;
    this.cdr.markForCheck();
  }

  /** Change against yesterday, as a whole percent. Null when yesterday took nothing. */
  get revenueChange(): number | null {
    const today = Number(this.summary?.todayRevenue ?? 0);
    const yesterday = Number(this.summary?.yesterdayRevenue ?? 0);
    if (!yesterday) {
      return null;
    }
    return Math.round(((today - yesterday) / yesterday) * 100);
  }

  money(value: any): string {
    const n = Number(value ?? 0);
    return n.toLocaleString('en-US');
  }

}

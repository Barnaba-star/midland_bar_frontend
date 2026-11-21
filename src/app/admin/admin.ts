import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { SidenavItem } from '../Utils/component/main-sidenav-component/model';
import { MainSidenav2 } from '../Utils/component/main-sidenav2/main-sidenav2';
import { Authentication } from '../Utils/services/authentication';
import { ADMIN_MANAGE_ROLES, ADMIN_ROLES, ADMIN_ROOT_ONLY_ROLES, adminLanding } from './admin-role.guard';

/**
 * The third area, beside POS and Settings.
 *
 * Settings is how the system is configured - roles, branches, regions,
 * percentages. This is the running of it: what branches are telling us, and
 * what we are telling them back. Putting the two together would have made a
 * fifteen-item Settings menu out of two jobs that are not configuration.
 */
@Component({
  selector: 'app-admin',
  imports: [RouterOutlet, CommonModule, MainSidenav2],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Admin implements OnInit {

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private visibility: Authentication,
    private cdr: ChangeDetectorRef,
  ) {
    // A tick changed in Settings > Role: the menu shows it at once.
    this.visibility.accessChanged.subscribe(() => this.cdr.markForCheck());
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.isHome = this.route.firstChild === null;
        this.cdr.markForCheck();
      });
  }

  ngOnInit(): void {
    this.router.navigate([adminLanding(this.visibility)]);
  }

  isHome = true;

  private readonly adminRoles = ADMIN_ROLES;
  private readonly rootOnlyRoles = ADMIN_ROOT_ONLY_ROLES;
  private readonly manageRoles = ADMIN_MANAGE_ROLES;

  menuItems: SidenavItem[] = [
    {
      label: 'ADMIN_MENU.MESSAGES',
      icon: 'announce',
      route: '/admin/messages', ui: 'TAB_ADMIN_MESSAGES',
      roles: this.adminRoles
    },
    {
      label: 'ADMIN_MENU.GUIDANCE',
      icon: 'guidelines',
      route: '/admin/guidance', ui: 'TAB_ADMIN_GUIDANCE',
      roles: this.adminRoles
    },
    {
      label: 'SETTINGS_MENU.ERRORS',
      icon: 'warning',
      route: '/admin/errors', ui: 'TAB_ADMIN_ERRORS',
      roles: this.adminRoles
    },
    {
      label: 'SETTINGS_MENU.AUDIT',
      icon: 'history',
      route: '/admin/audit', ui: 'TAB_ADMIN_AUDIT',
      roles: this.adminRoles
    },
    {
      label: 'SETTINGS_MENU.EXPIRING',
      icon: 'calender',
      route: '/admin/expiring', ui: 'TAB_ADMIN_EXPIRING',
      roles: this.adminRoles
    },
    {
      label: 'SETTINGS_MENU.PAYMENTS',
      icon: 'payment',
      route: '/admin/payments', ui: 'TAB_ADMIN_PAYMENTS',
      roles: this.manageRoles
    },
    {
      label: 'SETTINGS_MENU.PAYROLL',
      icon: 'pay',
      route: '/admin/payroll', ui: 'TAB_ADMIN_PAYROLL',
      roles: this.manageRoles
    },
    {
      label: 'SETTINGS_MENU.REGIONS',
      icon: 'office',
      route: '/admin/regions', ui: 'TAB_ADMIN_REGIONS',
      roles: this.rootOnlyRoles
    }
  ];

  getItems(menu: SidenavItem[]) {
    return this.visibility.filteredMenuItems(menu);
  }
}

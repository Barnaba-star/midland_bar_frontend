import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { Router, RouterOutlet, ActivatedRoute, NavigationEnd  } from '@angular/router';
import { SidenavItem } from '../Utils/component/main-sidenav-component/model';
import { MainSidenavComponent } from "../Utils/component/main-sidenav-component/main-sidenav-component";
import { filter } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { Authentication } from '../Utils/services/authentication';
import { MainSidenav2 } from "../Utils/component/main-sidenav2/main-sidenav2";
import { TranslatePipe } from '@ngx-translate/core';
import { SETTINGS_MANAGE_ROLES, SETTINGS_ROLES, SETTINGS_ROOT_ONLY_ROLES, settingsLandingRoute } from './settings-role.guard';

@Component({
  selector: 'app-settings',
  imports: [RouterOutlet,  CommonModule, MainSidenav2, TranslatePipe],
  templateUrl: './settings.html',
  styleUrl: './settings.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Settings implements OnInit{
constructor(private router: Router, private route: ActivatedRoute, private visibility:Authentication,
  private cdr: ChangeDetectorRef) {
    // A tick changed in Settings > Role: the menu shows it at once.
    this.visibility.accessChanged.subscribe(() => this.cdr.markForCheck());
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.checkIfHome();
        this.cdr.markForCheck();
      });
}
  ngOnInit(): void {
    // STAFF can't open Role, so land everyone on their own first section.
    this.router.navigate([
        settingsLandingRoute(this.visibility)
      ]);
  }

isHome = true;
// ROOT sees every section; DIRECTOR sees Role, Branch and Users; STAFF
// only sees Branch.
private readonly settingsRoles = SETTINGS_ROLES;
private readonly manageRoles = SETTINGS_MANAGE_ROLES;
private readonly rootOnlyRoles = SETTINGS_ROOT_ONLY_ROLES;
menuItems: SidenavItem[] = [
      {
        label: 'SETTINGS_MENU.ROLE',
        icon: 'role',
        route: '/settings/role', ui: 'TAB_SYS_ROLE',
        roles: this.manageRoles
      },
      {
        label: 'SETTINGS_MENU.BRANCH',
        icon: 'office',
        route: '/settings/node', ui: 'TAB_SYS_BRANCH',
        roles: this.settingsRoles
      },
      {
        label: 'SETTINGS_MENU.USERS',
        icon: 'user',
        route: '/settings/users', ui: 'TAB_SYS_USERS',
        roles: this.manageRoles
      },
      {
        label: 'SETTINGS_MENU.CATALOG',
        icon: 'bar',
        route: '/settings/catalog', ui: 'TAB_SYS_CATALOG',
        roles: this.settingsRoles
      },
      {
        label: 'SETTINGS_MENU.COMMISSION',
        icon: 'commission',
        route: '/settings/commission', ui: 'TAB_SYS_COMMISSION',
        // STAFF see it too, but the backend narrows it to their own earnings
        roles: this.settingsRoles
      },
      {
        label: 'SETTINGS_MENU.SCREEN',
        icon: 'permission',
        route: '/settings/screen', ui: 'TAB_SYS_PERMISSIONS',
        roles: this.rootOnlyRoles
      },
      {
        label: 'SETTINGS_MENU.PERMISSIONS',
        icon: 'permission',
        route: '/settings/permissions', ui: 'TAB_SYS_PERMISSIONS',
        roles: this.rootOnlyRoles
      },


   {
        label: 'SETTINGS_MENU.CONFIG',
        icon: 'setting',
        route: '/settings/configuration', ui: 'TAB_SYS_CONFIG',
        roles: this.rootOnlyRoles
      },
       {
        label: 'SETTINGS_MENU.STORAGE',
        icon: 'save',
        route: '/settings/storage', ui: 'TAB_SYS_STORAGE',
        roles: this.rootOnlyRoles
      },
      {
        // Mfumo - BaronixTZ's commission per branch (owner, 2026-12-10).
        label: 'SETTINGS_MENU.MFUMO',
        icon: 'commission',
        route: '/settings/mfumo', ui: 'TAB_SYS_CONFIG',
        roles: this.rootOnlyRoles
      },
      {
        // Jicho - the huduma this branch's camera computer reports (owner, 2026-12-31).
        label: 'SETTINGS_MENU.JICHO',
        icon: 'more',
        route: '/settings/jicho', ui: 'MENU_SETTINGS',
        roles: this.settingsRoles
      }
];

getItems(menu: SidenavItem[]){
return this.visibility.filteredMenuItems(menu);
}



 goToNode() {
    this.router.navigate(['node']);
}

  private checkIfHome() {
    this.isHome = this.route.firstChild === null;
  }

}

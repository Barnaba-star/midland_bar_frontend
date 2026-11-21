import { Injectable } from '@angular/core';

export interface SearchItem {
  labelKey: string;
  route: string;
  icon: string;
  /** Settings > Role tick that must be on for search to offer this page (owner, 2026-11-20). */
  ui?: string;
}

/**
 * A static index of every navigable page in the app, independent of
 * whichever sidenav (pos / settings) happens to be active. Used to
 * power the header's quick-search / command-palette.
 */
@Injectable({ providedIn: 'root' })
export class GlobalSearchService {

  readonly index: SearchItem[] = [

    { labelKey: 'DASHBOARD.WELCOME', route: '/dashboard', icon: 'home' },

    { labelKey: 'MENU.STAFF', route: '/pos/barStaff', icon: 'person', ui: 'MENU_STAFF' },
    { labelKey: 'MENU.SERVICE', route: '/pos/barService', icon: 'service', ui: 'MENU_SERVICE' },
    { labelKey: 'MENU.STORE', route: '/pos/barStore', icon: 'store', ui: 'MENU_STORE' },
    { labelKey: 'MENU.STOCK_COUNT', route: '/pos/stockTake', icon: 'stock', ui: 'TAB_STORE_COUNT' },
    { labelKey: 'MENU.STOCK_CUT', route: '/pos/cut', icon: 'stock', ui: 'TAB_STORE_CUT' },
    { labelKey: 'MENU.SALES', route: '/pos/barSales', icon: 'payment2', ui: 'MENU_SALES' },
    { labelKey: 'MENU.REPORT', route: '/pos/barReports', icon: 'report', ui: 'MENU_REPORT' },
    { labelKey: 'MENU.SETTING', route: '/pos/barSetting', icon: 'setting', ui: 'MENU_POS_SETTING' },

    { labelKey: 'SETTINGS_MENU.ROLE', route: '/settings/role', icon: 'role', ui: 'TAB_SYS_ROLE' },
    { labelKey: 'SETTINGS_MENU.BRANCH', route: '/settings/node', icon: 'office', ui: 'TAB_SYS_BRANCH' },
    { labelKey: 'SETTINGS_MENU.USERS', route: '/settings/users', icon: 'user', ui: 'TAB_SYS_USERS' },
    { labelKey: 'SETTINGS_MENU.PERMISSIONS', route: '/settings/permissions', icon: 'permission', ui: 'TAB_SYS_PERMISSIONS' },
    { labelKey: 'SETTINGS_MENU.CONFIG', route: '/settings/configuration', icon: 'setting', ui: 'TAB_SYS_CONFIG' },
    { labelKey: 'SETTINGS_MENU.STORAGE', route: '/settings/storage', icon: 'save', ui: 'TAB_SYS_STORAGE' },
  ];
}

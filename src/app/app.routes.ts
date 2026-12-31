import { Routes } from '@angular/router';
import { posFullAccessGuard, posNoCashierGuard, posNoStoreKeeperGuard } from './pos/pos-role.guard';
import { settingsGuard, settingsLandingRoute, settingsManageGuard, settingsRootOnlyGuard } from './settings/settings-role.guard';
import { adminGuard, adminLanding, adminManageGuard, adminRootOnlyGuard } from './admin/admin-role.guard';
import { staffSellLockGuard } from './pos/bar-staff-sell/staff-sell-lock';
import { stationGuard, supervisorGuard } from './pos/bar-supervisor/supervisor-role.guard';
import { uiGate } from './Utils/services/ui-gate';

export const routes: Routes = [

  {
    path: 'settings',
    canActivate: [staffSellLockGuard, uiGate('MENU_SETTINGS', '/pos', settingsGuard)],
    loadComponent: () => import('./settings/settings').then(m => m.Settings),
    children: [

      {
        path: 'users',
        canActivate: [uiGate('TAB_SYS_USERS', settingsLandingRoute, settingsManageGuard)],
        loadComponent: () =>import('./settings/users-setting/users-setting').then(m => m.UsersSetting)
      },
       {
        path: 'node',
        canActivate: [uiGate('TAB_SYS_BRANCH', settingsLandingRoute)],
        loadComponent: () =>import('./settings/node-setting/node-setting').then(m => m.NodeSetting)
      },
      {
        path: 'role',
        canActivate: [uiGate('TAB_SYS_ROLE', settingsLandingRoute, settingsManageGuard)],
        loadComponent: () =>import('./settings/role-setting/role-setting').then(m => m.RoleSetting)
      },
      {
        // Main office's drink catalog (owner, 2026-11-14).
        path: 'catalog',
        canActivate: [uiGate('TAB_SYS_CATALOG', settingsLandingRoute)],
        loadComponent: () => import('./settings/catalog-setting/catalog-setting').then(m => m.CatalogSetting)
      },
      {
        path: 'commission',
        canActivate: [uiGate('TAB_SYS_COMMISSION', settingsLandingRoute)],
        loadComponent: () => import('./settings/commission-setting/commission-setting').then(m => m.CommissionSetting)
      },
      {
        path: 'permissions',
        canActivate: [uiGate('TAB_SYS_PERMISSIONS', settingsLandingRoute, settingsRootOnlyGuard)],
        loadComponent: () => import('./settings/permission-setting/permission-setting').then(m => m.PermissionSetting)
      },
      {
        // Screen Access (owner, 2026-12-04, as in CRFS): per-role on/off of menus, tabs and buttons.
        path: 'screen',
        canActivate: [uiGate('TAB_SYS_PERMISSIONS', settingsLandingRoute, settingsRootOnlyGuard)],
        loadComponent: () => import('./settings/screen-access/screen-access').then(m => m.ScreenAccess)
      },
       {
        path: 'configuration',
        canActivate: [uiGate('TAB_SYS_CONFIG', settingsLandingRoute, settingsRootOnlyGuard)],
        loadComponent: () => import('./settings/configuration/configuration').then(m => m.Configuration)
      },
       {
        path: 'storage',
        canActivate: [uiGate('TAB_SYS_STORAGE', settingsLandingRoute, settingsRootOnlyGuard)],
        loadComponent: () => import('./settings/storage-setting/storage-setting').then(m => m.StorageSetting)
      },
      {
        // Mfumo - BaronixTZ's commission per branch (owner, 2026-12-10).
        path: 'mfumo',
        canActivate: [uiGate('TAB_SYS_CONFIG', settingsLandingRoute, settingsRootOnlyGuard)],
        loadComponent: () => import('./settings/mfumo-setting/mfumo-setting').then(m => m.MfumoSetting)
      },
      {
        // Jicho - the huduma this branch's camera computer reports, ticked per camera (owner, 2026-12-31).
        path: 'jicho',
        canActivate: [uiGate('MENU_SETTINGS', settingsLandingRoute)],
        loadComponent: () => import('./pos/jicho/jicho').then(m => m.Jicho)
      },
    ]
  },
  {
    // The third area. Settings is how the system is configured; this is the
    // running of it - what branches are telling us, and what we publish back.
    path: 'admin',
    canActivate: [staffSellLockGuard, uiGate('MENU_ADMIN', '/pos', adminGuard)],
    loadComponent: () => import('./admin/admin').then(m => m.Admin),
    children: [
      {
        path: 'messages',
        canActivate: [uiGate('TAB_ADMIN_MESSAGES', adminLanding)],
        loadComponent: () => import('./admin/message-admin/message-admin').then(m => m.MessageAdmin)
      },
      {
        path: 'guidance',
        canActivate: [uiGate('TAB_ADMIN_GUIDANCE', adminLanding)],
        loadComponent: () => import('./admin/guidance-admin/guidance-admin').then(m => m.GuidanceAdmin)
      },
      {
        // Moved here from Settings: watching the platform, not configuring it.
        path: 'errors',
        canActivate: [uiGate('TAB_ADMIN_ERRORS', adminLanding)],
        loadComponent: () => import('./settings/error-setting/error-setting').then(m => m.ErrorSetting)
      },
      {
        path: 'audit',
        canActivate: [uiGate('TAB_ADMIN_AUDIT', adminLanding)],
        loadComponent: () => import('./settings/audit-setting/audit-setting').then(m => m.AuditSetting)
      },
      {
        path: 'expiring',
        canActivate: [uiGate('TAB_ADMIN_EXPIRING', adminLanding)],
        loadComponent: () => import('./settings/expiring-setting/expiring-setting').then(m => m.ExpiringSetting)
      },
      {
        // Regions are platform-wide: ROOT, plus any role ticked for TAB_ADMIN_REGIONS.
        path: 'regions',
        canActivate: [uiGate('TAB_ADMIN_REGIONS', adminLanding, adminRootOnlyGuard)],
        loadComponent: () => import('./settings/region-setting/region-setting').then(m => m.RegionSetting)
      },
      {
        // Money in (subscriptions) - ROOT and DIRECTOR only, not the ADMIN role.
        path: 'payments',
        canActivate: [uiGate('TAB_ADMIN_PAYMENTS', adminLanding, adminManageGuard)],
        loadComponent: () => import('./settings/payment-setting/payment-setting').then(m => m.PaymentSetting)
      },
      {
        // Who gets paid what this month, in the shape it goes to a bank.
        // Same gate as Payments: it is the same money, listed by person.
        path: 'payroll',
        canActivate: [uiGate('TAB_ADMIN_PAYROLL', adminLanding, adminManageGuard)],
        loadComponent: () => import('./settings/payroll-setting/payroll-setting').then(m => m.PayrollSetting)
      },
    ]
  },
{
  path: '',
  loadComponent: () => import('./landing/landing').then(m => m.Landing)
},
{
  // Download the Android app.
  path: 'app',
  loadComponent: () => import('./download/download').then(m => m.Download)
},
{
  // An agent's own page from his SMS / WhatsApp link - public, no login (owner, 2026-12-09).
  path: 'agent/:token',
  loadComponent: () => import('./agent-page/agent-page').then(m => m.AgentPage)
},
{
  // His own sign-in: code + phone (owner, 2026-12-10).
  path: 'agent',
  loadComponent: () => import('./agent-page/agent-page').then(m => m.AgentPage)
},
{
  // The customers' window behind a table's QR card - public, no login (owner, 2026-11-09).
  path: 'meza/:token',
  loadComponent: () => import('./customer-table/customer-table').then(m => m.CustomerTable)
},
{
  // Burudani TV: the bar's TV - football, offers, a message (owner, 2026-11-27). Public, no login.
  path: 'tv/:token',
  loadComponent: () => import('./burudani-tv/burudani-tv').then(m => m.BurudaniTv)
},
{
  // A staff member's own app behind their QR in POS > Watumishi - no login (owner, 2026-11-14).
  path: 'm/:token',
  loadComponent: () => import('./staff-app/staff-app').then(m => m.StaffApp)
},
{
  path: 'login',
  loadComponent: () => import('./login/login').then(m => m.Login)
},
{
  path: 'dashboard',
  // The store keeper has no Dashboard cards; the logo and "home" bring them back to the Store.
  canActivate: [staffSellLockGuard, posNoStoreKeeperGuard],
  loadComponent: () => import('./dashboard/dashboard').then(m => m.Dashboard)
},
{
  // Where orders written at Staff Sell wait until the supervisor receives
  // them - the SUPERVISOR's whole app, and a screen managers can open.
  path: 'supervisor',
  canActivate: [staffSellLockGuard, stationGuard(uiGate('MENU_ORDERS', '/pos', supervisorGuard))],
  loadComponent: () => import('./pos/bar-supervisor/bar-supervisor').then(m => m.BarSupervisor)
},
{
  // A module of its own beside POS, Settings and Admin: a staff member types
  // their code and works their own bills.
  path: 'staff-sell',
  loadComponent: () => import('./pos/bar-staff-sell/bar-staff-sell').then(m => m.BarStaffSell)
},

   {
    path: 'pos',
    canActivate: [staffSellLockGuard],
    loadComponent: () => import('./pos/pos').then(m => m.Pos),
    children: [

      {
        path: 'barSetting',
        canActivate: [uiGate('MENU_POS_SETTING', '/pos', posFullAccessGuard)],
        loadComponent: () =>import('./pos/bar-setting/bar-setting').then(m => m.BarSetting)
      },
      {
        path: 'barStaff',
        canActivate: [uiGate('MENU_STAFF', '/pos', posNoCashierGuard, posNoStoreKeeperGuard)],
        loadComponent:()=>import('./pos/bar-staff/bar-staff').then(m=>m.BarStaff)
      },
       {
        path: 'barService',
        canActivate: [uiGate('MENU_SERVICE', '/pos', posNoStoreKeeperGuard)],
        loadComponent:()=>import('./pos/bar-service/bar-service').then(m=>m.BarService)
      },
       {
        path: 'barSales',
        canActivate: [uiGate('MENU_SALES', '/pos', posNoStoreKeeperGuard)],
        loadComponent:()=>import('./pos/bar-sales/bar-sales').then(m=>m.BarSales)
      },
        {
        path: 'barReports',
        canActivate: [uiGate('MENU_REPORT', '/pos', posNoStoreKeeperGuard)],
        loadComponent:()=>import('./pos/bar-reports/bar-reports').then(m=>m.BarReports)
      },
       {
        path: 'barStore',
        canActivate: [uiGate('MENU_STORE', '/pos', posNoCashierGuard)],
        loadComponent:()=>import('./pos/bar-store/bar-store').then(m=>m.BarStore)
      },
      {
        // The stock count on its own, for whoever may correct the store
        // (the store keeper included) - it also stays inside Reports.
        path: 'stockTake',
        redirectTo: '/pos/barStore?tab=count'
      },
      {
        // Kugawanya nyama: meat cut and the pieces counted into stock (owner, 2026-11-14).
        path: 'cut',
        redirectTo: '/pos/barStore?tab=cut'
      },
      {
        // Suppliers, purchase orders and buying prices (VIEW_STORE on the backend).
        path: 'suppliers',
        redirectTo: '/pos/barStore?tab=suppliers'
      },
      {
        // Jack Point removed everywhere (owner, 2026-12-09); old links land on POS.
        path: 'jackPoint',
        redirectTo: '/pos'
      },
      {
        // Burudani TV, its own window (owner, 2026-11-28): CEO, MANAGER, main office.
        // Now a tab of Ofa na Burudani (owner, 2026-12-04); old links land there.
        path: 'burudani',
        redirectTo: '/pos/madeni?tab=burudani'
      },
      {
        // Ofa (was Madeni na Ofa; debts taken out 2026-12-03). Path kept for old links and ticks.
        path: 'madeni',
        canActivate: [uiGate('MENU_DEBTS|MENU_BURUDANI', '/pos', posNoStoreKeeperGuard)],
        loadComponent:()=>import('./pos/debts/debts').then(m=>m.Debts)
      },
      {
        // Open to every POS role except CASHIER, who only works the till.
        path: 'barSupport',
        canActivate: [uiGate('MENU_SUPPORT', '/pos', posNoCashierGuard, posNoStoreKeeperGuard)],
        loadComponent:()=>import('./pos/bar-support/bar-support').then(m=>m.BarSupport)
      },
      {
        path: 'barHelp',
        redirectTo: '/pos/barSupport?tab=help'
      },

    ]
  },

];

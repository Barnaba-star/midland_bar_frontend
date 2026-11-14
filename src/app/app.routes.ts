import { Routes } from '@angular/router';
import { posFullAccessGuard, posNoCashierGuard, posNoStoreKeeperGuard, stockCountGuard, stockCutGuard } from './pos/pos-role.guard';
import { settingsGuard, settingsManageGuard, settingsRootOnlyGuard } from './settings/settings-role.guard';
import { adminGuard, adminManageGuard, adminRootOnlyGuard } from './admin/admin-role.guard';
import { staffSellLockGuard } from './pos/bar-staff-sell/staff-sell-lock';
import { supervisorGuard } from './pos/bar-supervisor/supervisor-role.guard';

export const routes: Routes = [

  {
    path: 'settings',
    canActivate: [staffSellLockGuard, settingsGuard],
    loadComponent: () => import('./settings/settings').then(m => m.Settings),
    children: [

      {
        path: 'users',
        canActivate: [settingsManageGuard],
        loadComponent: () =>import('./settings/users-setting/users-setting').then(m => m.UsersSetting)
      },
       {
        path: 'node',
        loadComponent: () =>import('./settings/node-setting/node-setting').then(m => m.NodeSetting)
      },
      {
        path: 'role',
        canActivate: [settingsManageGuard],
        loadComponent: () =>import('./settings/role-setting/role-setting').then(m => m.RoleSetting)
      },
      {
        // Main office's drink catalog (owner, 2026-11-14).
        path: 'catalog',
        loadComponent: () => import('./settings/catalog-setting/catalog-setting').then(m => m.CatalogSetting)
      },
      {
        path: 'commission',
        loadComponent: () => import('./settings/commission-setting/commission-setting').then(m => m.CommissionSetting)
      },
      {
        path: 'permissions',
        canActivate: [settingsRootOnlyGuard],
        loadComponent: () => import('./settings/permission-setting/permission-setting').then(m => m.PermissionSetting)
      },
       {
        path: 'configuration',
        canActivate: [settingsRootOnlyGuard],
        loadComponent: () => import('./settings/configuration/configuration').then(m => m.Configuration)
      },
       {
        path: 'storage',
        canActivate: [settingsRootOnlyGuard],
        loadComponent: () => import('./settings/storage-setting/storage-setting').then(m => m.StorageSetting)
      },
    ]
  },
  {
    // The third area. Settings is how the system is configured; this is the
    // running of it - what branches are telling us, and what we publish back.
    path: 'admin',
    canActivate: [staffSellLockGuard, adminGuard],
    loadComponent: () => import('./admin/admin').then(m => m.Admin),
    children: [
      {
        path: 'messages',
        loadComponent: () => import('./admin/message-admin/message-admin').then(m => m.MessageAdmin)
      },
      {
        path: 'guidance',
        loadComponent: () => import('./admin/guidance-admin/guidance-admin').then(m => m.GuidanceAdmin)
      },
      {
        // Moved here from Settings: watching the platform, not configuring it.
        path: 'errors',
        loadComponent: () => import('./settings/error-setting/error-setting').then(m => m.ErrorSetting)
      },
      {
        path: 'audit',
        loadComponent: () => import('./settings/audit-setting/audit-setting').then(m => m.AuditSetting)
      },
      {
        path: 'expiring',
        loadComponent: () => import('./settings/expiring-setting/expiring-setting').then(m => m.ExpiringSetting)
      },
      {
        // Regions are platform-wide - still ROOT only.
        path: 'regions',
        canActivate: [adminRootOnlyGuard],
        loadComponent: () => import('./settings/region-setting/region-setting').then(m => m.RegionSetting)
      },
      {
        // Money in (subscriptions) - ROOT and DIRECTOR only, not the ADMIN role.
        path: 'payments',
        canActivate: [adminManageGuard],
        loadComponent: () => import('./settings/payment-setting/payment-setting').then(m => m.PaymentSetting)
      },
      {
        // Who gets paid what this month, in the shape it goes to a bank.
        // Same gate as Payments: it is the same money, listed by person.
        path: 'payroll',
        canActivate: [adminManageGuard],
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
  // The customers' window behind a table's QR card - public, no login (owner, 2026-11-09).
  path: 'meza/:token',
  loadComponent: () => import('./customer-table/customer-table').then(m => m.CustomerTable)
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
  canActivate: [staffSellLockGuard, supervisorGuard],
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
        canActivate: [posFullAccessGuard],
        loadComponent: () =>import('./pos/bar-setting/bar-setting').then(m => m.BarSetting)
      },
      {
        path: 'barStaff',
        canActivate: [posNoCashierGuard, posNoStoreKeeperGuard],
        loadComponent:()=>import('./pos/bar-staff/bar-staff').then(m=>m.BarStaff)
      },
       {
        path: 'barService',
        canActivate: [posNoStoreKeeperGuard],
        loadComponent:()=>import('./pos/bar-service/bar-service').then(m=>m.BarService)
      },
       {
        path: 'barSales',
        canActivate: [posNoStoreKeeperGuard],
        loadComponent:()=>import('./pos/bar-sales/bar-sales').then(m=>m.BarSales)
      },
        {
        path: 'barReports',
        canActivate: [posNoStoreKeeperGuard],
        loadComponent:()=>import('./pos/bar-reports/bar-reports').then(m=>m.BarReports)
      },
       {
        path: 'barStore',
        canActivate: [posNoCashierGuard],
        loadComponent:()=>import('./pos/bar-store/bar-store').then(m=>m.BarStore)
      },
      {
        // The stock count on its own, for whoever may correct the store
        // (the store keeper included) - it also stays inside Reports.
        path: 'stockTake',
        canActivate: [stockCountGuard],
        loadComponent:()=>import('./pos/stock-take/stock-take-page').then(m=>m.StockTakePage)
      },
      {
        // Kugawanya nyama: meat cut and the pieces counted into stock (owner, 2026-11-14).
        path: 'cut',
        canActivate: [stockCutGuard],
        loadComponent:()=>import('./pos/stock-cut/stock-cut').then(m=>m.StockCutPage)
      },
      {
        // Suppliers, purchase orders and buying prices (VIEW_STORE on the backend).
        path: 'suppliers',
        canActivate: [posNoCashierGuard],
        loadComponent:()=>import('./pos/suppliers/suppliers').then(m=>m.Suppliers)
      },
      {
        // Jack Point, the waiters' game: CEO, MANAGER, ACCOUNTANT (MANAGE_JACK_POINT on the backend).
        path: 'jackPoint',
        canActivate: [posNoStoreKeeperGuard],
        loadComponent:()=>import('./pos/jack-point/jack-point').then(m=>m.JackPointPage)
      },
      {
        // Customers' debts: CEO, MANAGER and CASHIER (VIEW_DEBT on the backend).
        path: 'madeni',
        canActivate: [posNoStoreKeeperGuard],
        loadComponent:()=>import('./pos/debts/debts').then(m=>m.Debts)
      },
      {
        // Open to every POS role except CASHIER, who only works the till.
        path: 'barSupport',
        canActivate: [posNoCashierGuard, posNoStoreKeeperGuard],
        loadComponent:()=>import('./pos/bar-support/bar-support').then(m=>m.BarSupport)
      },
      {
        path: 'barHelp',
        canActivate: [posNoCashierGuard, posNoStoreKeeperGuard],
        loadComponent:()=>import('./pos/bar-help/bar-help').then(m=>m.BarHelp)
      },

    ]
  },

];

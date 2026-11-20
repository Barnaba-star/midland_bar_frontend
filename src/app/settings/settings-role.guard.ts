import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Authentication } from '../Utils/services/authentication';
import { firstSeen } from '../Utils/services/ui-gate';

// Who reaches Settings at all. CEO/MANAGER/CASHIER are sent back to POS.
export const SETTINGS_ROLES = ['ROOT', 'DIRECTOR', 'STAFF', 'ADMIN'];

// Role + Users: ROOT, DIRECTOR and ADMIN (ADMIN below its own role - backend). STAFF only gets Branch.
export const SETTINGS_MANAGE_ROLES = ['ROOT', 'DIRECTOR', 'ADMIN'];

// Permission, Config and Storage are ROOT only.
export const SETTINGS_ROOT_ONLY_ROLES = ['ROOT'];

const hasAnyRole = (auth: Authentication, roles: string[]): boolean =>
  roles.some(role => auth.hasRole(role));

// Where each role lands when they open Settings (or get bounced out of a
// section they can't see): the first section they're allowed to open.
export const SETTINGS_PAGES: [string, string][] = [
  ['TAB_SYS_ROLE', '/settings/role'], ['TAB_SYS_BRANCH', '/settings/node'], ['TAB_SYS_USERS', '/settings/users'],
  ['TAB_SYS_CATALOG', '/settings/catalog'], ['TAB_SYS_COMMISSION', '/settings/commission'],
];

export const settingsLandingRoute = (auth: Authentication): string => {
  if (auth.uiStrict() && !auth.hasRole('ROOT')) {
    return firstSeen(auth, SETTINGS_PAGES, '/pos');
  }
  return hasAnyRole(auth, SETTINGS_MANAGE_ROLES) ? '/settings/role' : '/settings/node';
};

// Hiding a sidenav item isn't enough on its own - the section could still
// be opened by typing its URL. The backend's @PreAuthorize checks remain
// the real security boundary.
const requireAnyRole = (roles: string[]): CanActivateFn => () => {
  const auth = inject(Authentication);
  const router = inject(Router);
  return hasAnyRole(auth, roles) ? true : router.createUrlTree([settingsLandingRoute(auth)]);
};

export const settingsGuard: CanActivateFn = () => {
  const auth = inject(Authentication);
  const router = inject(Router);
  return hasAnyRole(auth, SETTINGS_ROLES) ? true : router.createUrlTree(['/pos']);
};

export const settingsManageGuard = requireAnyRole(SETTINGS_MANAGE_ROLES);
export const settingsRootOnlyGuard = requireAnyRole(SETTINGS_ROOT_ONLY_ROLES);

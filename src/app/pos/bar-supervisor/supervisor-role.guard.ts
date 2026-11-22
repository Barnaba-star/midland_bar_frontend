import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Authentication } from '../../Utils/services/authentication';

/** Who may open the orders screen: the COUNTER, the CHEF (and an older SUPERVISOR), and the roles above them. */
/** The roles that are a place orders are received - each sees only its own (backend OrderStation). */
export const ORDER_STATIONS = ['COUNTER', 'CHEF', 'JUICE', 'BISS', 'SHISHER', 'POOL'];

export const SUPERVISOR_SCREEN_ROLES = [...ORDER_STATIONS, 'SUPERVISOR', 'ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER'];

export const supervisorGuard: CanActivateFn = () => {
  const auth = inject(Authentication);
  return SUPERVISOR_SCREEN_ROLES.some((r) => auth.hasRole(r)) ? true : inject(Router).createUrlTree(['/pos']);
};

/**
 * Someone who receives orders at a station (COUNTER, CHEF, BISS...) always
 * opens Oda za wahudumu - it is their whole job - even when the role's
 * "Menyu: Oda za Wahudumu" tick is off; without this a COUNTER was sent on to
 * POS and then Staff Sell, with no access there either (owner, 2026-11-22).
 */
export const stationGuard = (rest: CanActivateFn): CanActivateFn => (route, state) => {
  const auth = inject(Authentication);
  return [...ORDER_STATIONS, 'SUPERVISOR'].some((r) => auth.hasRole(r)) ? true : rest(route, state);
};

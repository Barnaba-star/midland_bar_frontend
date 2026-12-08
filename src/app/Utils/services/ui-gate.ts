import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Authentication } from './authentication';

/**
 * A page with its own tick in Settings > Role (owner, 2026-11-20). Once the
 * permissions in hand know about screens, the tick alone decides (someone
 * without it goes to [away]). Before that - an old token and no answer from
 * the backend yet - the page's old role guards still decide.
 */
export function uiGate(ui: string, away: string | ((auth: Authentication) => string), ...legacy: CanActivateFn[]): CanActivateFn {
  return (route: ActivatedRouteSnapshot, state: RouterStateSnapshot) => {
    const auth = inject(Authentication);
    const router = inject(Router);
    if (auth.uiStrict()) {
      // 'A|B': any one of the ticks opens it (Jack Point sits in Ofa na Burudani, owner 2026-12-08).
      return ui.split('|').some((u) => auth.canSee(u)) ? true : router.createUrlTree([typeof away === 'string' ? away : away(auth)]);
    }
    for (const g of legacy) {
      const r = g(route, state);
      if (r !== true) return r as boolean | UrlTree;
    }
    return true;
  };
}

/** The first of these pages this user has the tick for, else [fallback]. */
export function firstSeen(auth: Authentication, pages: [string, string][], fallback: string): string {
  const hit = pages.find(([ui]) => auth.canSee(ui));
  return hit ? hit[1] : fallback;
}

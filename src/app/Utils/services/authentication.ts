import { Injectable } from '@angular/core';
import { CookieService } from 'ngx-cookie-service';
import { JwtHelperService } from '@auth0/angular-jwt';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { MainSidenavComponent } from '../component/main-sidenav-component/main-sidenav-component';
import { SidenavItem } from '../component/main-sidenav-component/model';
import { TitleAction } from '../component/title/title.component';
import { environment } from '../enviroments/environment';
import { Observable, Subject } from 'rxjs';
import { Response, ResponseList, ResponsePage } from '../models/responces';
import { silent } from '../inteceptor/silent-request';



@Injectable({
  providedIn: 'root'
})
export class Authentication {
constructor(private cookieService:CookieService, private http:HttpClient){}
private jwtHelper = new JwtHelperService();
private baseURL = environment.baseApiUrl
private profilePicURL = `${this.baseURL}/attachment`

 createHeaders(): HttpHeaders {
    let headers = new HttpHeaders();
    const token = this.cookieService.get('bar_jwt_token');
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

setToken(token: string): void {
    this.cookieService.set('bar_jwt_token', token, 7, '/');
    // A different user means different roles, so anything filtered against
    // the old token has to go.
    this.clearRoleCaches();
    this.refreshAccess(true);
  }
 getToken(): string {
  const rawToken = this.cookieService.get('bar_jwt_token');
  return rawToken?.replace(/^"(.*)"$/, '$1');
}


removeToken(): void {
  // Signed out (or thrown out): the 30-second heartbeat would otherwise go on
  // without a token and come back "session expired" over the login screen.
  this.stopHeartbeat();
  this.cookieService.delete('bar_jwt_token', '/');
  // A COUNTER login kept aside while it sold on its own bills goes too, so
  // the next person on this browser is never handed back into it.
  try {
    localStorage.removeItem('bar_counter_login');
  } catch {
    // Storage blocked: nothing was kept.
  }
  this.clearRoleCaches();
}

private clearRoleCaches(): void {
  if (this.live && this.live.token !== this.getToken()) {
    this.live = null;
    this.liveAt = 0;
  }
  this.filteredMenuCache = new WeakMap<SidenavItem[], SidenavItem[]>();
  this.filteredTitleCache = new WeakMap<TitleAction[], TitleAction[]>();
}

getUsername(): string {
  const token = this.getToken();
  if (!token) {
    console.log('No Token Found');
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const username = decodedToken.sub;
  console.log('Username:', username);
  return username;
}

/** A staff member signed in with their staff code + PIN: Staff Sell only, their own bills. */
isStaffSession(): boolean {
  const token = this.getToken();
  if (!token) {
    return false;
  }
  try {
    return this.jwtHelper.decodeToken(token)?.type === 'STAFF';
  } catch {
    return false;
  }
}

/** That staff member's uid (only in a staff session). */
getStaffUid(): string {
  const token = this.getToken();
  if (!token) {
    return '';
  }
  try {
    return this.jwtHelper.decodeToken(token)?.staffUid ?? '';
  } catch {
    return '';
  }
}

/** That staff member's code (only in a staff session). */
getStaffCode(): string {
  const token = this.getToken();
  if (!token) {
    return '';
  }
  try {
    return this.jwtHelper.decodeToken(token)?.staffCode ?? '';
  } catch {
    return '';
  }
}

/** Main office (STAFF) helping in a customer's branch: they may look, not change anything. */
isViewOnly(): boolean {
  const token = this.getToken();
  if (!token) {
    return false;
  }
  try {
    return this.jwtHelper.decodeToken(token)?.viewOnly === true;
  } catch {
    return false;
  }
}

getFullName(): string {
  const token = this.getToken();
  if (!token) {
    console.log('No Token Found');
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const fullName = decodedToken.fullName;
  console.log('Full Name:', fullName);
  return fullName;
}

getEmail(): string {
  const token = this.getToken();
  if (!token) {
    console.log('No Token Found');
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const email = decodedToken.email;
  console.log('Email:', email);
  return email;
}



getRoles(): string {
  const token = this.getToken();
  if (!token) {
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const roles = decodedToken.roles;
  //console.log('Decoded roles:', roles);
  if (Array.isArray(roles)) {
    return roles.join(', ');
  } else if (typeof roles === 'string') {
    return roles;
  } else if (roles && typeof roles === 'object') {
    return roles.name || roles.role || '';
  } else {
    return '';
  }
}

hasRole(role: string): boolean {
  // The root account is known by its isRoot claim even without a ROOT role
  // row - without this its dashboard showed no modules at all.
  if (role === 'ROOT' && this.jwtHelper.decodeToken(this.getToken() || '')?.isRoot === true) {
    return true;
  }
  // Case-blind: a role added from Settings may be named "Juice" for JUICE.
  const wanted = role.toUpperCase();
  const roles = this.getRoles();
  const list: string[] = Array.isArray(roles) ? roles : roles.split(', ');
  return list.some((r) => String(r).toUpperCase() === wanted);
}

/**
 * True while the account is still on the password that was texted to it.
 * The backend reads the same claim and refuses everything but the change
 * itself, so this only decides where to send them - it is not the lock.
 */
mustChangePassword(): boolean {
  const token = this.getToken();
  if (!token) {
    return false;
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  return decodedToken?.mustChangePassword === true;
}

getUserUID():string{
 const token = this.getToken();
  if (!token) {
    console.log('No Token Found');
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const userUID = decodedToken.userUID;
  console.log('User UID:', userUID);
  return userUID;
}

getBranchUID():string{
 const token = this.getToken();
  if (!token) {
    console.log('No Token Found');
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const branchUID = decodedToken.branchUID;
  console.log('User UID:', branchUID);
  return branchUID;
}

getPermissions():string{
  const token = this.getToken();
  if(!token){
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const permissions:string[] =  decodedToken.permissions;
  const permissionsAsString = permissions.join();
  console.log('Permissions', permissions);
  return permissionsAsString;
}

/**
 * True when the token carries this permission, or the user is ROOT (who
 * passes every backend check without listing them). Frontend visibility
 * only - the backend's @PreAuthorize is the real boundary.
 */
hasPermission(permission: string): boolean {
  const token = this.getToken();
  if (!token) {
    return false;
  }
  try {
    const decoded = this.jwtHelper.decodeToken(token);
    if (decoded?.isRoot === true || this.hasRole('ROOT')) {
      return true;
    }
    const live = this.livePermissions(token);
    if (live) {
      return live.has(permission);
    }
    const permissions = decoded?.permissions;
    return Array.isArray(permissions) && permissions.includes(permission);
  } catch {
    return false;
  }
}

/**
 * True once the permissions in hand know about screens (MENU_/TAB_/BTN_ -
 * owner, 2026-11-20): from then on Settings > Role alone decides what shows.
 * Before that (an old token and no answer from the backend yet) the old
 * role rules still apply, so nobody is left with an empty menu.
 */
uiStrict(): boolean {
  const token = this.getToken();
  if (!token) return false;
  if (this.livePermissions(token)) return true;
  try {
    const p = this.jwtHelper.decodeToken(token)?.permissions;
    return Array.isArray(p) && p.some((n: string) => /^(MENU|TAB|BTN)_/.test(n));
  } catch {
    return false;
  }
}

/** A menu, tab or button with its own tick in Settings > Role; [legacy] is the old rule. */
canSee(ui: string, legacy: boolean | (() => boolean) = false): boolean {
  if (this.hasRole('ROOT')) return true;
  // "MENU_DEBTS|MENU_BURUDANI": either tick opens a merged menu (owner, 2026-12-04).
  if (this.uiStrict()) return ui.split('|').some((u) => this.hasPermission(u));
  return typeof legacy === 'function' ? legacy() : legacy;
}

/** Holds one of these (empty or missing list: everyone). */
hasAnyPermission(permissions?: string[] | null): boolean {
  return !permissions || permissions.length === 0 || permissions.some(p => this.hasPermission(p));
}

// What the backend says this user may do NOW (owner, 2026-11-20): Settings >
// Role ticks a menu, tab or button on or off and it shows or hides without
// signing in again. Read at start, then at most once a minute on navigation;
// kept in localStorage against the token so a reload starts with it.
private live: { token: string; set: Set<string> } | null = null;
private liveAt = 0;
private liveLoading = false;
/** Bumped whenever the live list changes - pages that cache can watch it. */
accessVersion = 0;
private static readonly LIVE_KEY = 'bar_live_access';

private livePermissions(token: string): Set<string> | null {
  if (this.live && this.live.token === token) {
    return this.live.set;
  }
  try {
    const raw = localStorage.getItem(Authentication.LIVE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved?.token === token && Array.isArray(saved.permissions)) {
        this.live = { token, set: new Set<string>(saved.permissions) };
        return this.live.set;
      }
    }
  } catch {
    // Storage blocked: the token's list is used.
  }
  return null;
}

/** Asks the backend for the current list; force skips the one-minute wait. */
refreshAccess(force = false): void {
  const token = this.getToken();
  // Staff Sell (code + PIN): no role ticks to load - the backend says 403.
  if (!token || this.liveLoading || this.isStaffSession()) {
    return;
  }
  if (!force && Date.now() - this.liveAt < 60_000) {
    return;
  }
  this.liveLoading = true;
  this.liveAt = Date.now();
  this.http.get<any>(`${this.baseURL}/role/myAccess`, { headers: this.createHeaders(), context: silent() }).subscribe({
    next: (res) => {
      this.liveLoading = false;
      const list: string[] = Array.isArray(res?.permissions) ? res.permissions : [];
      const before = this.live && this.live.token === token ? [...this.live.set].sort().join() : '';
      this.live = { token, set: new Set<string>(list) };
      try {
        localStorage.setItem(Authentication.LIVE_KEY, JSON.stringify({ token, permissions: list }));
      } catch {
        // Storage blocked: kept in memory only.
      }
      if ([...this.live.set].sort().join() !== before) {
        this.accessVersion++;
        this.clearRoleCaches();
        this.accessChanged.next(this.accessVersion);
      }
    },
    error: () => {
      this.liveLoading = false;
    }
  });
}

/** Fires when the live list changed, so open pages can rebuild their menus and tabs. */
readonly accessChanged = new Subject<number>();

getTenantId(): string {
  const token = this.getToken();
  if (!token) {
    console.log('No Token Found');
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const tenantId = decodedToken.tenantId;
  console.log('Username:', tenantId);
  return tenantId;
}

getActions():string{
  const token = this.getToken();
  if(!token){
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const actions:string[] =  decodedToken.actions;
  const actionsAsString = actions.join();
  console.log('Actions', actions);
  return actionsAsString;
}

getPersonnelName():string{
  const token = this.getToken();
  if(!token){
    return '';
  }
  const decodedToken = this.jwtHelper.decodeToken(token);
  const personnelUID:string =  decodedToken.personnelUID;
  console.log('Personnel Uid', personnelUID);
  return personnelUID;
}



// Both of these are called straight from templates, so they run on every
// change detection pass. Returning a fresh array each time made every pass
// look like a changed @Input to the component being fed - which is what sent
// app-title2 into an endless ngOnChanges loop (NG0103). The result only
// depends on the caller's own (fixed) array and the roles in the token, so
// it is cached against that array.
private filteredMenuCache = new WeakMap<SidenavItem[], SidenavItem[]>();
private filteredTitleCache = new WeakMap<TitleAction[], TitleAction[]>();

filteredMenuItems(menuItems:SidenavItem[]): SidenavItem[] {
  const cached = this.filteredMenuCache.get(menuItems);
  if (cached) {
    return cached;
  }

  const filtered = menuItems
    .filter(item => this.menuItemAllowed(item))
    .map(item => ({
      ...item,
      children: item.children?.filter(child => this.menuItemAllowed(child))
    }))
    .filter(item =>
      !item.children || item.children.length > 0 || item.route
    );

  this.filteredMenuCache.set(menuItems, filtered);
  return filtered;
}

/** An item shows when the user holds one of its roles (if it lists any) and one of its permissions (if it lists any). */
private menuItemAllowed(item: SidenavItem): boolean {
  const legacy = () => (!item.roles || item.roles.some(role => this.hasRole(role)))
    && (!item.permissions || item.permissions.some(p => this.hasPermission(p)));
  return item.ui ? this.canSee(item.ui, legacy) : legacy();
}

filteredTitleActions(titles: TitleAction[]): TitleAction[] {
  const cached = this.filteredTitleCache.get(titles);
  if (cached) {
    return cached;
  }

  const filtered = titles.filter(title => {
    const legacy = () => (!title.roles || title.roles.some(role => this.hasRole(role)))
      && this.hasAnyPermission((title as any).permissions);
    const ui = (title as any).ui as string | undefined;
    return ui ? this.canSee(ui, legacy) : legacy();
  });

  this.filteredTitleCache.set(titles, filtered);
  return filtered;
}

loadProfilePic(uid: string):Observable<Response<any>>{
 return this.http.get<Response<any>>(`${this.profilePicURL}/loadProfilePic/${uid}`)
}
private heartbeatInterval: any;

heartbeat(): Observable<any> {
  return this.http.post(
    `${this.baseURL}/setting/heartbeat`,
    {},
    {
      headers: this.createHeaders(),
      context: silent()
    }
  );
}

startHeartbeat(): void {
  this.stopHeartbeat();

  this.heartbeatInterval = setInterval(() => {
    // A waiter signed in with code + PIN (Staff Sell) has no account to keep
    // alive - the backend turns their token away here (403 every 30 s).
    if (!this.getToken() || this.isStaffSession()) return;
    this.heartbeat().subscribe({
      next: () => {
        console.log('Heartbeat updated');
      },
      error: (error) => {
        console.error('Heartbeat failed:', error);
      }
    });
  }, 30000);
}

stopHeartbeat(): void {
  if (this.heartbeatInterval) {
    clearInterval(this.heartbeatInterval);
    this.heartbeatInterval = null;
  }
}



}

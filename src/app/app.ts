import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Authentication } from './Utils/services/authentication';
import { AlertComponent } from "./Utils/component/alert/alert";
import { LoaderComponent } from "./Utils/component/loader/loader";
import { IconRegistryService } from './Utils/services/icon-registry.service';
import { TableLabelsService } from './Utils/services/table-labels';
import { AppUpdates } from './Utils/services/app-updates';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AlertComponent, LoaderComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  protected readonly title = signal('angular-routes');
  constructor(
    private iconRegistryService: IconRegistryService,
    tableLabels: TableLabelsService,
    appUpdates: AppUpdates,
    auth: Authentication,
    router: Router,
  ) {
    tableLabels.start();
    appUpdates.start();
    // Settings > Role decides what each role sees (owner, 2026-11-20): the
    // current list is read at start and again (at most once a minute) as
    // people move between pages.
    auth.refreshAccess(true);
    router.events.subscribe(e => {
      if (e instanceof NavigationEnd) auth.refreshAccess();
    });
  }
}

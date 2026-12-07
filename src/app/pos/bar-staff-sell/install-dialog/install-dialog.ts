import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogRef } from '@angular/material/dialog';
import { phoneKind } from '../../../Utils/services/home-screen';

/** How to put Baronix Wahudumu on the home screen, by phone kind (owner, 2026-12-07). */
@Component({
  selector: 'app-install-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './install-dialog.html',
  styleUrl: './install-dialog.css',
})
export class InstallDialog {
  readonly ref = inject(MatDialogRef<InstallDialog>);
  readonly kind = phoneKind();
}

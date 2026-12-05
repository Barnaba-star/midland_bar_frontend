import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, Optional } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ServiceBarMethod } from '../../service-bar-method';

/**
 * A manager's login, asked for before Staff Sell hands the screen back to POS. Closes with true once it checks out.
 * With data { signIn: true } (owner, 2026-12-05): a cashier, manager... with no waiter code signs in by
 * username + password; closes with their staff code.
 */
@Component({
  selector: 'app-staff-sell-unlock-dialog',
  imports: [FormsModule, MatIconModule, TranslatePipe],
  templateUrl: './unlock-dialog.html',
  styleUrl: './unlock-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffSellUnlockDialog {
  username = '';
  password = '';
  showPassword = false;
  checking = false;

  constructor(
    private dialogRef: MatDialogRef<StaffSellUnlockDialog, boolean | string>,
    private barService: ServiceBarMethod,
    private cdr: ChangeDetectorRef,
    @Optional() @Inject(MAT_DIALOG_DATA) data?: { signIn?: boolean } | null,
  ) {
    this.signIn = data?.signIn === true;
  }

  /** Signing in to sell by username, not unlocking back to POS. */
  readonly signIn: boolean;

  submit(): void {
    if (!this.username.trim() || !this.password || this.checking) {
      return;
    }
    this.checking = true;
    if (this.signIn) {
      this.barService.staffSellLogin({ username: this.username.trim(), password: this.password }).subscribe({
        next: (res) => {
          this.checking = false;
          const code = res?.data?.staffCode;
          if (code) {
            this.dialogRef.close(String(code));
            return;
          }
          this.password = '';
          this.cdr.markForCheck();
        },
        error: () => {
          this.checking = false;
          this.password = '';
          this.cdr.markForCheck();
        },
      });
      return;
    }
    this.barService.unlockStaffSell({ username: this.username.trim(), password: this.password }).subscribe({
      next: (res) => {
        this.checking = false;
        if (res?.data === true) {
          this.dialogRef.close(true);
          return;
        }
        // The backend's message is shown by the interceptor; clear the password for another try.
        this.password = '';
        this.cdr.markForCheck();
      },
      error: () => {
        this.checking = false;
        this.password = '';
        this.cdr.markForCheck();
      },
    });
  }

  cancel(): void {
    this.dialogRef.close(false);
  }
}

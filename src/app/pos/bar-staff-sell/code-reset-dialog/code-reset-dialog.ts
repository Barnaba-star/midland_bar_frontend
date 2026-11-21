import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ServiceBarMethod } from '../../service-bar-method';
import { StaffColleague } from '../../BarModel';

/**
 * A staff member who forgot their CODE (owner, 2026-11-21): they pick their
 * name, a manager approves with their login, and a one-time code + PIN is
 * shown once. At their next sign-in they set their own.
 */
@Component({
  selector: 'app-staff-code-reset-dialog',
  imports: [FormsModule, MatIconModule, TranslatePipe],
  templateUrl: './code-reset-dialog.html',
  styleUrls: ['../unlock-dialog/unlock-dialog.css', '../pin-reset-dialog/pin-reset-dialog.css', './code-reset-dialog.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffCodeResetDialog implements OnInit {
  readonly staff = signal<StaffColleague[]>([]);
  readonly search = signal('');
  readonly picked = signal<StaffColleague | null>(null);
  readonly shown = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.staff().filter((s) => !q || s.name.toLowerCase().includes(q));
  });
  loading = true;
  username = '';
  password = '';
  showPassword = false;
  checking = false;
  issued: { name: string; staffCode: string; issuedPin: string } | null = null;

  constructor(
    private dialogRef: MatDialogRef<StaffCodeResetDialog, boolean>,
    private barService: ServiceBarMethod,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.barService.staffColleagues().subscribe({
      next: (res) => { this.staff.set(res?.data ?? []); this.loading = false; this.cdr.markForCheck(); },
      error: () => { this.loading = false; this.cdr.markForCheck(); },
    });
  }

  onSearch(e: Event): void {
    this.search.set((e.target as HTMLInputElement).value);
  }

  get ready(): boolean {
    return !!this.picked() && !!this.username.trim() && !!this.password && !this.checking;
  }

  submit(): void {
    const p = this.picked();
    if (!this.ready || !p) return;
    this.checking = true;
    this.barService.resetStaffCode({ staffUid: p.uid, username: this.username.trim(), password: this.password }).subscribe({
      next: (res) => {
        this.checking = false;
        if (res?.data?.staffCode) {
          this.issued = { name: res.data.name || p.name, staffCode: String(res.data.staffCode), issuedPin: String(res.data.issuedPin ?? '') };
        } else {
          // The backend's message is shown by the interceptor; the manager types again.
          this.password = '';
        }
        this.cdr.markForCheck();
      },
      error: () => { this.checking = false; this.password = ''; this.cdr.markForCheck(); },
    });
  }

  close(): void {
    this.dialogRef.close(!!this.issued);
  }
}

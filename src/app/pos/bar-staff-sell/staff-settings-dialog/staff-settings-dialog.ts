import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../../Utils/enviroments/environment';
import { AlarmPrefs, loadAlarmPrefs, saveAlarmPrefs } from '../../../Utils/services/alarm-prefs';

export interface StaffSocial { nickname?: string | null; instagram?: string | null; tiktok?: string | null; facebook?: string | null; }

/**
 * Mipangilio of a waiter at Mauzo ya Wahudumu, as the app (owner, 2026-12-09):
 * what customers see (nickname and social links on the bill QR) and how this
 * phone rings when a customer orders or calls.
 */
@Component({
  selector: 'app-staff-settings-dialog',
  imports: [MatDialogModule, MatIconModule, FormsModule],
  templateUrl: './staff-settings-dialog.html',
  styleUrl: './staff-settings-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffSettingsDialog {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  readonly ref = inject(MatDialogRef<StaffSettingsDialog>);
  readonly data = inject<{ staffCode: string; social: StaffSocial }>(MAT_DIALOG_DATA);

  nickname = this.data.social?.nickname ?? '';
  instagram = this.data.social?.instagram ?? '';
  tiktok = this.data.social?.tiktok ?? '';
  facebook = this.data.social?.facebook ?? '';
  saving = false;
  error = '';
  saved = '';

  prefs: AlarmPrefs = loadAlarmPrefs();

  setPref(k: keyof AlarmPrefs, v: boolean): void {
    this.prefs = { ...this.prefs, [k]: v };
    saveAlarmPrefs(this.prefs);
  }

  get allOff(): boolean {
    return !this.prefs.sound && !this.prefs.vibrate && !this.prefs.torch;
  }

  save(): void {
    if (this.saving) return;
    this.saving = true;
    this.error = '';
    this.saved = '';
    const body = { nickname: this.nickname.trim(), instagram: this.instagram.trim(), tiktok: this.tiktok.trim(), facebook: this.facebook.trim() };
    this.http.post<any>(`${environment.baseApiUrl}/bar/staffSell/${encodeURIComponent(this.data.staffCode)}/social`, body).subscribe({
      next: (res) => {
        this.saving = false;
        if (res?.data) {
          this.saved = 'Imehifadhiwa - wateja wataona hivi';
          this.ref.close({ social: res.data });
        } else {
          this.error = res?.message || 'Imeshindwa kuhifadhi';
        }
        this.cdr.markForCheck();
      },
      error: (e) => {
        this.saving = false;
        this.error = e?.error?.message || 'Imeshindwa kuhifadhi';
        this.cdr.markForCheck();
      },
    });
  }
}

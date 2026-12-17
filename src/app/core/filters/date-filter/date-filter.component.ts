import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { isoToLocalDate, localDateToIso } from '../../../shared/utils/date.utils';
import { DateRangeService } from '../date-range.service';
import { RangePreset } from '../date-presets';

/** Reporting-period selector bound to the available data range. */
@Component({
  selector: 'app-date-filter',
  imports: [
    FormsModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  template: `
    <button
      class="trigger"
      [matMenuTriggerFor]="menu"
      matTooltip="Filters are limited to the available demonstration data period"
    >
      <mat-icon>calendar_month</mat-icon>
      <span class="text">
        <span class="preset">{{ period.presetLabel() }}</span>
        <span class="range num">{{ period.label() }}</span>
      </span>
      <mat-icon class="chev">expand_more</mat-icon>
    </button>

    <mat-menu #menu="matMenu" xPosition="before" class="date-menu">
      <div class="menu-heading">Data available {{ coverageText }}</div>
      @for (option of period.options(); track option.id) {
        @if (option.id !== 'custom') {
          <button mat-menu-item (click)="select(option.id)">
            <mat-icon>{{ period.preset() === option.id ? 'radio_button_checked' : 'radio_button_unchecked' }}</mat-icon>
            <span>{{ option.label }}</span>
          </button>
        }
      }
      <button mat-menu-item (click)="$event.stopPropagation(); customOpen.set(!customOpen())">
        <mat-icon>{{ period.preset() === 'custom' ? 'radio_button_checked' : 'tune' }}</mat-icon>
        <span>Custom range…</span>
      </button>
      @if (customOpen()) {
        <div class="custom" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Date range</mat-label>
            <mat-date-range-input [rangePicker]="picker" [min]="min" [max]="max">
              <input matStartDate placeholder="Start" [(ngModel)]="customStart" />
              <input matEndDate placeholder="End" [(ngModel)]="customEnd" />
            </mat-date-range-input>
            <mat-datepicker-toggle matIconSuffix [for]="picker" />
            <mat-date-range-picker #picker [startAt]="max" />
          </mat-form-field>
          <button mat-flat-button [disabled]="!customStart || !customEnd" (click)="applyCustom()">Apply</button>
        </div>
      }
    </mat-menu>
  `,
  styles: `
    .trigger {
      display: flex;
      align-items: center;
      gap: 8px;
      border: 1px solid var(--app-border);
      background: var(--app-surface);
      border-radius: 10px;
      padding: 6px 8px 6px 10px;
      cursor: pointer;
      font: inherit;
      color: inherit;
      &:hover {
        border-color: var(--app-border-strong);
      }
      .mat-icon {
        color: var(--app-text-2);
        font-size: 20px;
        width: 20px;
        height: 20px;
      }
      .chev {
        color: var(--app-text-3);
      }
    }
    .text {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      line-height: 1.2;
    }
    .preset {
      font-size: 13px;
      font-weight: 600;
    }
    .range {
      font-size: 11.5px;
      color: var(--app-text-2);
      white-space: nowrap;
    }
    .custom {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 16px 12px;
      width: 300px;
    }
    @media (max-width: 720px) {
      .text,
      .chev {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateFilterComponent {
  protected readonly period = inject(DateRangeService);
  protected readonly customOpen = signal(false);
  protected readonly min = isoToLocalDate(this.period.coverage().start);
  protected readonly max = isoToLocalDate(this.period.coverage().end);
  protected readonly coverageText = `${this.min.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })} – ${this.max.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
  protected customStart: Date | null = isoToLocalDate(this.period.range().start);
  protected customEnd: Date | null = isoToLocalDate(this.period.range().end);

  protected select(preset: RangePreset): void {
    this.customOpen.set(false);
    this.period.setPreset(preset);
  }

  protected applyCustom(): void {
    if (this.customStart && this.customEnd) {
      this.period.setCustomRange({ start: localDateToIso(this.customStart), end: localDateToIso(this.customEnd) });
      this.customOpen.set(false);
    }
  }
}

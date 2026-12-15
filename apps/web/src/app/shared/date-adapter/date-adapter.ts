import { Injectable, Provider } from '@angular/core';
import {
  DateAdapter,
  MAT_DATE_FORMATS,
  MAT_NATIVE_DATE_FORMATS,
  MatDateFormats,
  NativeDateAdapter,
} from '@angular/material/core';

const MONDAY = 1;

const DATE_FORMATS: MatDateFormats = {
  ...MAT_NATIVE_DATE_FORMATS,
  display: {
    ...MAT_NATIVE_DATE_FORMATS.display,
    dateInput: { year: 'numeric', month: 'short', day: 'numeric' },
  },
};

@Injectable()
export class MondayDateAdapter extends NativeDateAdapter {
  override getFirstDayOfWeek(): number {
    return MONDAY;
  }
}

export function provideAppDateAdapter(): Provider[] {
  return [
    { provide: DateAdapter, useClass: MondayDateAdapter },
    { provide: MAT_DATE_FORMATS, useValue: DATE_FORMATS },
  ];
}

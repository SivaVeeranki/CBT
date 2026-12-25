import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ChipKind = 'on' | 'off' | 'info' | 'warn' | 'ok' | 'mute';

/** Bootstrap badge classes for each kind. */
const KIND_CLASSES: Record<ChipKind, string> = {
  on: 'bg-success-subtle text-success-emphasis has-dot',
  ok: 'bg-success-subtle text-success-emphasis',
  off: 'bg-danger-subtle text-danger-emphasis has-dot',
  info: 'bg-primary-subtle text-primary-emphasis',
  warn: 'bg-warning-subtle text-warning-emphasis',
  mute: 'bg-body-tertiary text-body-secondary',
};

/**
 * Status label rendered as a Bootstrap badge: <cbt-chip kind="on">Enabled</cbt-chip>.
 * "on" and "off" show a status dot; other kinds can project an icon.
 */
@Component({
  selector: 'cbt-chip',
  template: `<ng-content />`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-weight: 600;
    }
    :host(.has-dot)::before {
      content: '';
      width: 0.42rem;
      height: 0.42rem;
      border-radius: 50%;
      background: currentColor;
    }
  `,
  host: { '[class]': "'badge ' + classes[kind()]" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusChip {
  readonly kind = input<ChipKind>('mute');
  protected readonly classes = KIND_CLASSES;
}

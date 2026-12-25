import { Injectable, signal } from '@angular/core';

/** App-wide layout state shared between the shell and pages. */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  /** Full-screen training view: the navigation rail is hidden and the viewer fills the window. */
  readonly immersive = signal(false);
}

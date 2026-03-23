import { inject } from '@angular/core';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ThemeService } from './core/services/theme';
import { AppShell } from './shell/app-shell';

@Component({
  selector: 'app-root',
  template: '<app-shell />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppShell],
})
export class App {
  // Inject to ensure the service is initialized and theme is applied
  private readonly theme = inject(ThemeService);
}

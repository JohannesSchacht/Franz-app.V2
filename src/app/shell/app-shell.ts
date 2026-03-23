import { Component, ChangeDetectionStrategy, inject, computed, signal, effect, OnDestroy } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MailStore } from '../features/mail/data-access/mail.store';
import { ThemeService, type ColorScheme, type Palette } from '../core/services/theme';

interface PaletteOption {
  readonly value: Palette;
  readonly label: string;
  readonly color: string;
}

@Component({
  selector: 'app-shell',
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
})
export class AppShell implements OnDestroy {
  protected readonly store = inject(MailStore);
  protected readonly themeService = inject(ThemeService);

  protected readonly paletteOptions: readonly PaletteOption[] = [
    { value: 'azure-blue', label: 'Azure & Blue', color: '#1565C0' },
    { value: 'cyan-orange', label: 'Cyan & Orange', color: '#00838F' },
    { value: 'magenta-violet', label: 'Magenta & Violet', color: '#AD1457' },
    { value: 'rose-red', label: 'Rose & Red', color: '#6A1B9A' },
  ];

  private static readonly SCHEME_ICONS: Record<ColorScheme, string> = {
    light: 'light_mode',
    dark: 'dark_mode',
    system: 'brightness_auto',
  };

  protected readonly activeSchemeIcon = computed(
    () => AppShell.SCHEME_ICONS[this.themeService.colorScheme()],
  );

  protected readonly themeMenuOpen = signal(false);

  protected readonly activePaletteColor = computed(() => {
    const current = this.themeService.palette();
    return this.paletteOptions.find(p => p.value === current)?.color ?? '#1565C0';
  });

  // Delayed loading indicator: only show progress bar after 500ms of loading
  private readonly loadingDelayElapsed = signal(false);
  private delayTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly showProgressBar = computed(() => {
    return this.store.loadState() === 'loading' && this.loadingDelayElapsed();
  });

  constructor() {
    this.store.loadAll();

    // Watch loadState and start/clear the 500ms delay timer reactively
    effect(() => {
      const state = this.store.loadState();
      this.clearDelayTimer();

      if (state === 'loading') {
        this.delayTimer = setTimeout(() => {
          this.loadingDelayElapsed.set(true);
        }, 500);
      } else {
        this.loadingDelayElapsed.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    this.clearDelayTimer();
  }

  private clearDelayTimer(): void {
    if (this.delayTimer !== null) {
      clearTimeout(this.delayTimer);
      this.delayTimer = null;
    }
  }

  protected setColorScheme(scheme: ColorScheme): void {
    this.themeService.setColorScheme(scheme);
  }

  protected setPalette(palette: Palette): void {
    this.themeService.setPalette(palette);
  }
}

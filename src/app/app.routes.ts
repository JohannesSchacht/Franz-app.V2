import { Routes } from '@angular/router';
import { Component, ChangeDetectionStrategy } from '@angular/core';

// ---------------------------------------------------------------------------
// Placeholder components (inline, until real implementations exist)
// ---------------------------------------------------------------------------

@Component({
  selector: 'app-mail-view-placeholder',
  template: '<h1>Mails</h1><p>Kommt bald.</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class MailViewPlaceholder {}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard').then(m => m.DashboardComponent),
  },
  {
    path: 'mails',
    loadComponent: () => Promise.resolve(MailViewPlaceholder),
  },
];

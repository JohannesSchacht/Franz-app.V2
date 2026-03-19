import { computed, inject } from '@angular/core';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MailStore } from './features/mail/data-access/mail.store';
import { SENDER_MAP } from './core/models/email.models';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly store = inject(MailStore);

  protected readonly total = computed(() => this.store.emails().length);
  protected readonly fromFranz = computed(
    () => this.store.emails().filter((e) => SENDER_MAP[e.from] === 'franz').length,
  );
  protected readonly fromJohannes = computed(
    () => this.store.emails().filter((e) => SENDER_MAP[e.from] === 'johannes').length,
  );

  constructor() {
    this.store.loadAll();
  }
}

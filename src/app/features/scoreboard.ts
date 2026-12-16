import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatchStore } from '../core/match-store';
import { HOME_NAME } from '../core/constants';

/** Marcador en directo; el orden se invierte si jugamos fuera. */
@Component({
  selector: 'app-scoreboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="cap">Marcador en directo</span>
    <div class="line">
      @for (t of teams(); track t.key; let first = $first) {
        @if (!first) { <span class="sep">—</span> }
        <div class="team" [class.home]="t.key === 'home'" [class.right]="!first">
          <span class="name">{{ t.name }}</span>
          <span class="goals mono">{{ t.goals }}</span>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; text-align: center; }
    .cap { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
    .line { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; margin-top: 8px; }
    .team { display: flex; align-items: center; justify-content: flex-end; gap: 10px; min-width: 0; }
    .team.right { flex-direction: row-reverse; }
    .name { font-weight: 700; color: var(--red); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .team.home .name { color: var(--blue); }
    .goals { font-size: 34px; font-weight: 800; }
    .sep { color: var(--muted); font-size: 20px; }
  `,
})
export class Scoreboard {
  private readonly store = inject(MatchStore);
  protected readonly teams = computed(() => {
    const home = { key: 'home', name: this.store.isAway() ? `${HOME_NAME} (R)` : HOME_NAME, goals: this.store.homeGoals() };
    const rival = { key: 'rival', name: this.store.rivalName(), goals: this.store.rivalGoals() };
    return this.store.isAway() ? [rival, home] : [home, rival];
  });
}

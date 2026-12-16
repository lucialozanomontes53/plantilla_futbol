import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatchStore } from '../core/match-store';
import { DialogService } from '../core/dialog.service';

/** Plantilla: edición de dorsal, nombre, posición y convocatoria. */
@Component({
  selector: 'app-roster-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h2>Plantilla</h2>
      <span class="muted">Convocados: {{ store.convCount() }} / {{ store.roster().length }}</span>
    </div>
    <div class="row actions">
      <button class="sm success" (click)="store.setAllConv(true)">Todos conv.</button>
      <button class="sm danger" (click)="store.setAllConv(false)">Ninguno</button>
      <button class="sm primary" (click)="addPlayer()">+ Refuerzo</button>
    </div>

    <ul>
      @for (p of store.roster(); track $index; let i = $index) {
        <li>
          <input class="num" [value]="p.num" placeholder="#" inputmode="numeric" aria-label="Dorsal"
                 (change)="store.updatePlayer(i, 'num', $any($event.target).value)" />
          <input class="name" [value]="p.name" placeholder="Nombre" aria-label="Nombre"
                 (change)="store.updatePlayer(i, 'name', $any($event.target).value)" />
          <input class="pos" [value]="p.pos" placeholder="Pos" aria-label="Posición"
                 (change)="store.updatePlayer(i, 'pos', $any($event.target).value)" />
          <label class="conv">
            <input type="checkbox" [checked]="p.conv" (change)="store.updatePlayer(i, 'conv', $any($event.target).checked)" />
            <span>Conv.</span>
          </label>
          <button class="ghost sm del" (click)="remove(i)" aria-label="Eliminar jugador">✕</button>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .head { display: flex; justify-content: space-between; align-items: baseline; }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    li { display: grid; grid-template-columns: 52px 1fr 64px auto 36px; gap: 6px; align-items: center; }
    input { min-height: 40px; padding: 8px; }
    .num, .pos { text-align: center; }
    .conv { flex-direction: row; align-items: center; gap: 4px; font-size: 12px; color: var(--muted); }
    .del { color: var(--red); padding: 4px; }
  `,
})
export class RosterEditor {
  protected readonly store = inject(MatchStore);
  private readonly dialog = inject(DialogService);

  protected async addPlayer(): Promise<void> {
    const v = await this.dialog.form('Nuevo jugador', [
      { key: 'name', label: 'Nombre', placeholder: 'Nombre' },
      { key: 'num', label: 'Dorsal', placeholder: '#', inputMode: 'numeric' },
      { key: 'pos', label: 'Posición', value: 'ALA', placeholder: 'POR, ALA...' },
    ], 'Añadir');
    if (v?.['name']?.trim()) this.store.addPlayer(v['name'], v['num'] ?? '', v['pos'] ?? 'ALA');
  }

  protected async remove(i: number): Promise<void> {
    const p = this.store.roster()[i];
    if (await this.dialog.confirm(`¿Eliminar a ${p.name || 'este jugador'}?`, undefined, 'Eliminar', true)) {
      this.store.removePlayer(i);
    }
  }
}

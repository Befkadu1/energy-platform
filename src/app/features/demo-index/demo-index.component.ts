import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { DEMO_REGISTRY } from '../../demos/demo.registry';

/** Lists the customer demos. Each card links to its own dashboard. */
@Component({
  selector: 'app-demo-index',
  imports: [RouterLink, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="index">
      <h1>Energy platform demonstrations</h1>
      <p class="intro">
        Each card opens a separate, fictional customer demonstration. None of the figures are measured data or
        come from a real company.
      </p>
      <ul class="cards">
        @for (entry of demos; track entry.slug) {
          <li>
            <a class="card" [routerLink]="['/', entry.slug, 'overview']">
              <span class="card-title">{{ entry.displayName }}</span>
              <span class="card-industry">{{ entry.industry }}</span>
              <span class="card-kind">
                <mat-icon>{{ entry.dataKind === 'simulated' ? 'auto_awesome' : 'science' }}</mat-icon>
                {{ entry.dataKind === 'simulated' ? 'Simulated data' : 'Demonstration data' }}
              </span>
            </a>
          </li>
        }
      </ul>
    </main>
  `,
  styles: `
    .index { max-width: 960px; margin: 48px auto; padding: 0 24px; font-family: inherit; }
    h1 { font-size: 1.75rem; margin: 0 0 8px; }
    .intro { color: #4b5565; margin: 0 0 24px; }
    .cards { list-style: none; padding: 0; margin: 0; display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
    .card { display: flex; flex-direction: column; gap: 6px; padding: 20px; border: 1px solid #d5dbe5; border-radius: 12px; text-decoration: none; color: inherit; }
    .card:hover, .card:focus-visible { border-color: #257de0; }
    .card-title { font-weight: 600; font-size: 1.1rem; }
    .card-industry { color: #4b5565; }
    .card-kind { display: inline-flex; align-items: center; gap: 4px; font-size: 0.85rem; color: #4b5565; }
    .card-kind mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `,
})
export class DemoIndexComponent {
  protected readonly demos = DEMO_REGISTRY;
}

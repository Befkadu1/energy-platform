import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Shown for unknown customer slugs and unknown pages. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="not-found">
      <h1>Page not found</h1>
      <p>This demonstration does not exist or the address is incorrect.</p>
      <a routerLink="/">Back to the demonstration index</a>
    </main>
  `,
  styles: `
    .not-found { max-width: 640px; margin: 64px auto; padding: 0 24px; }
  `,
})
export class NotFoundComponent {}

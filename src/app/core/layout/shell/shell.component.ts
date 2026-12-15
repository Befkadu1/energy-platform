import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { filter, map } from 'rxjs';
import { BRANDING, DEMO_CONFIG } from '../../../config/demo.config';
import { DateFilterComponent } from '../../filters/date-filter/date-filter.component';
import { NAV_SECTIONS } from '../../navigation/navigation.config';
import { FacilitySelectorComponent } from '../facility-selector/facility-selector.component';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    FacilitySelectorComponent,
    DateFilterComponent,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  private readonly router = inject(Router);
  protected readonly branding = BRANDING;
  protected readonly demo = DEMO_CONFIG;
  protected readonly sections = NAV_SECTIONS;

  protected readonly isMobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 960px)')
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  protected readonly mobileOpen = signal(false);
  protected readonly noticeDismissed = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly currentItem = computed(() => {
    const url = this.url();
    return this.sections.flatMap((s) => s.items).find((i) => url.startsWith(i.path));
  });

  protected closeOnMobile(): void {
    if (this.isMobile()) {
      this.mobileOpen.set(false);
    }
  }

  protected openTvDisplay(): void {
    const url = this.router.serializeUrl(this.router.createUrlTree(['/tv']));
    // Hash routing: keep the base path and append the route fragment.
    window.open(`${location.pathname}#${url}`, '_blank', 'noopener');
  }
}

import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsCoreOption } from 'echarts/core';

/** Thin wrapper around ngx-echarts with a fixed height and auto-resize. */
@Component({
  selector: 'app-chart',
  imports: [NgxEchartsDirective],
  template: `<div
    echarts
    class="chart"
    role="img"
    [attr.aria-label]="ariaLabel()"
    [options]="options()"
    [autoResize]="true"
    [style.height]="height()"
  ></div>`,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .chart {
      width: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartComponent {
  readonly options = input.required<EChartsCoreOption>();
  readonly height = input('300px');
  readonly ariaLabel = input('Chart');
}

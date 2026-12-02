import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslateModule } from '@ngx-translate/core';

import { AppRouterService } from '../../services/app-router.service';

@Component({
  selector: 'helgoland-no-timeseries',
  templateUrl: './no-timeseries.component.html',
  styleUrls: ['./no-timeseries.component.scss'],
  imports: [MatButtonModule, TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoTimeseriesComponent {
  private appRouter = inject(AppRouterService);

  openMapSelection() {
    this.appRouter.toMapSelection();
  }

  openListSelection() {
    this.appRouter.toListSelection();
  }
}

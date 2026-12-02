import { Component, inject } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

import { CategorySelectionComponent } from '../../components/category-selection/category-selection.component';
import { AppRouterService } from '../../services/app-router.service';
import { ListSelectionViewInitStateService } from './list-selection-view-permalink.service';

@Component({
  selector: 'helgoland-list-selection-view',
  templateUrl: './list-selection-view.component.html',
  styleUrls: ['./list-selection-view.component.scss'],
  host: { '(document:keydown.escape)': 'onEscape($event)' },
  imports: [CategorySelectionComponent, TranslateModule],
})
export class ListSelectionViewComponent {
  private initStateService = inject(ListSelectionViewInitStateService);
  private appRouter = inject(AppRouterService);

  constructor() {
    this.initStateService.applyFromUrl();
  }

  protected onEscape(event: Event) {
    if (event.defaultPrevented) {
      return;
    }
    this.appRouter.back();
  }
}

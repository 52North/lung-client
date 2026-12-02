import { inject, Injectable } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';

import { CategorySelectionService } from '../../components/category-selection/category-selection.service';
import { ErrorHandlerService } from '../../services/error-handler.service';
import {
  LEGACY_SUB_DATA_SOURCE,
  SubDataSourceService,
} from '../../services/sub-data-source.service';

/** One parameter per category column, top down. */
const PARAM_CATS = ['cat1', 'cat2', 'cat3', 'cat4'];
const PARAM_SEARCH = 'search';
const PARAM_ACTIVE = 'active';
const PARAM_DATA_SOURCE = 'ds';

/** Read by `src/main.ts` before routing starts, so a share link keeps it. */
const PARAM_LOCALE = 'locale';

const OWN_PARAMS = [
  ...PARAM_CATS,
  PARAM_SEARCH,
  PARAM_ACTIVE,
  PARAM_DATA_SOURCE,
];

/**
 * Turns the list selection - categories, search string, the active toggle and
 * the chosen data source - into a link and back, mirroring what
 * `DiagramViewInitStateService` does for the diagram view.
 */
@Injectable({
  providedIn: 'root',
})
export class ListSelectionViewInitStateService {
  private categorySelection = inject(CategorySelectionService);
  private subDataSource = inject(SubDataSourceService);
  private activatedRoute = inject(ActivatedRoute);
  private errorHandler = inject(ErrorHandlerService);
  private translate = inject(TranslateService);

  // Handed to `helgoland-share-button` as a value, so it has to stay a property.
  generatePermalink = (): string => {
    const url = new URL(window.location.href);
    const locale = url.searchParams.get(PARAM_LOCALE);
    url.search = '';
    url.hash = '';

    const params = new URLSearchParams();
    if (locale) {
      params.set(PARAM_LOCALE, locale);
    }

    this.categorySelection
      .selectedCategories()
      .forEach((value, index) => params.set(PARAM_CATS[index], value));

    const search = this.categorySelection.searchTerm();
    if (search) {
      params.set(PARAM_SEARCH, search);
    }

    // The default stays out of the link, so the common case stays readable.
    if (!this.categorySelection.showActiveOnly()) {
      params.set(PARAM_ACTIVE, 'false');
    }
    const subDataSource = this.subDataSource.activeId();
    if (subDataSource) {
      params.set(PARAM_DATA_SOURCE, subDataSource);
    }

    url.search = params.toString();
    return url.href;
  };

  /**
   * Applies a shared link. Called from the constructor of the routed component:
   * at that point the router has written the browser url and filled the
   * snapshot, but the sidebar menu does not exist yet and the resources have not
   * loaded - so the state is in place before anything reads it.
   */
  applyFromUrl(): void {
    const params = this.activatedRoute.snapshot.queryParamMap;
    const present = OWN_PARAMS.filter((param) => params.has(param));
    if (present.length === 0) {
      return;
    }

    // Before the categories: which columns exist depends on the sub data source.
    const subDataSource =
      params.get(PARAM_DATA_SOURCE) ?? LEGACY_SUB_DATA_SOURCE;
    if (!this.subDataSource.select(subDataSource)) {
      this.errorHandler.error(
        this.translate.instant('permalink.unknown-sub-data-source'),
      );
    }

    const active = params.get(PARAM_ACTIVE);
    this.categorySelection.restoreState({
      categoryOne: params.get(PARAM_CATS[0]) ?? undefined,
      categoryTwo: params.get(PARAM_CATS[1]) ?? undefined,
      categoryThree: params.get(PARAM_CATS[2]) ?? undefined,
      categoryFour: params.get(PARAM_CATS[3]) ?? undefined,
      searchTerm: params.get(PARAM_SEARCH) ?? undefined,
      showActiveOnly: active === null ? undefined : active !== 'false',
    });

    this.removeQueryParams(present);
  }

  /**
   * Drops the consumed parameters, one by one so that `locale` survives. Without
   * this the address bar would keep claiming a state that the next click on a
   * category already invalidated, and coming back to the view would silently
   * reset the selection to the one from the link.
   */
  private removeQueryParams(params: string[]): void {
    const url = new URL(window.location.href);
    params.forEach((param) => url.searchParams.delete(param));
    history.replaceState(history.state, '', url.href);
  }
}

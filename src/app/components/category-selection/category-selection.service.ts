import {
  computed,
  inject,
  Injectable,
  resource,
  ResourceRef,
  signal,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  HelgolandPlatform,
  StaFilter,
  StaInterfaceService,
  Thing,
  ThingExpandParams,
  ThingSelectParams,
} from '@helgoland/core';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom, map, Observable, of } from 'rxjs';
import {
  SubDataSourceService,
  andFilter,
} from '../../services/sub-data-source.service';
import { CategoryConfig } from '../../services/configuration.service';
import { ErrorHandlerService } from '../../services/error-handler.service';
import { SelectedDataSourceService } from '../../services/selected-data-source.service';
import {
  ModalDatasetByStationSelectorComponent,
  STATION_DIALOG_CONFIG,
} from '../modal-dataset-by-station-selector/modal-dataset-by-station-selector.component';

/** More category columns than a datasource may configure. */
const MAX_LEVELS = 4;

export interface CategorySelectionState {
  showActiveOnly?: boolean;
  categoryOne?: string;
  categoryTwo?: string;
  categoryThree?: string;
  categoryFour?: string;
  searchTerm?: string;
}

/** One category column, as the list view renders it. */
export interface CategoryLevel {
  index: number;
  config: CategoryConfig;
  values: string[] | undefined;
  selected: string | undefined;
}

interface RequestParams {
  url: string | undefined;
  thingFilter: string | undefined;
}

@Injectable({
  providedIn: 'root',
})
export class CategorySelectionService {
  private staSrvc = inject(StaInterfaceService);
  private selectedDataSourceSrvc = inject(SelectedDataSourceService);
  private subDataSource = inject(SubDataSourceService);
  private dialog = inject(MatDialog);
  private errorHandler = inject(ErrorHandlerService);
  private translate = inject(TranslateService);

  private staUrl = computed(
    () => this.selectedDataSourceSrvc.selectedService()?.apiUrl,
  );

  private categoryConfigs = computed(
    () => this.subDataSource.active()?.categories.slice(0, MAX_LEVELS) ?? [],
  );

  // The selected value per column, top down. Selecting a column cuts off the
  // ones below it, so there are never gaps.
  private _selected = signal<string[]>([]);

  private _showActiveOnly = signal(true);

  private _searchTerm = signal('');

  get showActiveOnly() {
    return this._showActiveOnly.asReadonly();
  }

  get searchTerm() {
    return this._searchTerm.asReadonly();
  }

  get selectedCategories() {
    return this._selected.asReadonly();
  }

  setShowActiveOnly(value: boolean) {
    this._selected.set([]);
    this._showActiveOnly.set(value);
  }

  setSearchTerm(value: string) {
    this._searchTerm.set(value);
  }

  /** Clears the whole selection, e.g. when the datasource changes. */
  reset() {
    this._selected.set([]);
    this._searchTerm.set('');
  }

  stationsResource = resource({
    params: computed<RequestParams>(() => ({
      url: this.staUrl(),
      thingFilter: this.createThingFilter(this._selected()),
    })),
    loader: ({ params }) => firstValueFrom(this.getStations(params)),
  });

  // One resource per possible column. A column only loads once every column
  // above it has a selection.
  private categoryResources: ResourceRef<string[] | undefined>[] = Array.from(
    { length: MAX_LEVELS },
    (_, index) =>
      resource({
        params: computed(() => {
          const config = this.categoryConfigs()[index];
          const selected = this._selected();
          if (!config || selected.length < index) {
            return undefined;
          }
          return {
            url: this.staUrl(),
            property: config.property,
            thingFilter: this.createThingFilter(selected.slice(0, index)),
          };
        }),
        loader: ({ params }) =>
          firstValueFrom(
            this.getCategoryValues(
              params.url,
              params.property,
              params.thingFilter,
            ),
          ),
      }),
  );

  readonly levels = computed<CategoryLevel[]>(() => {
    const selected = this._selected();
    return this.categoryConfigs().map((config, index) => ({
      index,
      config,
      values: this.categoryResources[index].value(),
      selected: selected[index],
    }));
  });

  /** Selecting an entry clears the columns below it. */
  selectCategory(index: number, value: string) {
    const selected = this._selected();
    if (index > selected.length) {
      return;
    }
    this._selected.set([...selected.slice(0, index), value]);
  }

  openStation(thing: Thing) {
    const url = this.staUrl();
    if (!url) {
      this.errorHandler.error(
        this.translate.instant('category-selection.no-data-source'),
      );
      return;
    }
    this.staSrvc
      .getThing(url, thing['@iot.id'], {
        $select: 'Locations',
        $expand: 'Locations($select=id)',
      })
      .subscribe({
        next: (thingLoc) => {
          if (!thingLoc.Locations || thingLoc.Locations.length !== 1) {
            this.errorHandler.error(
              this.translate.instant(
                'category-selection.station-not-openable',
                {
                  station: thing.description || thing['@iot.id'],
                },
              ),
            );
            return;
          }
          const label = thing.description || '';
          const locId = thingLoc.Locations[0]['@iot.id'];
          const platform = new HelgolandPlatform(locId, label, []);
          const dialogRef = this.dialog.open(
            ModalDatasetByStationSelectorComponent,
            STATION_DIALOG_CONFIG,
          );
          dialogRef.componentRef?.setInput('station', platform);
          dialogRef.componentRef?.setInput('url', url);
          const configs = this.categoryConfigs();

          // Some datasources have "matrix" as a distinguishing feature
          const matrix =
            configs.at(-1)?.property === 'matrix'
              ? this._selected()[configs.length - 1]
              : undefined;
          dialogRef.componentRef?.setInput(
            'filterProperty',
            matrix ? { property: 'matrix', value: matrix } : undefined,
          );
        },
        error: (error) =>
          this.errorHandler.error(
            this.translate.instant('category-selection.error-loading-station', {
              station: thing.description || thing['@iot.id'],
            }),
            error,
          ),
      });
  }

  /**
   * Applies a whole selection at once, as it arrives from a shared link.
   *
   * Writes the signals directly instead of going through `setShowActiveOnly`,
   * whose category reset would make the result depend on the order of the
   * assignments here. A level is only taken over when the one above it is
   * present as well: a link carrying a second category but no first one would
   * otherwise filter against a value that is nowhere visible in the ui.
   */
  restoreState(state: CategorySelectionState) {
    if (state.showActiveOnly !== undefined) {
      this._showActiveOnly.set(state.showActiveOnly);
    }

    const selected: string[] = [];
    for (const value of [
      state.categoryOne,
      state.categoryTwo,
      state.categoryThree,
      state.categoryFour,
    ].slice(0, this.categoryConfigs().length)) {
      if (!value) {
        break;
      }
      selected.push(value);
    }
    this._selected.set(selected);

    if (state.searchTerm !== undefined) {
      this._searchTerm.set(state.searchTerm);
    }
  }

  private getStations(params: RequestParams): Observable<Thing[]> {
    if (!params.url) return of([]);

    const queryParams: StaFilter<ThingSelectParams, ThingExpandParams> = {
      $select: `id,description`,
      $filter: params.thingFilter,
      $top: 10000,
    };

    return this.staSrvc
      .getThings(params.url, queryParams)
      .pipe(map((res) => res.value));
  }

  /** Category properties hold either a single value or a list of values. */
  private getCategoryValues(
    url: string | undefined,
    property: string,
    thingFilter: string | undefined,
  ): Observable<string[]> {
    if (!url) return of([]);
    return this.staSrvc
      .getThings(url, {
        $select: `distinct:properties/${property}`,
        $filter: thingFilter,
      })
      .pipe(
        map((res) => {
          const entries = new Set<string>();
          res.value.forEach((thing) => {
            const value = thing.properties?.[property];
            (Array.isArray(value) ? value : [value])
              .filter((v): v is string => typeof v === 'string' && v !== '')
              .forEach((v) => entries.add(v));
          });
          return Array.from(entries);
        }),
      );
  }

  /**
   * Reads the active datasource and the "active only" toggle as signals, so
   * the resources built on it reload when either changes.
   */
  private createThingFilter(selected: string[]): string | undefined {
    const configs = this.categoryConfigs();
    return andFilter(
      this.subDataSource.filterFor('Things'),
      this._showActiveOnly() ? `properties/active eq true` : undefined,
      ...selected.map(
        (value, index) => `'${value}' in properties/${configs[index].property}`,
      ),
    );
  }
}

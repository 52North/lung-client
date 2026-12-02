import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import {
  MatListModule,
  MatSelectionListChange,
} from '@angular/material/list';
import { StaInterfaceService } from '@helgoland/core';
import { TranslateModule } from '@ngx-translate/core';
import { Observable, firstValueFrom, forkJoin, map, of, switchMap } from 'rxjs';
import {
  AppConfig,
  ConfigurationService,
} from 'src/app/services/configuration.service';
import {
  MetadataElement,
  MetaverService,
} from 'src/app/services/metaver.service';
import { SubDataSourceService } from '../../services/sub-data-source.service';
import { AppRouterService } from '../../services/app-router.service';
import { DatasetsService } from '../../services/graph-datasets.service';
import { SelectedDataSourceService } from '../../services/selected-data-source.service';
import { ListSelectionMenuComponent } from '../../views/list-selection-view/list-selection-menu/list-selection-menu.component';
import { MapSelectionStateService } from '../../views/map-selection-view/map-selection-state.service';
import { MapSelectionMenuComponent } from '../../views/map-selection-view/map-selection-menu/map-selection-menu.component';
import { CategorySelectionService } from '../category-selection/category-selection.service';
import {
  CONFIRM_CLEAR_STORAGE_MESSAGE_ID,
  ConfirmDeletionTexts,
  ModalConfirmClearStorageComponent,
} from '../clear-storage-button/modal-confirm-clear-storage/modal-confirm-clear-storage.component';
import { DataLanguageDirective } from '../../helper/data-language.directive';

@Component({
  selector: 'app-left-sidebar-content',
  templateUrl: './left-sidebar-content.component.html',
  styleUrls: ['./left-sidebar-content.component.scss'],
  standalone: true,
  imports: [
    DataLanguageDirective,
    MatIconModule,
    MatButton,
    MatIconButton,
    TranslateModule,
    MapSelectionMenuComponent,
    ListSelectionMenuComponent,
    MatExpansionModule,
    MatDividerModule,
    MatListModule,
  ],
})
export class LeftSidebarContentComponent {
  protected appRouter = inject(AppRouterService);
  protected subDataSource = inject(SubDataSourceService);
  private selectedDataSource = inject(SelectedDataSourceService);
  private datasetsSrvc = inject(DatasetsService);
  private categorySelection = inject(CategorySelectionService);
  private mapSelectionState = inject(MapSelectionStateService);
  private staSrvc = inject(StaInterfaceService);
  private metaverSrvc = inject(MetaverService);
  private dialog = inject(MatDialog);
  private staUrl = computed(
    () => this.selectedDataSource.selectedService()?.apiUrl,
  );
  private configSrvc = inject(
    ConfigurationService<AppConfig>,
  ) as ConfigurationService<AppConfig>;

  metaver_uuid = this.configSrvc.getSettings().metaver_uuid;
  showInfoOverlay = signal(false);
  showDownloadOverlay = signal(false);

  protected overlayVisible = computed(
    () =>
      this.appRouter.isMapSelection() ||
      this.appRouter.isListSelection() ||
      this.showInfoOverlay() ||
      this.showDownloadOverlay(),
  );

  openMapSelection() {
    this.appRouter.toMapSelection();
  }

  openListSelection() {
    this.appRouter.toListSelection();
  }

  protected onViewChange(event: MatSelectionListChange) {
    if (event.options[0].value === 'table') {
      this.appRouter.toTable();
    } else {
      this.appRouter.toDiagram();
    }
  }

  /**
   * Loaded series stem from the previous datasource, so switching removes them -
   * after asking, as they cannot be brought back.
   */
  protected onSubDataSourceChange(event: MatSelectionListChange) {
    const id = event.options[0]?.value as string | undefined;
    if (!id || id === this.subDataSource.activeId()) {
      return;
    }
    if (!this.datasetsSrvc.hasDatasets()) {
      this.switchSubDataSource(id);
      return;
    }
    const texts: ConfirmDeletionTexts = {
      title: 'sub-data-source.confirm-switch.title',
      message: 'sub-data-source.confirm-switch.message',
      confirm: 'sub-data-source.confirm-switch.confirm',
    };
    this.dialog
      .open(ModalConfirmClearStorageComponent, {
        width: '400px',
        data: texts,
        ariaDescribedBy: CONFIRM_CLEAR_STORAGE_MESSAGE_ID,
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.datasetsSrvc.deleteAllDatasets();
          this.switchSubDataSource(id);
        } else {
          // The list already shows the new entry as selected; put it back.
          const previous = event.source.options.find(
            (option) => option.value === this.subDataSource.activeId(),
          );
          if (previous) {
            previous.selected = true;
          }
        }
      });
  }

  private switchSubDataSource(id: string) {
    this.categorySelection.reset();
    this.mapSelectionState.resetSelection();
    this.subDataSource.select(id);
  }

  meta_uuids = resource({
    params: computed(() => ({
      url: this.staUrl(),
      subDataSource: this.subDataSource.activeId(),
      visible: this.showDownloadOverlay(),
    })),
    loader: ({ params }) => {
      if (!params.visible) return Promise.resolve(undefined);

      return firstValueFrom(this.getDownloadUrls(params.url));
    },
  });

  private getDownloadUrls(
    url: string | undefined,
  ): Observable<MetadataElement[]> {
    if (!url) return of([]);
    return this.staSrvc
      .getThings(url, {
        $select: `distinct:properties/meta_uuid`,
        $filter: this.subDataSource.filterFor('Things'),
      })
      .pipe(
        map((res) =>
          res.value
            .filter((e) => e !== undefined && e.properties !== undefined)
            .map((e) => {
              return e.properties!['meta_uuid'] as string;
            }),
        ),
        switchMap((ids: string[]) => {
          if (!ids || ids.length === 0) {
            return of([]);
          }
          const metadataRequests: Promise<MetadataElement>[] = ids.map((id) =>
            this.metaverSrvc.getMetadataResource(id),
          );
          return forkJoin(metadataRequests);
        }),
      );
  }
}

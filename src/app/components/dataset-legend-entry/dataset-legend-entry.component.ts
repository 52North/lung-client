import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  HelgolandCoreModule,
  Time,
  TimeInterval,
  Timespan,
} from '@helgoland/core';
import {
  AreaDatasetChild,
  SeriesGraphDataset,
  TimeseriesChild,
} from '@helgoland/d3';
import { HelgolandLabelMapperModule } from '@helgoland/depiction';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { duration } from 'moment';
import { DataLanguageDirective } from '../../helper/data-language.directive';
import { DatasetsService } from '../../services/graph-datasets.service';
import { DatasetMetadataComponent } from '../dataset-metadata/dataset-metadata.component';
import { FavoriteToggleButtonComponent } from '../favorites/favorite-toggle-button/favorite-toggle-button.component';
import { LoadingOverlayProgressBarComponent } from '../loading-overlay-progress-bar/loading-overlay-progress-bar.component';
import { ModalEditTimeseriesOptionsComponent } from '../modal-edit-timeseries-options/modal-edit-timeseries-options.component';
import { TimeseriesEntrySymbolComponent } from '../timeseries-entry-symbol/timeseries-entry-symbol.component';

let nextLegendEntryId = 0;

@Component({
  selector: 'helgoland-dataset-legend-entry',
  templateUrl: './dataset-legend-entry.component.html',
  styleUrls: ['./dataset-legend-entry.component.scss'],
  imports: [
    DataLanguageDirective,
    CommonModule,
    FavoriteToggleButtonComponent,
    HelgolandLabelMapperModule,
    HelgolandCoreModule,
    LoadingOverlayProgressBarComponent,
    MatButtonModule,
    MatExpansionModule,
    MatIconModule,
    MatSlideToggleModule,
    MatTooltipModule,
    TimeseriesEntrySymbolComponent,
    TranslateModule,
    DatasetMetadataComponent,
  ],
})
export class DatasetLegendEntryComponent {
  /**
   * Pins the panel header's accessible name to the title. The header is itself
   * a button, so anything interactive placed inside it nests a control in a
   * control and leaks its name into the header's (WCAG 4.1.2, 2.5.3) - keep
   * actions in the panel body, in .controls.
   */
  protected readonly titleId = `legend-entry-title-${nextLegendEntryId++}`;

  protected translateSrvc = inject(TranslateService);
  protected graphDatasetsSrvc = inject(DatasetsService);
  protected timeSrvc = inject(Time);
  private dialog = inject(MatDialog);
  protected ds = inject(DatasetsService);

  // Remove later:
  error = false;
  // loading = false;
  //

  readonly dataset = input.required<SeriesGraphDataset>();

  readonly selected = input.required<boolean>();

  readonly timeInterval = input.required<TimeInterval | undefined>();

  readonly datasetDeleted = output<void>();

  readonly selectDate = output<Date>();

  readonly selectTimespan = output<Timespan>();

  protected hasData = true;

  constructor() {
    effect(() => this.checkDataInTimespan());
  }

  get subheader() {
    const additional = this.dataset().description.additional;
    if (additional) {
      const parts =
        additional['datasource'] === 'gw-chm'
          ? [additional['mst_name'], additional['messstelle']]
          : [additional['gew_name'], additional['wb_cd'], additional['mst_nr']];
      const label = parts.filter(Boolean).join(' - ');
      if (label) {
        return label;
      }
    }
    return this.dataset().description.platformLabel;
  }

  get additionalInfoLabel() {
    const additional = this.dataset().description.additional;
    if (additional) {
      if (additional['datasource'] === 'gw-chm') {
        const body = additional['wk_gw'];
        return `Grundwasserkörper: ${Array.isArray(body) ? body.join(', ') : (body ?? '')}`;
      } else {
        // 'ow-chm' datasets
        let label = `Matrix: ${additional?.['matrix']}`;
        if (additional?.['methode']) {
          label += ` - Methode: ${additional?.['methode']}`;
        }
        if (additional?.['tiefenstufe']) {
          label += ` | Tiefenstufe: ${additional?.['tiefenstufe']}`;
        }
        if (additional?.['art']) {
          label += ` | Art: ${additional?.['art']}`;
        }
        if (additional?.['organ_name']) {
          label += ` | Organ: ${additional?.['organ_name']}`;
        }
        return label;
      }
    }
    return undefined;
  }

  removeDataset() {
    this.datasetDeleted.emit();
  }

  toggleSelection() {
    this.dataset().setSelected(!this.dataset().selected);
    this.ds.refreshDiagram(this.dataset().id, true);
  }

  toggleVisibility() {
    this.dataset().setVisible(!this.dataset().visible);
    this.ds.refreshDiagram(this.dataset().id);
  }

  editDatasetOptions() {
    const dialogRef = this.dialog.open(ModalEditTimeseriesOptionsComponent, {
      data: {
        dataset: this.dataset,
      },
    });
  }

  toggleSeparateYAxis() {
    const yAxis = this.dataset().yAxis;
    yAxis.separate = !yAxis.separate;
    this.dataset().setYAxis(yAxis);
    this.ds.refreshDiagram(this.dataset().id);
  }

  jumpToFirstTimeStamp() {
    const dataset = this.dataset();
    if (dataset.description.firstValue) {
      this.selectDate.emit(new Date(dataset.description.firstValue.timestamp));
    }
  }

  jumpToLastTimeStamp() {
    const dataset = this.dataset();
    if (dataset.description.lastValue) {
      this.selectDate.emit(new Date(dataset.description.lastValue.timestamp));
    }
  }

  showCompleteTimespan() {
    const dataset = this.dataset();
    if (dataset.description.firstValue && dataset.description.lastValue) {
      let timespan = new Timespan(
        dataset.description.firstValue.timestamp,
        dataset.description.lastValue.timestamp,
      );

      if (
        dataset.description.firstValue.timestamp ==
        dataset.description.lastValue.timestamp
      ) {
        timespan.from = timespan.from - 1;
        timespan = this.timeSrvc.getBufferedTimespan(
          timespan,
          duration(1, 'hour').asMilliseconds(),
        );
      } else {
        timespan = this.timeSrvc.getBufferedTimespan(timespan, 0.05);
      }
      this.selectTimespan.emit(timespan);
    }
  }

  getTimeseriesDatasetChildren = computed(() =>
    this.dataset().children.filter((e) => e instanceof TimeseriesChild),
  );

  getAreaDatasetChildren = computed(() =>
    this.dataset().children.filter((e) => e instanceof AreaDatasetChild),
  );

  private checkDataInTimespan() {
    const dataset = this.dataset();
    const timeInterval = this.timeInterval();
    if (
      timeInterval &&
      dataset.description &&
      dataset.description.firstValue &&
      dataset.description.lastValue
    ) {
      this.hasData = this.timeSrvc.overlaps(
        timeInterval,
        dataset.description.firstValue.timestamp,
        dataset.description.lastValue.timestamp,
      );
    }
  }
}

import 'leaflet.markercluster';

import {
  AfterViewInit,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  OnChanges,
  SimpleChanges,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  DatasetType,
  HelgolandParameterFilter,
  HelgolandPlatform,
  HelgolandServicesConnector,
  HelgolandTimeseries,
  Location,
  LocationExpandParams,
  LocationSelectParams,
  StaFilter,
  StaInterfaceService,
  StatusIntervalResolverService,
  TimeseriesExtras,
} from '@helgoland/core';
import { HelgolandMapModule, MapSelectorComponent } from '@helgoland/map';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import GeoJSON from 'geojson';
import L, { Layer } from 'leaflet';
import { forkJoin, map, Observable } from 'rxjs';
import {
  andFilter,
  SubDataSourceService,
} from '../../../services/sub-data-source.service';
import {
  AppConfig,
  ConfigurationService,
} from '../../../services/configuration.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';

@Component({
  selector: 'station-map-selector',
  templateUrl: 'station-map-selector.component.html',
  styleUrls: ['station-map-selector.component.scss'],
  imports: [HelgolandMapModule, TranslateModule],
  standalone: true,
})
export class StationMapSelectorComponent
  extends MapSelectorComponent<HelgolandPlatform>
  implements OnChanges, AfterViewInit
{
  protected statusIntervalResolver = inject(StatusIntervalResolverService);
  protected servicesConnector = inject(HelgolandServicesConnector);
  private staSrvc = inject(StaInterfaceService);
  private subDataSource = inject(SubDataSourceService);
  private configSrvc =
    inject<ConfigurationService<AppConfig>>(ConfigurationService);
  private translate = inject(TranslateService);
  private errorHandler = inject(ErrorHandlerService);

  readonly cluster = input<boolean>();

  readonly clusterConfig = input<L.MarkerClusterGroupOptions>();

  readonly statusIntervals = input<boolean>();

  readonly showOnlyActive = input<boolean>();

  readonly ignoreStatusIntervalIfBeforeDuration = input(Infinity);

  constructor() {
    super();
    effect(() => {
      this.showOnlyActive();
      if (this.map && this.serviceUrl()) {
        this.drawGeometries(this.map, this.serviceUrl()!);
      }
    });
    // the button titles are the accessible names leaflet puts on the two links,
    // so they have to follow the language switch
    this.translate.onLangChange
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.addZoomControl());
  }

  override ngAfterViewInit() {
    super.ngAfterViewInit();
    this.addZoomControl();
  }

  // @helgoland/map creates the map with `zoomControl: false` and only adds the
  // control when its `zoomControlOptions` input *changes* - which never happens
  // here, because the first change detection runs before ngAfterViewInit creates
  // the map. Without the buttons, pinch is the only way to zoom out on a touch
  // device: a multipoint gesture with no single-pointer alternative (WCAG 2.5.1).
  // The keyboard does not count for that criterion.
  private addZoomControl() {
    const map = this.map;
    if (!map) {
      return;
    }
    if (this.zoomControl) {
      map.removeControl(this.zoomControl);
    }
    this.zoomControl = L.control
      .zoom({
        zoomInTitle: this.translate.instant('map-selection-view.map.zoom-in'),
        zoomOutTitle: this.translate.instant('map-selection-view.map.zoom-out'),
      })
      .addTo(map);
  }

  protected markerFeatureGroup: L.FeatureGroup | undefined;

  private mapEnd = viewChild<ElementRef<HTMLElement>>('mapEnd');

  // Moves focus past the map without touching the url - the fragment of a plain
  // anchor would end up in the permalink parameters.
  protected skipMap(event: Event) {
    event.preventDefault();
    this.mapEnd()?.nativeElement.focus();
  }

  override ngOnChanges(changes: SimpleChanges) {
    super.ngOnChanges(changes);
    const serviceUrl = this.serviceUrl();
    if (this.map && serviceUrl && changes['statusIntervals']) {
      this.drawGeometries(this.map, serviceUrl);
    }
    this.cd.markForCheck();
  }

  protected drawGeometries(map: L.Map, serviceUrl: string) {
    this.onContentLoading.emit(true);
    if (this.markerFeatureGroup) {
      map.removeLayer(this.markerFeatureGroup);
    }
    const filter = this.filter();
    if (this.statusIntervals() && filter && filter.phenomenon) {
      this.createValuedMarkers(serviceUrl, map);
    } else {
      this.createStationGeometries(serviceUrl, map);
    }
    this.cd.markForCheck();
  }

  protected createValuedMarkers(serviceUrl: string, map: L.Map) {
    this.servicesConnector
      .getDatasets(serviceUrl, {
        phenomenon: this.filter()?.phenomenon,
        expanded: true,
        type: DatasetType.Timeseries,
      })
      .subscribe({
        next: (datasets: HelgolandTimeseries[]) => {
          this.markerFeatureGroup = L.featureGroup();
          const obsList: Array<Observable<TimeseriesExtras>> = [];
          datasets.forEach((ts: HelgolandTimeseries) => {
            const obs = this.servicesConnector.getDatasetExtras(ts.internalId);
            obsList.push(obs);
            obs.subscribe((extras: TimeseriesExtras) => {
              let marker;
              if (extras.statusIntervals) {
                if (
                  ts.lastValue?.timestamp &&
                  ts.lastValue.value &&
                  ts.lastValue.timestamp >
                    new Date().getTime() -
                      this.ignoreStatusIntervalIfBeforeDuration()
                ) {
                  const interval =
                    this.statusIntervalResolver.getMatchingInterval(
                      ts.lastValue.value,
                      extras.statusIntervals,
                    );
                  if (interval) {
                    marker = this.createColoredMarker(
                      ts.platform,
                      interval.color,
                    );
                  }
                }
              }
              if (!marker) {
                marker = this.createDefaultColoredMarker(ts.platform);
              }
              marker.on('click', () => {
                this.onSelected.emit(ts.platform);
              });
              this.markerFeatureGroup!.addLayer(marker);
            });
          });

          forkJoin(obsList).subscribe(() => {
            this.zoomToMarkerBounds(this.markerFeatureGroup!.getBounds(), map);
            map.invalidateSize();
            this.onContentLoading.emit(false);
          });

          this.markerFeatureGroup.addTo(map);
        },
        error: (error) => console.error(error),
      });
  }

  protected createColoredMarker(
    station: HelgolandPlatform,
    color: string,
  ): Layer {
    const markerSelectorGenerator = this.markerSelectorGenerator();
    if (markerSelectorGenerator && markerSelectorGenerator.createFilledMarker) {
      return markerSelectorGenerator.createFilledMarker(station, color);
    }
    return this.createFilledMarker(station, color, 10);
  }

  protected createDefaultColoredMarker(station: HelgolandPlatform): Layer {
    const markerSelectorGenerator = this.markerSelectorGenerator();
    if (
      markerSelectorGenerator &&
      markerSelectorGenerator.createDefaultFilledMarker
    ) {
      return markerSelectorGenerator.createDefaultFilledMarker(station);
    }
    return this.createFilledMarker(station, '#000', 10);
  }

  protected createFilledMarker(
    station: HelgolandPlatform,
    color: string,
    radius: number,
  ): Layer {
    let geometry: Layer;
    if (station.geometry?.type === 'Point') {
      const point = station.geometry as GeoJSON.Point;
      geometry = L.circleMarker([point.coordinates[1], point.coordinates[0]], {
        color: '#000',
        fillColor: color,
        fillOpacity: 0.8,
        radius: 10,
        weight: 2,
      });
    } else {
      geometry = L.geoJSON(station.geometry, {
        style: (feature) => ({
          color: '#000',
          fillColor: color,
          fillOpacity: 0.8,
          weight: 2,
        }),
      });
    }
    if (geometry) {
      geometry.on('click', () => this.onSelected.emit(station));
      return geometry;
    }
    throw new Error('Could not create geometry');
  }

  protected createStationFilter(
    filter?: HelgolandParameterFilter,
  ): StaFilter<LocationSelectParams, LocationExpandParams> {
    const filterParams = [];
    if (this.showOnlyActive()) {
      filterParams.push(`Things/properties/active eq true`);
    }
    if (filter && filter.phenomenon) {
      filterParams.push(
        `Things/Datastreams/ObservedProperty/id eq '${filter.phenomenon}'`,
      );
    }
    return {
      $top: 10000,
      $select: `id,name,location,Things`,
      $filter: andFilter(
        this.subDataSource.filterFor('Locations'),
        ...filterParams,
      ),
    };
  }

  protected createHelgolandPlatform(loc: Location): HelgolandPlatform {
    if (loc['@iot.id'] && loc.name) {
      return new HelgolandPlatform(loc['@iot.id'], loc.name, [], loc.location);
    }
    throw new Error('Could not create helgoland platform');
  }

  protected createStationGeometries(serviceUrl: string, lmap: L.Map) {
    const defaultService = this.configSrvc.configuration.defaultService;
    if (defaultService?.apiUrl === serviceUrl) {
      const platformFilter: StaFilter<
        LocationSelectParams,
        LocationExpandParams
      > = this.createStationFilter(this.filter());
      this.staSrvc
        .aggregatePaging(this.staSrvc.getLocations(serviceUrl, platformFilter))
        .pipe(
          map((locs) => locs.value.map((e) => this.createHelgolandPlatform(e))),
        )
        .subscribe({
          next: (platforms) => this.successPlatformLoad(platforms, lmap),
          error: (error) => this.errorPlatformLoad(error, lmap),
        });
    } else {
      this.servicesConnector.getPlatforms(serviceUrl, this.filter()).subscribe({
        next: (res) => this.successPlatformLoad(res, lmap),
        error: (error) => this.errorPlatformLoad(error, lmap),
      });
    }
  }

  private successPlatformLoad(res: HelgolandPlatform[], lmap: L.Map) {
    if (this.cluster()) {
      this.markerFeatureGroup = L.markerClusterGroup({
        animate: true,
        iconCreateFunction: (cluster) => this.createClusterIcon(cluster),
        ...this.clusterConfig(),
      });
    } else {
      this.markerFeatureGroup = L.featureGroup();
    }
    if (res instanceof Array && res.length > 0) {
      res.forEach((entry) => {
        const marker = this.createDefaultGeometry(entry);
        if (marker) {
          this.markerFeatureGroup!.addLayer(marker);
        }
      });
      this.markerFeatureGroup.addTo(lmap);
      this.zoomToMarkerBounds(this.markerFeatureGroup.getBounds(), lmap);
    } else {
      this.onNoResultsFound.emit(true);
    }
    lmap.invalidateSize();
    this.onContentLoading.emit(false);
  }

  private createClusterIcon(cluster: L.MarkerCluster): L.DivIcon {
    const count = cluster.getChildCount();
    const size = count < 10 ? 'small' : count < 100 ? 'medium' : 'large';
    const label = this.translate.instant('map-selection-view.cluster-label');
    return L.divIcon({
      html: `<div style="box-shadow: 0 0 0 2px #fff"><span>${count}<span class="visually-hidden"> ${label}</span></span></div>`,
      className: `marker-cluster marker-cluster-${size}`,
      iconSize: L.point(40, 40),
    });
  }

  private errorPlatformLoad(error: any, lmap: L.Map) {
    this.errorHandler.error(
      this.translate.instant('map-selection-view.error-loading-stations'),
      error,
    );
    lmap.setView([0, 0], 1);
    this.onContentLoading.emit(false);
  }

  protected createDefaultGeometry(
    station: HelgolandPlatform,
  ): Layer | undefined {
    let layer: Layer | undefined = undefined;
    const markerSelectorGenerator = this.markerSelectorGenerator();
    if (
      markerSelectorGenerator &&
      markerSelectorGenerator.createDefaultGeometry
    ) {
      layer = markerSelectorGenerator.createDefaultGeometry(station);
    } else if (station.geometry) {
      layer = L.geoJSON(station.geometry, {
        pointToLayer: (_feature, latlng) =>
          L.marker(latlng, { alt: station.label, title: station.label }),
      });
    } else {
      console.error(station.id + ' has no geometry');
    }
    // register click event
    if (layer) {
      layer.on('click', () => this.onSelected.emit(station));
      layer.on('keydown', (event) => {
        const originalEvent = (event as L.LeafletKeyboardEvent).originalEvent;
        if (originalEvent.key === 'Enter' || originalEvent.key === ' ') {
          originalEvent.preventDefault();
          this.onSelected.emit(station);
        }
      });
    }
    return layer;
  }
}

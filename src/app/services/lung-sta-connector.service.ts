import { inject, Injectable } from '@angular/core';
import {
  DatasetFilter,
  DatastreamExpandParams,
  DatastreamSelectParams,
  FirstLastValue,
  HELGOLAND_SERVICE_CONNECTOR_HANDLER,
  HelgolandData,
  HelgolandDataFilter,
  HelgolandDataset,
  HelgolandParameterFilter,
  HelgolandTimeseries,
  HelgolandTimeseriesData,
  InternalDatasetId,
  LocationExpandParams,
  LocationSelectParams,
  Observation,
  ObservedPropertyExpandParams,
  ObservedPropertySelectParams,
  ReferenceValue,
  StaApiV1Connector,
  StaExpandParams,
  StaFilter,
  StaSelectParams,
  ThingExpandParams,
  ThingSelectParams,
  Timespan,
  TimeValueTuple,
} from '@helgoland/core';
import { forkJoin, map, mergeMap, Observable, of, throwError } from 'rxjs';
import {
  andFilter,
  SubDataSourceEntity,
  SubDataSourceService,
} from './sub-data-source.service';

interface StaRefValue {
  label: string;
  lastValue: {
    value: number;
    timestamp: string;
  };
  referenceValueId: string;
}

@Injectable()
export class LungStaApiConnector extends StaApiV1Connector {
  override name = 'LungStaApiConnector';
    // LUNG FROST serves to "distinct" datasources inside a single STA Instance.
    // To handle this we add "default filters" to each requests here.
    // Exceptions:
    // - queries by id (getDataset, getPlatform, ...) need no filter
    // - sensors (there is only a single dummy sensor for everything)

  private subDataSource = inject(SubDataSourceService);

  protected override createOfferingsFilter(
    params: HelgolandParameterFilter,
  ): StaFilter<ThingSelectParams, ThingExpandParams> {
    return this.withDataSource(super.createOfferingsFilter(params), 'Things');
  }

  protected override createPhenomenaFilter(
    params: HelgolandParameterFilter,
  ): StaFilter<ObservedPropertySelectParams, ObservedPropertyExpandParams> {
    return this.withDataSource(
      super.createPhenomenaFilter(params),
      'ObservedProperties',
    );
  }

  protected override createCategoriesFilter(
    params: HelgolandParameterFilter,
  ): StaFilter<ObservedPropertySelectParams, ObservedPropertyExpandParams> {
    return this.withDataSource(
      super.createCategoriesFilter(params),
      'ObservedProperties',
    );
  }

  protected override createFeaturesFilter(
    params: HelgolandParameterFilter,
  ): StaFilter<LocationSelectParams, LocationExpandParams> {
    return this.withDataSource(
      super.createFeaturesFilter(params),
      'Locations',
    );
  }

  protected override createStationFilter(
    filter: HelgolandParameterFilter,
  ): StaFilter<LocationSelectParams, LocationExpandParams> {
    return this.withDataSource(
      super.createStationFilter(filter),
      'Locations',
    );
  }

  protected override createDatastreamFilter(
    params: DatasetFilter,
  ): StaFilter<DatastreamSelectParams, DatastreamExpandParams> {
    return this.withDataSource(
      super.createDatastreamFilter(params),
      'Datastreams',
    );
  }

  private withDataSource<S extends StaSelectParams, E extends StaExpandParams>(
    filter: StaFilter<S, E>,
    entity: SubDataSourceEntity,
  ): StaFilter<S, E> {
    return {
      ...filter,
      $filter: andFilter(
        filter.$filter,
        this.subDataSource.filterFor(entity),
      ),
    };
  }

  override getDataset(
    internalId: InternalDatasetId,
    filter: DatasetFilter,
  ): Observable<HelgolandDataset> {
    if (this.filterTimeseriesMatchesNot(filter)) {
      return throwError(() => new Error('Could not create dataset'));
    }
    const firstFilter: StaFilter<
      DatastreamSelectParams,
      DatastreamExpandParams
    > = {
      $expand:
        'Thing,Thing/Locations,ObservedProperty,Sensor,Observations($orderby=phenomenonTime;$top=1)',
    };
    const lastFilter: StaFilter<
      DatastreamSelectParams,
      DatastreamExpandParams
    > = {
      $expand:
        'Observations($orderby=phenomenonTime desc;$top=1)',
      $select: { Observations: true, id: true },
    };
    const firstRequest = this.sta.getDatastream(
      internalId.url,
      internalId.id,
      firstFilter,
    );
    const lastRequest = this.sta.getDatastream(
      internalId.url,
      internalId.id,
      lastFilter,
    );
    return forkJoin({ first: firstRequest, last: lastRequest }).pipe(
      mergeMap((res) => {
        const first = this.getFirstLast(res.first.Observations);
        const last = this.getFirstLast(res.last.Observations);
        const refValues: StaRefValue[] =
          res.first.properties?.['referenceValues'];
        if (refValues && refValues.length > 0) {
          const refs = refValues.map((ref) => {
            const last = new FirstLastValue(
              new Date(ref.lastValue.timestamp).getTime(),
              ref.lastValue.value,
            );
            return new ReferenceValue(ref.referenceValueId, ref.label, last);
          });
          return of(
            this.createExpandedTimeseries(
              res.first,
              first,
              last,
              refs,
              internalId.url,
            ),
          );
        } else {
          return of(
            this.createExpandedTimeseries(
              res.first,
              first,
              last,
              [],
              internalId.url,
            ),
          );
        }
      }),
    );
  }

  override getDatasetData(
    dataset: HelgolandTimeseries,
    timespan: Timespan,
    filter: HelgolandDataFilter,
  ): Observable<HelgolandData> {
    return super.getDatasetData(dataset, timespan, filter).pipe(
      map((data) => {
        if (data instanceof HelgolandTimeseriesData) {
          data.referenceValues = {};
          dataset.referenceValues.forEach((ref) => {
            const val = ref.lastValue?.value;
            if (val !== undefined) {
              data.referenceValues[ref.referenceValueId] = {
                values: [
                  [timespan.from, { value: val }],
                  [timespan.to, { value: val }],
                ],
              };
            }
          });
        }
        return data;
      }),
    );
  }

  protected createTimeValueTuple(
    observations: Observation[],
  ): TimeValueTuple[] {
    return observations
      .filter((obs) => obs.phenomenonTime)
      .map(
        (obs) =>
          [
            new Date(obs.phenomenonTime!).getTime(),
            { value: parseFloat(obs.result as string) },
          ] as TimeValueTuple,
      );
  }
}

export const LungStaApiConnectorProvider = {
  provide: HELGOLAND_SERVICE_CONNECTOR_HANDLER,
  useClass: LungStaApiConnector,
  multi: true,
};

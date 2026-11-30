import { computed, inject, Injectable, signal } from '@angular/core';

import {
  ConfigurationService,
  SubDataSourceConfig,
} from './configuration.service';

/** The entity sets a list request can target. Sensors are never filtered. */
export type SubDataSourceEntity =
  | 'Things'
  | 'Locations'
  | 'Datastreams'
  | 'ObservedProperties';

/**
 * The sub data source of a permalink without a `ds` parameter. Links from
 * before the parameter existed only ever held Oberflächengewässer data, so this
 * stays fixed instead of following the order in the config.
 */
export const LEGACY_SUB_DATA_SOURCE = 'ow-chm';

/** Joins the defined parts with `and`; undefined when there is none. */
export function andFilter(
  ...parts: (string | undefined)[]
): string | undefined {
  const defined = parts.filter((part): part is string => !!part);
  if (defined.length === 0) {
    return undefined;
  }
  return defined.length === 1
    ? defined[0]
    : defined.map((part) => `(${part})`).join(' and ');
}

/**
 * The sub data source the user works with: a thematic slice of the single STA
 * endpoint (see `SelectedDataSourceService`). Every entity of one sub data
 * source carries `properties/datasource`, so all list requests are narrowed
 * down to it.
 *
 * Depends on nothing but the configuration on purpose: the sta connector
 * injects it, and `SelectedDataSourceService` would close a cycle through
 * `HelgolandServicesConnector`.
 */
@Injectable({
  providedIn: 'root',
})
export class SubDataSourceService {
  private configSrvc = inject(ConfigurationService);

  readonly subDataSources: SubDataSourceConfig[] =
    this.configSrvc.configuration?.subDataSources ?? [];

  private readonly _active = signal<SubDataSourceConfig | undefined>(
    this.subDataSources[0],
  );

  readonly active = this._active.asReadonly();

  readonly activeId = computed(() => this._active()?.id);

  /** Returns false for an unknown id, in which case nothing changes. */
  select(id: string): boolean {
    const subDataSource = this.subDataSources.find((ds) => ds.id === id);
    if (!subDataSource) {
      return false;
    }
    this._active.set(subDataSource);
    return true;
  }

  /** The `$filter` fragment that limits a list of `entity` to the active sub data source. */
  filterFor(entity: SubDataSourceEntity): string | undefined {
    const id = this._active()?.id;
    if (!id) {
      return undefined;
    }
    // ObservedProperties are shared between the sub data sources, so they are
    // matched through their datastreams.
    const path =
      entity === 'ObservedProperties'
        ? 'Datastreams/properties/datasource'
        : 'properties/datasource';
    return `${path} eq '${id}'`;
  }
}

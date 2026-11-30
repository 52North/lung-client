import { GraphDataEntry, SeriesGraphDataset } from '@helgoland/d3';
import moment from 'moment';

export type CellValue = string | number;

export interface TableRow {
  /** type of the row */
  rowType: string;
  /** raw timestamp, used for sorting */
  datum_uhrzeit: number;
  /** values of all columns applicable to this row's type; missing key = not applicable */
  values: Record<string, CellValue>;
}

export interface ColumnDef {
  key: string;
  /** header used in the table and in the export */
  title: string;
  sort?: boolean;
  /** short values (units, numbers, dates): column shrinks to its content, values don't wrap */
  compact?: boolean;
  /** only part of the export, not shown in the table */
  tableHidden?: boolean;
  /** value is a URL: shown as a link in the table, kept as plain text in the export */
  link?: boolean;
  value: (ds: SeriesGraphDataset, d: GraphDataEntry, date: Date) => CellValue;
  sortValue?: (row: TableRow) => CellValue;
  formatter?: (val: CellValue) => string;
}

/** marker for cells whose column does not apply to the row's type */
export const NOT_APPLICABLE = '–';

const additional = (ds: SeriesGraphDataset) => ds.description.additional;

/** Station columns of the surface water datasources (CHM, Biota). */
const SURFACE_WATER_STATION_COLUMNS: ColumnDef[] = [
  {
    key: 'gew_art',
    title: 'Gewässerart',
    sort: true,
    value: (ds) => additional(ds)?.['gew_art'] || '',
  },
  {
    key: 'bundesland',
    title: 'Bundesland',
    sort: true,
    value: (ds) => additional(ds)?.['location']?.['bundesland'] || '',
  },
  {
    key: 'mst_nr',
    title: 'Messstelle',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['mst_nr'] || '',
  },
  {
    key: 'ort',
    title: 'Ort',
    sort: true,
    value: (ds) => additional(ds)?.['ort'] || '',
  },
  {
    key: 'gewässername',
    title: 'Gewässername',
    sort: true,
    value: (ds) => additional(ds)?.['gew_name'] || '',
  },
  {
    key: 'wb_cd',
    title: 'Wasserkörper-Code',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['wb_cd'] || '',
  },
  {
    key: 'wb_type_cd',
    title: 'Wasserkörper-Typ',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['wb_type_cd'] || '',
  },
];

/** Station columns of the Grundwasser datasource */
const GROUNDWATER_STATION_COLUMNS: ColumnDef[] = [
  {
    key: 'messstelle',
    title: 'Messstellen-Nummer',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['messstelle'] || '',
  },
  {
    key: 'mst_name',
    title: 'Messstellen-Name',
    sort: true,
    value: (ds) => additional(ds)?.['mst_name'] || '',
  },
  {
    key: 'baujahr',
    title: 'Baujahr',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['baujahr'] || '',
  },
  {
    key: 'gel_h',
    title: 'Geländehöhe in m',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['gel_h'] || '',
  },
  {
    key: 'hy_sys_gelh',
    title: 'Höhensystem Geländehöhe',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['hy_sys_gelh'] || '',
  },
  {
    key: 'mp_h',
    title: 'Messpunkt-Höhe in m',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['mp_h'] || '',
  },
  {
    key: 'hy_sys_mp',
    title: 'Höhensystem Messpunkt-Höhe',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['hy_sys_mp'] || '',
  },
  {
    key: 'filter_von',
    title: 'Filteroberkante in m',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['filter_von'] || '',
  },
  {
    key: 'filter_bis',
    title: 'Filterunterkante in m',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['filter_bis'] || '',
  },
  {
    key: 'bid',
    title: 'Bohrungsschlüssel',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['bid'] || '',
  },
  {
    key: 'mst_art',
    title: 'Messstellen-Art',
    sort: true,
    value: (ds) => additional(ds)?.['mst_art'] || '',
  },
  {
    key: 'wk_gw',
    title: 'WRRL-Wasserkörper',
    sort: true,
    value: (ds) => additional(ds)?.['wk_gw'] || '',
  },
  {
    key: 'status',
    title: 'Status der Messstelle',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['status'] || '',
  },
  {
    key: 'latest_y',
    title: 'letztes Jahr der Probenahme',
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['latest_y'] || '',
  },
  {
    key: 'steckbrief',
    title: 'Steckbrief',
    sort: true,
    compact: true,
    link: true,
    value: (ds) => additional(ds)?.['steckbrief'] || '',
  },
  {
    key: 'svz',
    title: 'Schichtenverzeichnis',
    sort: true,
    compact: true,
    link: true,
    value: (ds) => additional(ds)?.['svz'] || '',
  },
];

const TIME_COLUMNS: ColumnDef[] = [
  {
    key: 'datum',
    title: 'Datum',
    sort: true,
    compact: true,
    value: (_ds, _d, date) =>
      date.toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
    sortValue: (row) => row.datum_uhrzeit,
  },
  {
    key: 'uhrzeit',
    title: 'Uhrzeit',
    sort: true,
    compact: true,
    value: (_ds, _d, date) =>
      date.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    sortValue: (row) => row.datum_uhrzeit,
  },
];

/** Sample columns shared by Biota - Fische and Biota - Muschel. */
const LAENGE_COLUMNS: ColumnDef[] = [
  {
    key: 'laenge_min',
    title: 'Länge Min in cm',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['laenge_min'] ?? '',
  },
  {
    key: 'laenge_max',
    title: 'Länge Max in cm',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['laenge_max'] ?? '',
  },
  {
    key: 'laenge_mit',
    title: 'mittlere Länge in cm',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['laenge_mit'] ?? '',
  },
  {
    key: 'laenge_std',
    title: 'Standardabweichung Länge in cm',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['laenge_std'] ?? '',
  },
];

/** Sample column shared by Biota - Fische and Biota - Muschel. */
const FM_EINHEIT_COLUMN: ColumnDef = {
  key: 'fm_einheit',
  title: 'Frischmasse Einheit',
  sort: true,
  compact: true,
  value: (_ds, d) => d.parameter?.['fm_einheit'] || '',
};

/** Sample column shared by Biota - Fische and Biota - Muschel. */
const TM_EINHEIT_COLUMN: ColumnDef = {
  key: 'tm_einheit',
  title: 'Trockenmasse Einheit',
  sort: true,
  compact: true,
  value: (_ds, d) => d.parameter?.['tm_einheit'] || '',
};

/** Sample columns shared by Biota - Fische and Biota - Muschel. */
const TM_RELATIV_COLUMNS: ColumnDef[] = [
  {
    key: 'tm_relativ',
    title: 'Trockenmasse relativ',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tm_relativ'] ?? '',
  },
  {
    key: 'tm_relativ_einheit',
    title: 'Trockenmasse Einheit',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tm_relativ_einheit'] || '',
  },
];

/** Sample columns shared by Biota - Fische and Biota - Muschel. */
const FETTGEHALT_COLUMNS: ColumnDef[] = [
  {
    key: 'fettgehalt',
    title: 'Fettgehalt',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['fettgehalt'] ?? '',
  },
  {
    key: 'fettgehalt_einheit',
    title: 'Fettgehalt Einheit',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['fettgehalt_einheit'] || '',
  },
];

const MATRIX_COLUMN: ColumnDef = {
  key: 'matrix',
  title: 'Matrix',
  sort: true,
  value: (ds) => additional(ds)?.['matrix'] || '',
};

const MEASUREMENT_COLUMNS: ColumnDef[] = [
  {
    key: 'parameter',
    title: 'Parameter',
    sort: true,
    value: (ds) => additional(ds)?.['observedProperty']?.definition || '',
  },
  {
    key: 'param_gruppen',
    title: 'Parameter-Gruppe',
    sort: true,
    compact: true,
    value: (ds) => (additional(ds)?.['phenomenon_group'] || []).join('; '),
  },
  {
    key: 'vorzeichen',
    title: 'Vorzeichen',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['vorzeichen'] || '',
  },
  {
    key: 'wert',
    title: 'Wert',
    sort: true,
    compact: true,
    value: (_ds, d) => d.value,
  },
  {
    key: 'einheit',
    title: 'Einheit',
    sort: true,
    compact: true,
    value: (ds) => ds.description.uom,
  },
];

const TIMESTAMP_COLUMN: ColumnDef = {
  key: 'zeitstempel',
  title: 'Zeitstempel',
  tableHidden: true,
  value: (_ds, d) => moment(d.timestamp).format(),
};

const CHM_COLUMNS: ColumnDef[] = [
  ...SURFACE_WATER_STATION_COLUMNS,
  ...TIME_COLUMNS,
  MATRIX_COLUMN,
  {
    key: 'methode',
    title: 'Methode',
    sort: true,
    value: (_ds, d) => d.parameter?.['methode'] || '',
  },
  {
    key: 'param_kurz',
    title: 'Parameter-Kurz',
    sort: true,
    value: (ds) => ds.description.phenomenonLabel || '',
  },
  ...MEASUREMENT_COLUMNS,
  {
    key: 'tiefe',
    title: 'Tiefe',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tiefe'] || '',
  },
  {
    key: 'tiefenstufe',
    title: 'Tiefenstufe',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tiefenstufe'] || '',
  },
  {
    key: 'tiefe_misch_von_m',
    title: 'Mischtiefe von',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tiefe_misch_von_m'] || '',
  },
  {
    key: 'tiefe_misch_bis_m',
    title: 'Mischtiefe bis',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tiefe_misch_bis_m'] || '',
  },
  TIMESTAMP_COLUMN,
];

const BIOTA_FISH_COLUMNS: ColumnDef[] = [
  ...SURFACE_WATER_STATION_COLUMNS,
  ...TIME_COLUMNS,
  {
    key: 'fisch_art',
    title: 'Fisch Art',
    sort: true,
    value: (ds) => additional(ds)?.['art'] || '',
  },
  {
    key: 'organ_name',
    title: 'organischer Name',
    sort: true,
    value: (ds) => additional(ds)?.['organ_name'] || '',
  },
  {
    key: 'anzahl_fische',
    title: 'Anzahl Fische in Probe',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['anzahl'] ?? '',
  },
  {
    key: 'alter_mit',
    title: 'mittleres Alter der Probe',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['alter_mit'] ?? '',
  },
  ...LAENGE_COLUMNS,
  {
    key: 'korpulenzfaktor',
    title: 'Korpulenzfaktor',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['korpulenzfaktor'] ?? '',
  },
  {
    key: 'fm',
    title: 'Frischmasse',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['fm'] ?? '',
  },
  FM_EINHEIT_COLUMN,
  {
    key: 'tm',
    title: 'Trockenmasse',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tm'] ?? '',
  },
  TM_EINHEIT_COLUMN,
  ...TM_RELATIV_COLUMNS,
  ...FETTGEHALT_COLUMNS,
  MATRIX_COLUMN,
  ...MEASUREMENT_COLUMNS,
  TIMESTAMP_COLUMN,
];

const BIOTA_MUSCHEL_COLUMNS: ColumnDef[] = [
  ...SURFACE_WATER_STATION_COLUMNS,
  ...TIME_COLUMNS,
  {
    key: 'muschel_art',
    title: 'Muschel Art',
    sort: true,
    value: (ds) => additional(ds)?.['art'] || '',
  },
  {
    key: 'anzahl_muscheln',
    title: 'Anzahl Muscheln in Probe',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['anzahl'] ?? '',
  },
  ...LAENGE_COLUMNS,
  ...FETTGEHALT_COLUMNS,
  {
    key: 'konditionsindex',
    title: 'Konditionsindex',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['konditionsindex'] ?? '',
  },
  {
    key: 'konditionsindex_einheit',
    title: 'Einheit Konditionsindex',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['konditionsindex_einheit'] || '',
  },
  {
    key: 'biota_fm',
    title: 'Frischmasse',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['biota_fm'] ?? '',
  },
  FM_EINHEIT_COLUMN,
  {
    key: 'biota_tm',
    title: 'Trockenmasse',
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['biota_tm'] ?? '',
  },
  TM_EINHEIT_COLUMN,
  ...TM_RELATIV_COLUMNS,
  MATRIX_COLUMN,
  ...MEASUREMENT_COLUMNS,
  TIMESTAMP_COLUMN,
];

const GROUNDWATER_COLUMNS: ColumnDef[] = [
  ...GROUNDWATER_STATION_COLUMNS,
  ...TIME_COLUMNS,
  ...MEASUREMENT_COLUMNS,
  TIMESTAMP_COLUMN,
];

/**
 * Columns per row type, in display and export order.
 */
export const ROW_TYPE_COLUMNS: Record<string, ColumnDef[]> = {
  Wasserphase: CHM_COLUMNS,
  'Feststoffphase, Sedimente': CHM_COLUMNS,
  'Feststoffphase, Schwebstoffe': CHM_COLUMNS,
  'Biota - Fische': BIOTA_FISH_COLUMNS,
  'Biota - Muschel': BIOTA_MUSCHEL_COLUMNS,
  Grundwasser: GROUNDWATER_COLUMNS,
};

/** fallback for row types not listed in ROW_TYPE_COLUMNS */
export const DEFAULT_COLUMNS = CHM_COLUMNS;

/**
 * Row type of a dataset: its matrix, or `Grundwasser` for the `gw-chm`
 * datasource, whose datasets carry no matrix.
 */
export function rowTypeFor(
  additional: Record<string, any> | undefined,
): string {
  return additional?.['datasource'] === 'gw-chm'
    ? 'Grundwasser'
    : additional?.['matrix'] || '';
}

export function columnDefsForRowType(rowType: string): ColumnDef[] {
  return ROW_TYPE_COLUMNS[rowType?.trim()] ?? DEFAULT_COLUMNS;
}

/**
 * Union of the columns applicable to the given rows. Columns keep the order
 * of the first row type they appear in; columns added by further row types
 * are appended.
 */
export function columnsForRows(
  rows: TableRow[],
  opts: { includeHidden?: boolean } = {},
): ColumnDef[] {
  const columnSets =
    rows.length === 0
      ? [DEFAULT_COLUMNS]
      : [...new Set(rows.map((r) => r.rowType))].map(columnDefsForRowType);
  const columns = new Map<string, ColumnDef>();
  columnSets.flat().forEach((c) => {
    if (!columns.has(c.key)) {
      columns.set(c.key, c);
    }
  });
  return [...columns.values()].filter(
    (c) => opts.includeHidden || !c.tableHidden,
  );
}

export function cellValue(row: TableRow, key: string): CellValue {
  return key in row.values ? row.values[key] : NOT_APPLICABLE;
}

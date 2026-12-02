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
  /** column position in table */
  order: number;
  sort?: boolean;
  /** short values (units, numbers, dates): column shrinks to its content, values don't wrap */
  compact?: boolean;
  /** only part of the export, not shown in the table */
  tableHidden?: boolean;
  /** 'link': value is a URL, shown as a link in the table, kept as plain text in the export */
  type?: 'link';
  value: (ds: SeriesGraphDataset, d: GraphDataEntry, date: Date) => CellValue;
  sortValue?: (row: TableRow) => CellValue;
}

/** marker for cells whose column does not apply to the row's type */
export const NOT_APPLICABLE = '–';

const additional = (ds: SeriesGraphDataset) => ds.description.additional;

/** Columns of every row type. */
const COMMON_COLUMNS: ColumnDef[] = [
  {
    key: 'datum',
    title: 'Datum',
    order: 30,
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
    order: 31,
    sort: true,
    compact: true,
    value: (_ds, _d, date) =>
      date.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    sortValue: (row) => row.datum_uhrzeit,
  },
  {
    key: 'parameter',
    title: 'Parameter',
    order: 70,
    sort: true,
    value: (ds) => additional(ds)?.['observedProperty']?.definition || '',
  },
  {
    key: 'param_gruppen',
    title: 'Parameter-Gruppe',
    order: 71,
    sort: true,
    compact: true,
    value: (ds) => (additional(ds)?.['phenomenon_group'] || []).join('; '),
  },
  {
    key: 'vorzeichen',
    title: 'Vorzeichen',
    order: 72,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['vorzeichen'] || '',
  },
  {
    key: 'wert',
    title: 'Wert',
    order: 73,
    sort: true,
    compact: true,
    value: (_ds, d) => d.value,
  },
  {
    key: 'einheit',
    title: 'Einheit',
    order: 74,
    sort: true,
    compact: true,
    value: (ds) => ds.description.uom,
  },
  {
    key: 'zeitstempel',
    title: 'Zeitstempel',
    order: -1,
    tableHidden: true,
    value: (_ds, d) => moment(d.timestamp).format(),
  },
];

/** Columns of the surface water row types (CHM, Biota). */
const SURFACE_WATER_COLUMNS: ColumnDef[] = [
  {
    key: 'gew_art',
    title: 'Gewässerart',
    order: 1,
    sort: true,
    value: (ds) => additional(ds)?.['gew_art'] || '',
  },
  {
    key: 'bundesland',
    title: 'Bundesland',
    order: 2,
    sort: true,
    value: (ds) => additional(ds)?.['location']?.['bundesland'] || '',
  },
  {
    key: 'mst_nr',
    title: 'Messstelle',
    order: 3,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['mst_nr'] || '',
  },
  {
    key: 'ort',
    title: 'Ort',
    order: 4,
    sort: true,
    value: (ds) => additional(ds)?.['ort'] || '',
  },
  {
    key: 'gewässername',
    title: 'Gewässername',
    order: 5,
    sort: true,
    value: (ds) => additional(ds)?.['gew_name'] || '',
  },
  {
    key: 'wb_cd',
    title: 'Wasserkörper-Code',
    order: 6,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['wb_cd'] || '',
  },
  {
    key: 'wb_type_cd',
    title: 'Wasserkörper-Typ',
    order: 7,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['wb_type_cd'] || '',
  },
  {
    key: 'matrix',
    title: 'Matrix',
    order: 65,
    sort: true,
    value: (ds) => additional(ds)?.['matrix'] || '',
  },
];

/** Columns shared by Biota - Fische and Biota - Muschel. */
const BIOTA_COLUMNS: ColumnDef[] = [
  {
    key: 'art',
    title: 'Art',
    order: 40,
    sort: true,
    value: (ds) => additional(ds)?.['art'] || '',
  },
  {
    key: 'anzahl',
    title: 'Anzahl in Probe',
    order: 42,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['anzahl'] ?? '',
  },
  {
    key: 'laenge_min',
    title: 'Länge Min in cm',
    order: 44,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['laenge_min'] ?? '',
  },
  {
    key: 'laenge_max',
    title: 'Länge Max in cm',
    order: 45,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['laenge_max'] ?? '',
  },
  {
    key: 'laenge_mit',
    title: 'mittlere Länge in cm',
    order: 46,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['laenge_mit'] ?? '',
  },
  {
    key: 'laenge_std',
    title: 'Standardabweichung Länge in cm',
    order: 47,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['laenge_std'] ?? '',
  },
  {
    key: 'fm_einheit',
    title: 'Frischmasse Einheit',
    order: 52,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['fm_einheit'] || '',
  },
  {
    key: 'tm_einheit',
    title: 'Trockenmasse Einheit',
    order: 54,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tm_einheit'] || '',
  },
  {
    key: 'tm_relativ',
    title: 'Trockenmasse relativ',
    order: 55,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tm_relativ'] ?? '',
  },
  {
    key: 'tm_relativ_einheit',
    title: 'Trockenmasse relativ Einheit',
    order: 56,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tm_relativ_einheit'] || '',
  },
  {
    key: 'fettgehalt',
    title: 'Fettgehalt',
    order: 57,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['fettgehalt'] ?? '',
  },
  {
    key: 'fettgehalt_einheit',
    title: 'Fettgehalt Einheit',
    order: 58,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['fettgehalt_einheit'] || '',
  },
];

const CHM_COLUMNS: ColumnDef[] = [
  ...COMMON_COLUMNS,
  ...SURFACE_WATER_COLUMNS,
  {
    key: 'methode',
    title: 'Methode',
    order: 66,
    sort: true,
    value: (_ds, d) => d.parameter?.['methode'] || '',
  },
  {
    key: 'param_kurz',
    title: 'Parameter-Kurz',
    order: 67,
    sort: true,
    value: (ds) => ds.description.phenomenonLabel || '',
  },
  {
    key: 'tiefe',
    title: 'Tiefe',
    order: 80,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tiefe'] || '',
  },
  {
    key: 'tiefenstufe',
    title: 'Tiefenstufe',
    order: 81,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tiefenstufe'] || '',
  },
  {
    key: 'tiefe_misch_von_m',
    title: 'Mischtiefe von',
    order: 82,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tiefe_misch_von_m'] || '',
  },
  {
    key: 'tiefe_misch_bis_m',
    title: 'Mischtiefe bis',
    order: 83,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tiefe_misch_bis_m'] || '',
  },
];

const BIOTA_FISH_COLUMNS: ColumnDef[] = [
  ...COMMON_COLUMNS,
  ...SURFACE_WATER_COLUMNS,
  ...BIOTA_COLUMNS,
  {
    key: 'organ_name',
    title: 'organischer Name',
    order: 41,
    sort: true,
    value: (ds) => additional(ds)?.['organ_name'] || '',
  },
  {
    key: 'alter_mit',
    title: 'mittleres Alter der Probe',
    order: 43,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['alter_mit'] ?? '',
  },
  {
    key: 'korpulenzfaktor',
    title: 'Korpulenzfaktor',
    order: 48,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['korpulenzfaktor'] ?? '',
  },
  {
    key: 'fm',
    title: 'Frischmasse',
    order: 51,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['fm'] ?? '',
  },
  {
    key: 'tm',
    title: 'Trockenmasse',
    order: 53,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['tm'] ?? '',
  },
];

const BIOTA_MUSCHEL_COLUMNS: ColumnDef[] = [
  ...COMMON_COLUMNS,
  ...SURFACE_WATER_COLUMNS,
  ...BIOTA_COLUMNS,
  {
    key: 'konditionsindex',
    title: 'Konditionsindex',
    order: 49,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['konditionsindex'] ?? '',
  },
  {
    key: 'konditionsindex_einheit',
    title: 'Einheit Konditionsindex',
    order: 50,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['konditionsindex_einheit'] || '',
  },
  {
    key: 'fm',
    title: 'Frischmasse',
    order: 51,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['biota_fm'] ?? '',
  },
  {
    key: 'tm',
    title: 'Trockenmasse',
    order: 53,
    sort: true,
    compact: true,
    value: (_ds, d) => d.parameter?.['biota_tm'] ?? '',
  },
];

const GROUNDWATER_COLUMNS: ColumnDef[] = [
  ...COMMON_COLUMNS,
  {
    key: 'messstelle',
    title: 'Messstellen-Nummer',
    order: 10,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['messstelle'] || '',
  },
  {
    key: 'mst_name',
    title: 'Messstellen-Name',
    order: 11,
    sort: true,
    value: (ds) => additional(ds)?.['mst_name'] || '',
  },
  {
    key: 'baujahr',
    title: 'Baujahr',
    order: 12,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['baujahr'] || '',
  },
  {
    key: 'gel_h',
    title: 'Geländehöhe in m',
    order: 13,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['gel_h'] || '',
  },
  {
    key: 'hy_sys_gelh',
    title: 'Höhensystem Geländehöhe',
    order: 14,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['hy_sys_gelh'] || '',
  },
  {
    key: 'mp_h',
    title: 'Messpunkt-Höhe in m',
    order: 15,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['mp_h'] || '',
  },
  {
    key: 'hy_sys_mp',
    title: 'Höhensystem Messpunkt-Höhe',
    order: 16,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['hy_sys_mp'] || '',
  },
  {
    key: 'filter_von',
    title: 'Filteroberkante in m',
    order: 17,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['filter_von'] || '',
  },
  {
    key: 'filter_bis',
    title: 'Filterunterkante in m',
    order: 18,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['filter_bis'] || '',
  },
  {
    key: 'bid',
    title: 'Bohrungsschlüssel',
    order: 19,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['bid'] || '',
  },
  {
    key: 'mst_art',
    title: 'Messstellen-Art',
    order: 20,
    sort: true,
    value: (ds) => additional(ds)?.['mst_art'] || '',
  },
  {
    key: 'wk_gw',
    title: 'WRRL-Wasserkörper',
    order: 21,
    sort: true,
    value: (ds) => additional(ds)?.['wk_gw'] || '',
  },
  {
    key: 'status',
    title: 'Status der Messstelle',
    order: 22,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['status'] || '',
  },
  {
    key: 'latest_y',
    title: 'letztes Jahr der Probenahme',
    order: 23,
    sort: true,
    compact: true,
    value: (ds) => additional(ds)?.['latest_y'] || '',
  },
  {
    key: 'steckbrief',
    title: 'Steckbrief',
    order: 24,
    sort: true,
    compact: true,
    type: 'link',
    value: (ds) => additional(ds)?.['steckbrief'] || '',
  },
  {
    key: 'svz',
    title: 'Schichtenverzeichnis',
    order: 25,
    sort: true,
    compact: true,
    type: 'link',
    value: (ds) => additional(ds)?.['svz'] || '',
  },
];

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
 * Union of the columns applicable to the given rows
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
  return [...columns.values()]
    .filter((c) => opts.includeHidden || !c.tableHidden)
    .sort((a, b) => a.order - b.order);
}

export function cellValue(row: TableRow, key: string): CellValue {
  return key in row.values ? row.values[key] : NOT_APPLICABLE;
}

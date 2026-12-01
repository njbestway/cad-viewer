import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import {
  AcDbArc,
  AcDbAttribute,
  AcDbBlockReference,
  AcDbCircle,
  AcDbCurve,
  type AcDbDatabase,
  type AcDbEntity,
  AcDbMText,
  AcDbObjectId,
  AcDbText
} from '@mlightcad/data-model'

/**
 * Extractable property columns (AutoCAD DATAEXTRACTION object / geometry /
 * attribute categories, curated for the web BOM workflow).
 */
export type MlExtractionColumn =
  | 'type'
  | 'layer'
  | 'blockName'
  | 'attributes'
  | 'count'
  | 'length'
  | 'area'
  | 'radius'
  | 'diameter'
  | 'text'
  | 'positionX'
  | 'positionY'
  | 'positionZ'
  | 'color'
  | 'lineType'
  | 'handle'

/** Default column set offered on first open. */
export const DEFAULT_EXTRACTION_COLUMNS: MlExtractionColumn[] = [
  'type',
  'layer',
  'blockName',
  'count',
  'length',
  'area',
  'text'
]

/** One extracted object row keyed by column. */
export interface MlExtractionRow {
  objectId: AcDbObjectId
  type: string
  values: Partial<Record<MlExtractionColumn, string | number>>
}

/** Curve length via parameter distance; `undefined` for non-curves. */
function curveLength(entity: AcDbEntity): number | undefined {
  if (!(entity instanceof AcDbCurve)) return undefined
  const start = entity.getDistAtParam(entity.startParam)
  const end = entity.getDistAtParam(entity.endParam)
  if (start == null || end == null) return undefined
  const length = Math.abs(end - start)
  return Number.isFinite(length) ? length : undefined
}

/** Attribute tag/value pairs of an INSERT, joined for one spreadsheet cell. */
function insertAttributes(entity: AcDbBlockReference): string | undefined {
  const parts: string[] = []
  for (const attribute of entity.attributeIterator()) {
    if (attribute instanceof AcDbAttribute) {
      parts.push(`${attribute.tag}=${attribute.textString}`)
    }
  }
  return parts.length > 0 ? parts.join('; ') : undefined
}

function textOf(entity: AcDbEntity): string | undefined {
  if (entity instanceof AcDbText) return entity.textString
  if (entity instanceof AcDbMText) return entity.contents
  if (entity instanceof AcDbAttribute) return entity.textString
  return undefined
}

function positionOf(entity: AcDbEntity): { x: number; y: number; z: number } | undefined {
  if (entity instanceof AcDbBlockReference) return entity.position
  if (entity instanceof AcDbText) return entity.position
  if (entity instanceof AcDbMText) return entity.location
  if (entity instanceof AcDbCircle) return entity.center
  if (entity instanceof AcDbArc) return entity.center
  return undefined
}

/** Extracts one row of property values from a single entity. */
export function extractEntityRow(entity: AcDbEntity): MlExtractionRow {
  const values: MlExtractionRow['values'] = {
    type: entity.type,
    layer: entity.layer,
    color: entity.color.toString(),
    lineType: entity.lineType,
    handle: entity.objectId
  }

  if (entity instanceof AcDbBlockReference) {
    values.blockName = entity.blockName
    values.attributes = insertAttributes(entity)
  }
  const length = curveLength(entity)
  if (length != null) values.length = length
  if (entity instanceof AcDbCurve && entity.area > 0) {
    values.area = entity.area
  }
  if (entity instanceof AcDbCircle || entity instanceof AcDbArc) {
    values.radius = entity.radius
    values.diameter = entity.radius * 2
  }
  const text = textOf(entity)
  if (text != null && text !== '') values.text = text
  const position = positionOf(entity)
  if (position) {
    values.positionX = position.x
    values.positionY = position.y
    values.positionZ = position.z
  }
  return { objectId: entity.objectId, type: entity.type, values }
}

/**
 * Collects extraction rows from model space, or from an explicit id list
 * (the current selection). Invisible entities are skipped, matching what
 * the user actually sees in the drawing.
 */
export function collectExtractionRows(
  db: AcDbDatabase,
  ids?: AcDbObjectId[]
): MlExtractionRow[] {
  const blockTable = db.tables.blockTable
  const rows: MlExtractionRow[] = []
  if (ids) {
    for (const id of ids) {
      const entity = blockTable.getEntityById(id)
      if (entity && entity.visibility) rows.push(extractEntityRow(entity))
    }
    return rows
  }
  for (const entity of blockTable.modelSpace.newIterator()) {
    if (entity.visibility) rows.push(extractEntityRow(entity))
  }
  return rows
}

/** Distinct entity type names present in the rows (for the type filter). */
export function extractionTypes(rows: MlExtractionRow[]): string[] {
  return [...new Set(rows.map(row => row.type))].sort()
}

/**
 * Aggregates rows by type + layer + block name (AutoCAD "combine identical
 * rows" behavior): count per group and sums of the numeric quantity columns.
 */
export function aggregateExtractionRows(
  rows: MlExtractionRow[]
): MlExtractionRow[] {
  const groups = new Map<string, MlExtractionRow>()
  for (const row of rows) {
    const key = `${row.type}|${row.values.layer ?? ''}|${row.values.blockName ?? ''}`
    let group = groups.get(key)
    if (!group) {
      group = {
        objectId: row.objectId,
        type: row.type,
        values: {
          type: row.type,
          layer: row.values.layer,
          blockName: row.values.blockName,
          count: 0
        }
      }
      groups.set(key, group)
    }
    const count = group.values.count
    group.values.count = (typeof count === 'number' ? count : 0) + 1
    for (const column of ['length', 'area'] as const) {
      const value = row.values[column]
      if (typeof value === 'number') {
        const prev = group.values[column]
        group.values[column] = (typeof prev === 'number' ? prev : 0) + value
      }
    }
  }
  return [...groups.values()]
}

/** Active database, or `undefined` when no document is open. */
export function extractionDatabase(): AcDbDatabase | undefined {
  return AcApDocManager.instance?.curDocument?.database
}
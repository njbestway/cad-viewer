import { AcGePoint3d } from '@mlightcad/data-model'

import { AcEdPromptNumericalOptions } from './AcEdPromptNumericalOptions.js'

/**
 * Options for prompting the user to input a distance, similar to
 * AutoCAD .NET `PromptDistanceOptions`.
 *
 * Supports a base point, default distance, 2D projection, dashed-line preview, and keywords.
 */
export class AcEdPromptDistanceOptions extends AcEdPromptNumericalOptions {
  private _basePoint?: AcGePoint3d
  private _useBasePoint: boolean = false
  private _useDashedLine: boolean = true
  private _only2d: boolean = true
  private _referenceLength: number = 1

  /**
   * Constructs a new `AcEdPromptDistanceOptions` with a prompt message.
   * @param message - The message shown to the user in the prompt.
   */
  constructor(message: string) {
    super(message)
    this.allowNegative = false
  }

  /**
   * Gets or sets the base point for the distance prompt.
   * Corresponds to `PromptDistanceOptions.BasePoint`.
   */
  get basePoint(): AcGePoint3d | undefined {
    return this._basePoint
  }
  set basePoint(point: AcGePoint3d | undefined) {
    if (!this.isReadOnly) {
      if (point == null) {
        this._basePoint = point
      } else {
        this._basePoint = this._basePoint
          ? this._basePoint.copy(point)
          : new AcGePoint3d(point)
      }
    }
  }

  /**
   * Gets or sets whether the base point should be used for the prompt.
   * When true, a rubber-band line from the base point to the cursor may be shown.
   * Corresponds to `PromptDistanceOptions.UseBasePoint`.
   */
  get useBasePoint(): boolean {
    return this._useBasePoint
  }
  set useBasePoint(flag: boolean) {
    if (!this.isReadOnly) {
      this._useBasePoint = flag
    }
  }

  /**
   * Gets or sets whether a dashed-line (“rubber band”) is drawn from the base point to the cursor.
   * Corresponds to `PromptDistanceOptions.UseDashedLine`.
   */
  get useDashedLine(): boolean {
    return this._useDashedLine
  }
  set useDashedLine(flag: boolean) {
    if (!this.isReadOnly) {
      this._useDashedLine = flag
    }
  }

  /**
   * Gets or sets whether the distance should be measured in 2D (projected into the current UCS).
   * If true, the returned distance is the 2D projection from the base point.
   * Corresponds to `PromptDistanceOptions.Only2d`.
   */
  get only2d(): boolean {
    return this._only2d
  }
  set only2d(flag: boolean) {
    if (!this.isReadOnly) {
      this._only2d = flag
    }
  }

  /**
   * Gets or sets the reference length the dragged distance is divided by.
   *
   * With the default `1` the prompt returns the raw cursor distance. Setting
   * another positive length makes the dragged value a ratio instead (for
   * example SCALE derives it from the selection so dragging one radius away
   * from a circle center yields factor `1`). Typed numbers are never divided.
   * Invalid values (non-finite or non-positive) are ignored.
   */
  get referenceLength(): number {
    return this._referenceLength
  }
  set referenceLength(value: number) {
    if (!this.isReadOnly && Number.isFinite(value) && value > 0) {
      this._referenceLength = value
    }
  }
}

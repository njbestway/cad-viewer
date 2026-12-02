import type { AcEdKeyword } from '../prompt/AcEdKeyword.js'
import { AcEdPromptKeywordOptions } from '../prompt/AcEdPromptKeywordOptions.js'
import { AcEdCommandLine } from '../ui/AcEdCommandLine.js'
import { AcEdInputSession } from './AcEdInputSession.js'

/**
 * Outcome of a selection-input session.
 *
 * Built-in selection keywords (ALL/Previous/…) never resolve the session; they
 * are applied through {@link AcEdSelectionSession.onBuiltinKeyword} and the
 * prompt stays alive. The session only finishes on:
 * - `ok`: empty Enter — accept the current selection set.
 * - `cancel`: Escape — abort the prompt.
 * - `keyword`: a command-registered keyword — bubble to the command.
 */
export type AcEdSelectionSessionResult =
  | { type: 'ok' }
  | { type: 'cancel' }
  | { type: 'keyword'; keyword: string }

/**
 * Command-line session for the interactive "Select objects:" prompt.
 *
 * Unlike {@link AcEdKeywordSession}, which finishes on any valid keyword, this
 * session distinguishes built-in selection keywords (consumed internally via a
 * callback, prompt continues) from command-registered keywords (finish and
 * bubble out). This lets AutoCAD selection keywords such as `ALL` be typed at
 * the selection prompt instead of falling through to command dispatch.
 */
export class AcEdSelectionSession extends AcEdInputSession<AcEdSelectionSessionResult> {
  /**
   * @param cli - Command-line UI adapter.
   * @param options - Merged keyword options (built-in hidden + command visible).
   * @param onBuiltinKeyword - Applies a built-in selection operation; the
   *   callback mutates the selection set / prompt mode and the session re-renders.
   * @param isBuiltinKeyword - Whether the resolved keyword object is a built-in
   *   selection keyword (identity-based, so a command keyword sharing a built-in
   *   global name such as HATCH's `Undo` is correctly treated as a command keyword).
   * @param allowTyping - When false only clickable keywords are accepted.
   */
  constructor(
    private cli: AcEdCommandLine,
    private options: AcEdPromptKeywordOptions,
    private onBuiltinKeyword: (globalName: string) => void,
    private isBuiltinKeyword: (keyword: AcEdKeyword) => boolean,
    private allowTyping: boolean = true
  ) {
    super()
  }

  protected onStart(): void {
    this.cli.clearInput()
    this.cli.setInputReadOnly(!this.allowTyping)
    this.renderPrompt()
    this.cli.focusInput()
  }

  private renderPrompt(): void {
    this.cli.renderKeywordPrompt(this.options, globalName =>
      this.handleKeyword(this.resolveByGlobalName(globalName))
    )
  }

  /**
   * Resolves a clicked chip's global name back to its keyword object. Command
   * keywords are registered before the built-ins, so the first match wins any
   * same-global-name collision (e.g. HATCH's `Undo` beats the built-in `Undo`).
   */
  private resolveByGlobalName(globalName: string): AcEdKeyword | undefined {
    return this.options.keywords
      .toArray()
      .find(kw => kw.globalName === globalName)
  }

  /**
   * Routes a resolved keyword object: built-in operations are applied and the
   * prompt re-rendered (session stays active); command keywords finish.
   */
  private handleKeyword(keyword: AcEdKeyword | undefined): void {
    if (!keyword) return
    if (this.isBuiltinKeyword(keyword)) {
      this.onBuiltinKeyword(keyword.globalName)
      // The callback may have changed the prompt message (Add/Remove mode).
      this.renderPrompt()
      this.cli.clearInput()
      this.cli.focusInput()
      return
    }
    this.finish({ type: 'keyword', keyword: keyword.globalName })
  }

  handleEnter(value: string): boolean {
    if (!this.allowTyping) return true
    if (!value.trim()) {
      this.finish({ type: 'ok' })
      return true
    }
    const keyword = this.options.keywords.findByName(value)
    if (keyword) {
      this.handleKeyword(keyword)
      return true
    }
    return false
  }

  handleEscape(): void {
    this.finish({ type: 'cancel' })
  }

  protected cleanup(): void {
    this.cli.setInputReadOnly(false)
    this.cli.clear()
  }
}
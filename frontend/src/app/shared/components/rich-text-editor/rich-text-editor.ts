import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  forwardRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import { ToastService } from '../../../core/ui/toast.service';
import { sanitizeRichHtml } from '../../utils/rich-html';

/** A toolbar button that runs one browser editing command. */
interface ToolbarCommand {
  command: string;
  /** Tooltip and accessible name. */
  label: string;
  /** Short text shown on the button. */
  glyph: string;
  value?: string;
}

/** Inline images are stored in the HTML, so they are kept small. */
const MAX_IMAGE_BYTES = 1_500_000;
const IMAGE_TYPES = 'image/png,image/jpeg,image/webp,image/gif';

/**
 * Rich-text editor for step procedures, usable with reactive forms
 * (`formControlName="procedureHtml"`).
 *
 * The toolbar matches the prototype: history, inline styles, lists,
 * alignment, indentation, block format, font size, text and highlight colour,
 * images, tables, links and an HTML source view. It uses contenteditable with
 * the browser's editing commands, which keeps the bundle small. Pasted and
 * hand-written HTML is cleaned here, and the API sanitises it again on save.
 */
@Component({
  selector: 'cbt-rich-text-editor',
  imports: [TranslatePipe],
  templateUrl: './rich-text-editor.html',
  styleUrl: './rich-text-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => RichTextEditor), multi: true }],
})
export class RichTextEditor implements ControlValueAccessor {
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(TranslationService);

  readonly ariaLabel = input('');
  readonly minHeight = input(260);

  protected readonly disabled = signal(false);
  /** True while the HTML source is shown instead of the formatted content. */
  protected readonly sourceMode = signal(false);
  protected readonly source = signal('');

  /** Button groups, in the prototype's order. */
  protected readonly commandGroups: ToolbarCommand[][] = [
    [
      { command: 'undo', label: 'Undo', glyph: '↶' },
      { command: 'redo', label: 'Redo', glyph: '↷' },
    ],
    [
      { command: 'bold', label: 'Bold', glyph: 'B' },
      { command: 'italic', label: 'Italic', glyph: 'I' },
      { command: 'underline', label: 'Underline', glyph: 'U' },
      { command: 'strikeThrough', label: 'Strikethrough', glyph: 'S' },
      { command: 'subscript', label: 'Subscript', glyph: 'x₂' },
      { command: 'superscript', label: 'Superscript', glyph: 'x²' },
    ],
    [
      { command: 'insertUnorderedList', label: 'Bulleted List', glyph: '• List' },
      { command: 'insertOrderedList', label: 'Numbered List', glyph: '1. List' },
    ],
    [
      { command: 'justifyLeft', label: 'Align Left', glyph: '←' },
      { command: 'justifyCenter', label: 'Align Centre', glyph: '≡' },
      { command: 'justifyRight', label: 'Align Right', glyph: '→' },
    ],
    [
      { command: 'indent', label: 'Indent', glyph: 'Indent' },
      { command: 'outdent', label: 'Outdent', glyph: 'Outdent' },
      { command: 'removeFormat', label: 'Clear Formatting', glyph: 'Clear' },
    ],
  ];

  protected readonly blockFormats = [
    { value: 'p', label: 'Paragraph' },
    { value: 'h2', label: 'Heading 2' },
    { value: 'h3', label: 'Heading 3' },
    { value: 'blockquote', label: 'Quote' },
  ];
  protected readonly fontSizes = ['1', '2', '3', '4', '5', '6', '7'];

  private readonly editable = viewChild.required<ElementRef<HTMLDivElement>>('editable');
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  // Forms may write a value before the view exists; it is applied after the first render.
  private pendingValue: string | null = null;
  private viewReady = false;

  constructor() {
    afterNextRender(() => {
      this.viewReady = true;
      this.editable().nativeElement.innerHTML = this.pendingValue ?? '';
    });
  }

  writeValue(value: string | null): void {
    if (this.viewReady) {
      this.editable().nativeElement.innerHTML = value ?? '';
      this.source.set(value ?? '');
    } else {
      this.pendingValue = value;
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  // ------------------------------------------------------------ toolbar

  protected run(item: ToolbarCommand): void {
    this.exec(item.command, item.value);
  }

  /** Format and Size are one-shot selects: apply the choice, then reset. */
  protected applySelect(command: 'formatBlock' | 'fontSize', select: HTMLSelectElement): void {
    if (select.value) {
      this.exec(command, select.value);
    }
    select.selectedIndex = 0;
  }

  protected setColour(command: 'foreColor' | 'hiliteColor', colour: string): void {
    this.exec(command, colour);
  }

  protected insertImage(): void {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = IMAGE_TYPES;
    picker.onchange = () => {
      const file = picker.files?.[0];
      if (!file) {
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        this.toast.error(this.i18n.t('Choose an image under 1.5 MB.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const image = document.createElement('img');
        image.src = String(reader.result);
        image.alt = file.name;
        this.exec('insertHTML', image.outerHTML);
      };
      reader.readAsDataURL(file);
    };
    picker.click();
  }

  protected insertTable(): void {
    const rows = Number(window.prompt(this.i18n.t('Number Of Rows'), '3'));
    const columns = Number(window.prompt(this.i18n.t('Number Of Columns'), '3'));
    if (!Number.isInteger(rows) || !Number.isInteger(columns) || rows < 1 || columns < 1 || rows > 20 || columns > 10) {
      return;
    }
    const row = `<tr>${'<td><br></td>'.repeat(columns)}</tr>`;
    this.exec('insertHTML', `<table><tbody>${row.repeat(rows)}</tbody></table><p><br></p>`);
  }

  protected insertLink(): void {
    const url = window.prompt(this.i18n.t('Enter Link URL'), 'https://');
    // Only web and mail links; the API removes anything else as well.
    if (url && /^(https?:\/\/|mailto:)/i.test(url)) {
      this.exec('createLink', url);
    }
  }

  /** Switches between the formatted view and the HTML source. */
  protected toggleSource(): void {
    const element = this.editable().nativeElement;
    if (this.sourceMode()) {
      element.innerHTML = sanitizeRichHtml(this.source());
      this.sourceMode.set(false);
      this.emitChange();
    } else {
      this.source.set(element.innerHTML);
      this.sourceMode.set(true);
    }
  }

  // ------------------------------------------------------------ content

  protected emitChange(): void {
    const element = this.editable().nativeElement;
    // An editor that only contains an empty line counts as empty.
    const html = element.textContent?.trim() || element.querySelector('img,table') ? element.innerHTML : '';
    this.onChange(html);
  }

  protected sourceChanged(value: string): void {
    this.source.set(value);
    this.onChange(sanitizeRichHtml(value));
  }

  protected touched(): void {
    this.onTouched();
  }

  /** Pastes formatted content, cleaned of anything the API would not keep. */
  protected onPaste(event: ClipboardEvent): void {
    const data = event.clipboardData;
    if (!data) {
      return;
    }
    event.preventDefault();
    const html = data.getData('text/html');
    if (html) {
      this.exec('insertHTML', sanitizeRichHtml(html));
    } else {
      this.exec('insertText', data.getData('text/plain'));
    }
  }

  private exec(command: string, value?: string): void {
    if (this.disabled() || this.sourceMode()) {
      return;
    }
    this.editable().nativeElement.focus();
    // execCommand is deprecated but remains the only cross-browser way to edit
    // contenteditable content without a third-party editor.
    document.execCommand(command, false, value);
    this.emitChange();
  }
}

import { PDFCheckBox, PDFDropdown, PDFName, PDFOptionList, PDFRadioGroup, PDFTextField } from '@cantoo/pdf-lib';
import { UserError } from '@/lib/errors';
import { loadPdf } from './document';
import { drawPlacements, embedPictures, type Picture, type Placement } from './stamp';

export interface FieldValue {
  name: string;
  /** Text, chosen options, or for check boxes and radio buttons the state. */
  value: string | string[] | boolean;
}

export interface FillOptions {
  values: FieldValue[];
  /** Text that PDF fonts can't show. Its fields are replaced by these pictures. */
  pictures: Picture[];
  placements: Placement[];
  replaced: string[];
  /** Turns the fields into plain page content. */
  flatten: boolean;
}

export async function fillForm(bytes: Uint8Array, { values, pictures, placements, replaced, flatten }: FillOptions): Promise<Uint8Array> {
  const document = await loadPdf(bytes);
  const form = document.getForm();
  for (const { name, value } of values) {
    const field = form.getFieldMaybe(name);
    if (!field) continue;
    try {
      if (field instanceof PDFTextField) field.setText(String(value));
      else if (field instanceof PDFCheckBox) {
        if (value === true) field.check();
        else field.uncheck();
      } else if (field instanceof PDFRadioGroup) {
        // A button is known by its inner name or by the text in the form.
        const inner = PDFName.of(value ? String(value) : 'Off');
        if (!value || field.acroField.getOnValues().includes(inner)) field.acroField.setValue(inner);
        else field.select(String(value));
      } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
        const chosen = (Array.isArray(value) ? value : [value as string]).filter((item) => item !== '');
        if (chosen.length === 0) field.clear();
        else field.select(chosen);
      }
    } catch {
      throw new UserError(`The field “${name}” could not be filled with this value. Change it and try again.`);
    }
  }
  for (const name of replaced) {
    const field = form.getFieldMaybe(name);
    if (field) form.removeField(field);
  }
  if (placements.length > 0) drawPlacements(document, await embedPictures(document, pictures), placements);
  if (flatten) form.flatten();
  return document.save();
}

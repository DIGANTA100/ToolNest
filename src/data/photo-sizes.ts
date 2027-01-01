export interface PhotoSize {
  id: string;
  name: string;
  unit: 'mm' | 'px';
  width: number;
  height: number;
  /** Lowest and highest head height, chin to crown, in the same unit. */
  head?: [number, number];
  maxKb?: number;
  note?: string;
}

/**
 * Sizes as the authorities published them in January 2027:
 * gov.uk/photos-for-passports, travel.state.gov, canada.ca (passport photos),
 * mzv.gov.cz and polen.diplo.de (Schengen visa), indianvisaonline.gov.in.
 */
export const photoSizes: PhotoSize[] = [
  {
    id: '35x45',
    name: '35 × 45 mm, most countries',
    unit: 'mm',
    width: 35,
    height: 45,
    head: [32, 34],
    note: 'Used for Schengen visas and many passports. The UK has the same size, but does not accept printed photos that were cut out of a larger picture.',
  },
  {
    id: 'us',
    name: '2 × 2 inch, USA',
    unit: 'mm',
    width: 50.8,
    height: 50.8,
    head: [25, 35],
    note: 'For US passports and visas. The head must be 25 to 35 mm high.',
  },
  {
    id: 'canada',
    name: '50 × 70 mm, Canadian passport',
    unit: 'mm',
    width: 50,
    height: 70,
    head: [31, 36],
    note: 'The face must be 31 to 36 mm high. Check canada.ca first: printed photos need the details of the photographer on the back.',
  },
  {
    id: 'india-evisa',
    name: 'Square, Indian e-visa (upload)',
    unit: 'px',
    width: 600,
    height: 600,
    maxKb: 1000,
    note: 'JPG of 10 KB to 1 MB, with equal width and height.',
  },
  {
    id: 'form-300',
    name: '300 × 300 pixels, online forms',
    unit: 'px',
    width: 300,
    height: 300,
    maxKb: 100,
    note: 'Common for job and admission forms. Check the size and KB limit that your form asks for.',
  },
  {
    id: 'stamp',
    name: '20 × 25 mm, stamp size',
    unit: 'mm',
    width: 20,
    height: 25,
    note: 'For ID cards and school forms.',
  },
];

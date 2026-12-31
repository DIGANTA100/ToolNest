/**
 * Advertising slots. Every slot is off, so no ad code or empty space is
 * added to the site. To use a slot, set `enabled` and point `src` at a page
 * that holds the ad code. The page is shown in a sandboxed frame so an ad
 * script cannot read the tool page around it.
 */
export interface AdSlotConfig {
  enabled: boolean;
  src: string;
  width: number;
  height: number;
}

export const adSlots = {
  'tool-below-workspace': { enabled: false, src: '', width: 300, height: 250 },
  'tool-between-sections': { enabled: false, src: '', width: 300, height: 250 },
} satisfies Record<string, AdSlotConfig>;

export type AdSlotId = keyof typeof adSlots;

/**
 * Photographs used in the app. Every one is licensed from Adobe Stock under
 * the Standard licence (owner's Adobe account, 21 Dec 2026) and listed in the
 * licensing register. Files: public/images/stock/<key>.webp (1600 px) and
 * <key>-800.webp. Resized and converted only.
 */
export const IMAGES = {
  "fruit-market": { stockId: "308965604", alt: "Bananas, oranges and apples piled on a market stall" },
  bananas: { stockId: "195684886", alt: "Bunches of ripe bananas" },
  "healthy-foods": { stockId: "162504223", alt: "Fish, vegetables, fruit, beans and grains laid out on a table" },
  "fruits-vegetables": { stockId: "314733938", alt: "A variety of fresh fruits and vegetables seen from above" },
  "scale-tape": { stockId: "292712198", alt: "A weighing scale with a measuring tape" },
  legumes: { stockId: "530678139", alt: "A wooden bowl of mixed beans and lentils" },
  maize: { stockId: "357022799", alt: "Hands holding a ripe maize cob" },
  "blood-tubes": { stockId: "280186170", alt: "Blood sample tubes in a laboratory rack" },
  breastfeeding: { stockId: "357297661", alt: "A mother breastfeeding her baby" },
} as const;

export type ImageKey = keyof typeof IMAGES;
export const imageSrc = (key: ImageKey, size: 800 | 1600 = 1600) =>
  `/images/stock/${key}${size === 800 ? "-800" : ""}.webp`;

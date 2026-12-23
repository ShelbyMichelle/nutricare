declare const __PREVIEW_ASSETS__: Record<string, string>;

/** Preview stand-in for @/lib/asset: files are embedded in the page. */
export const asset = (path: string): string => __PREVIEW_ASSETS__[path] ?? path;

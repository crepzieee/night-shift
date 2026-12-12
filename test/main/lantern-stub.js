// Build-time stand-in when src/lantern.js doesn't exist yet: no lantern panel, main hides the stairs route.
export const css = '';
export function createLanternPanel() { return null; }

/** AFD §7: WebGL2 is required; checked once at boot. */
export function hasWebGL2(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') != null;
  } catch {
    return false;
  }
}

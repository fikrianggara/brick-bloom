/** AFD §7: static page when WebGL2 is unavailable. */
export function WebGLFallback() {
  return (
    <main className="fallback">
      <h1>Browser ini belum mendukung WebGL2</h1>
      <p>
        Brick Bloom menampilkan bunga 3D dengan WebGL2. Fitur ini tidak tersedia atau dimatikan di browser
        atau perangkat ini.
      </p>
      <p>Silakan buka Brick Bloom di salah satu browser berikut (versi terbaru):</p>
      <ul>
        <li>Google Chrome / Microsoft Edge 90+</li>
        <li>Mozilla Firefox 90+</li>
        <li>Safari 15+ (macOS / iOS)</li>
      </ul>
      <p className="muted">Pastikan akselerasi perangkat keras (hardware acceleration) aktif.</p>
    </main>
  );
}

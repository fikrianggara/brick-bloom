import { useBloom } from '../state/store';

export function ExplodeSlider() {
  const explode = useBloom((s) => s.explode);
  const setExplode = useBloom((s) => s.setExplode);
  return (
    <label className="explode">
      <span>Explode</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={explode}
        aria-label="Explode"
        onChange={(e) => setExplode(Number(e.currentTarget.value))}
      />
    </label>
  );
}

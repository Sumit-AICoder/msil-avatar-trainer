export default function ProgressBar({ value, max }) {
  const pct = Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100));
  return (
    <div className="progress">
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

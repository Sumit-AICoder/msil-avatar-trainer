export default function SlidePane({ slide, sectionIndex, totalSections }) {
  if (!slide) return null;
  return (
    <div className="card slide-pane">
      <div className="muted small">
        Section {sectionIndex + 1} of {totalSections}
      </div>
      <h2>{slide.title}</h2>
      {slide.image && (
        <img
          src={slide.image}
          alt=""
          style={{ width: '100%', borderRadius: 8, margin: '8px 0' }}
        />
      )}
      {slide.bullets && (
        <ul>
          {slide.bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

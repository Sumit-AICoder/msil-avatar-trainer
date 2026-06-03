// Renders the caption with the currently-spoken word highlighted, using the
// charIndex from the SpeechSynthesis boundary event. Falls back to a static
// caption when no word event has fired yet (e.g. first 200ms of an utterance).

export default function KaraokeCaption({ caption, currentWord, speaking }) {
  if (!caption) return null;

  // If we have a chunk + charIndex, split the chunk into [before|current|after]
  if (currentWord && currentWord.chunk) {
    const { chunk, charIndex, word } = currentWord;
    const before = chunk.slice(0, charIndex);
    const after = chunk.slice(charIndex + (word?.length || 0));
    return (
      <div className="avatar-caption">
        {speaking && <span style={{ opacity: 0.7, marginRight: 6 }}>●</span>}
        <span className="cap-dim">{before}</span>
        <span className="cap-current">{word}</span>
        <span className="cap-dim">{after}</span>
      </div>
    );
  }

  return (
    <div className="avatar-caption">
      {speaking && <span style={{ opacity: 0.7, marginRight: 6 }}>●</span>}
      {caption}
    </div>
  );
}

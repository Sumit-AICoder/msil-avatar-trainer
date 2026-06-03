import { useState } from 'react';

export default function QuestionModal({ checkpoint, onAnswer }) {
  const [picked, setPicked] = useState(null);
  if (!checkpoint) return null;
  const isMcq = checkpoint.type === 'mcq';

  function submit(idx) {
    if (picked != null) return;
    setPicked(idx);
    const correct = isMcq ? idx === checkpoint.answer : true;
    setTimeout(() => onAnswer({ picked: idx, correct }), 700);
  }

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="muted small">
          {isMcq ? 'Comprehension check' : 'Attentiveness check'}
        </div>
        <h3>{checkpoint.q}</h3>
        <div className="options">
          {isMcq
            ? checkpoint.options.map((opt, i) => {
                let cls = 'option';
                if (picked != null) {
                  if (i === checkpoint.answer) cls += ' correct';
                  else if (i === picked) cls += ' wrong';
                }
                return (
                  <button key={i} className={cls} onClick={() => submit(i)}>
                    {String.fromCharCode(65 + i)}. {opt}
                  </button>
                );
              })
            : (
              <>
                <button className="option" onClick={() => submit(1)}>Yes, I'm here</button>
                <button className="option" onClick={() => submit(0)}>No, pause</button>
              </>
            )}
        </div>
      </div>
    </div>
  );
}

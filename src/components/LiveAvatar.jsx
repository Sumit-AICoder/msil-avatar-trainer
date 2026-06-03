import { motion, AnimatePresence } from 'framer-motion';

export default function LiveAvatar({ speaking }) {
  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #1a2a3a 0%, #0e1822 100%)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Background glow */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at 50% 30%, rgba(80,120,180,0.15) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      {/* Speaking pulse ring — behind the photo circle */}
      <AnimatePresence>
        {speaking && (
          <motion.div
            key="pulse-ring"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: [0.8, 0.2, 0.8], scale: [1, 1.08, 1] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              position: 'absolute',
              width: 308,
              height: 308,
              borderRadius: '50%',
              border: '3px solid rgba(80,160,255,0.85)',
              boxShadow: '0 0 20px 4px rgba(80,160,255,0.4)',
              pointerEvents: 'none',
            }}
          />
        )}
      </AnimatePresence>

      {/* Photo circle */}
      <div style={{
        width: 290,
        height: 290,
        borderRadius: '50%',
        overflow: 'hidden',
        flexShrink: 0,
        border: speaking
          ? '3px solid rgba(80,160,255,0.9)'
          : '3px solid rgba(255,255,255,0.15)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.55)',
        transition: 'border-color 0.4s ease',
        position: 'relative',
        zIndex: 1,
      }}>
        <img
          src="/avatars/teacher-photo.jpg"
          alt="AI Instructor"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center top',
            display: 'block',
          }}
        />
      </div>

      {/* Speaking label with bouncing dots */}
      <AnimatePresence>
        {speaking && (
          <motion.div
            key="speaking-label"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.3 }}
            style={{
              position: 'absolute',
              bottom: 28,
              background: 'rgba(10,25,60,0.75)',
              border: '1px solid rgba(80,160,255,0.45)',
              borderRadius: 20,
              padding: '5px 16px',
              fontSize: 12,
              color: 'rgba(180,210,255,0.95)',
              letterSpacing: '0.06em',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              zIndex: 2,
            }}
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.18 }}
                style={{
                  display: 'inline-block',
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  background: 'rgba(100,180,255,0.9)',
                }}
              />
            ))}
            Speaking
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

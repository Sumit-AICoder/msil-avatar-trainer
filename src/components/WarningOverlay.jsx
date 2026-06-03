import { AnimatePresence, motion } from 'framer-motion';

const LABELS = {
  LOOK_AWAY: 'Please look at the screen',
  NO_FACE: 'We can\'t see your face — stay in front of the camera',
  MULTI_FACE: 'Only one person should be in front of the camera',
  TAB_SWITCH: 'Stay on this tab during training',
  MOBILE_PHONE: 'Mobile phone detected — keep phones away during training',
  MOBILE_DEVICE: 'Mobile device detected — use a desktop or laptop for training',
};

export default function WarningOverlay({ warning }) {
  return (
    <AnimatePresence>
      {warning && (
        <motion.div
          className="warning-toast"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
        >
          {LABELS[warning.type] || warning.type}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

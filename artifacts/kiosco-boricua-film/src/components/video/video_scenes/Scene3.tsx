import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const EASE = [0.22, 1, 0.36, 1] as const;
const TARGETS = ['10', '15', '25', '35', '50'];

export function Scene3() {
  const [stage, setStage] = useState(-1);
  const [looping, setLooping] = useState(false);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 620, callback: () => setStage(0) },
    { time: 1110, callback: () => setStage(1) },
    { time: 1600, callback: () => setStage(2) },
    { time: 2090, callback: () => setStage(3) },
    { time: 2580, callback: () => setStage(4) },
    { time: 3500, callback: () => setLooping(true) },
    { time: 4740, callback: () => setHandoff(true) },
  ]);

  return (
    <motion.section
      className="film-scene scene-grain"
      initial={{ backgroundColor: '#fff0c9' }}
      animate={{ backgroundColor: '#fff0c9' }}
      exit={{ scale: 1.04, opacity: 0, clipPath: 'circle(115% at 70% 50%)' }}
      transition={{ duration: 0.46, ease: EASE }}
      style={{ color: '#143d5b' }}
    >
      <motion.div
        initial={{ x: '-7%', opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
        style={{ position: 'absolute', left: '7%', top: '15%', width: '38%' }}
      >
        <div className="film-eyebrow" style={{ color: '#e45d42', marginBottom: '1.4vmin' }}>PLAY KEEPS OPENING UP</div>
        <div className="film-display" style={{ fontSize: '7.6vmin', lineHeight: 0.98, maxWidth: '7ch' }}>
          5 STAGES<br />EVERY LEVEL
        </div>
        <div className="paper-rule" style={{ width: '17vmin', margin: '2.4vmin 0 1.7vmin' }} />
        <div className="film-copy" style={{ fontSize: '2.4vmin', letterSpacing: '.03em', color: '#695740' }}>
          ORDERS PER STAGE
        </div>
        <motion.div
          key={stage}
          initial={{ scale: 0.75, y: 12, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: stage >= 0 ? 1 : 0.3 }}
          transition={{ type: 'spring', stiffness: 270, damping: 19 }}
          className="film-display stage-number"
          style={{ fontSize: '19vmin', lineHeight: 0.93, color: '#ef6846', marginTop: '.6vmin' }}
        >
          {stage >= 0 ? TARGETS[stage] : '—'}
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ scale: 0.72, rotate: -23, opacity: 0 }}
        animate={{ scale: handoff ? 1.18 : 1, rotate: handoff ? 4 : 0, opacity: 1, x: handoff ? '2%' : 0 }}
        transition={{ duration: 0.72, delay: 0.16, ease: EASE }}
        style={{ position: 'absolute', left: '61%', top: '50%', width: '49vmin', height: '49vmin', transform: 'translate(-50%,-50%)' }}
      >
        <svg viewBox="0 0 300 300" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
          <circle cx="150" cy="150" r="113" fill="#f8df9e" stroke="#e8c86b" strokeWidth="2" />
          <motion.circle
            cx="150" cy="150" r="126" fill="none" stroke="#155e92" strokeWidth="3"
            strokeDasharray="4 8" initial={{ pathLength: 0, rotate: -90 }} animate={{ pathLength: 1, rotate: 270 }}
            transition={{ duration: 2.6, delay: 0.4, ease: EASE }}
            style={{ transformOrigin: '150px 150px' }}
          />
          <circle cx="150" cy="150" r="82" fill="#fff6df" stroke="#f06c48" strokeWidth="3" />
          {[0, 1, 2, 3, 4].map((index) => {
            const angle = -90 + index * 72;
            const rad = (angle * Math.PI) / 180;
            const cx = 150 + 127 * Math.cos(rad);
            const cy = 150 + 127 * Math.sin(rad);
            return (
              <g key={index}>
                <motion.circle
                  cx={cx} cy={cy} r="11"
                  fill={stage >= index ? '#ef6846' : '#f3cf61'}
                  stroke="#fff4d2" strokeWidth="4"
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: stage >= index ? 1.18 : 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 16, delay: 0.36 + index * 0.2 }}
                  style={{ transformOrigin: `${cx}px ${cy}px` }}
                />
                <motion.text
                  x={cx} y={cy - 21} textAnchor="middle"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: stage >= index ? 1 : 0.62, y: 0 }}
                  transition={{ duration: 0.28, delay: 0.48 + index * 0.2 }}
                  fill="#174264" fontFamily="'Lilita One', sans-serif" fontSize="20"
                >
                  {TARGETS[index]}
                </motion.text>
              </g>
            );
          })}
          <motion.text
            x="150" y="161" textAnchor="middle"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.58 }}
            fill="#ef6846" fontFamily="'Lilita One', sans-serif" fontSize="80"
          >
            5
          </motion.text>
          <text x="150" y="185" textAnchor="middle" fill="#685640" fontFamily="'DM Sans', sans-serif" fontWeight="800" fontSize="13" letterSpacing="2">STAGES</text>
        </svg>
        <motion.div
          initial={{ scale: 0, rotate: -25, opacity: 0 }}
          animate={{ scale: looping ? 1 : 0, rotate: looping ? 0 : -25, opacity: looping ? 1 : 0 }}
          transition={{ duration: 0.45, ease: EASE }}
          className="film-display"
          style={{
            position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)',
            color: '#ef6846', fontSize: '15vmin', lineHeight: 0.7, textShadow: '0 .5vmin 0 #fff1c9',
          }}
        >
          ∞
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ x: 20, opacity: 0 }}
        animate={{ x: looping ? 0 : 18, opacity: looping ? 1 : 0 }}
        transition={{ duration: 0.45, delay: looping ? 0.15 : 0 }}
        style={{ position: 'absolute', right: '7%', bottom: '12%', textAlign: 'right', color: '#155e92' }}
      >
        <div className="film-eyebrow">THEN IT STARTS AGAIN</div>
        <div className="film-display" style={{ fontSize: '5vmin', lineHeight: 0.92, marginTop: '.5vmin' }}>UNLIMITED<br />LEVELS</div>
      </motion.div>

      <motion.div
        initial={{ scale: 0.7, opacity: 0, rotate: -12 }}
        animate={{ scale: 1, opacity: 1, rotate: -5 }}
        transition={{ type: 'spring', stiffness: 270, damping: 17, delay: 4.85 }}
        style={{ position: 'absolute', left: '65%', top: '9%', color: '#e66646', fontSize: '3.4vmin' }}
      >
        <span style={{ display: 'block', border: '.42vmin solid currentColor', borderRadius: '50%', padding: '1vmin 2.1vmin', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap' }}>NO LAST PAGE</span>
      </motion.div>
    </motion.section>
  );
}

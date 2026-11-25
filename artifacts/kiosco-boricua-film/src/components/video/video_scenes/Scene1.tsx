import { motion } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1] as const;
const splash = `${import.meta.env.BASE_URL}images/soul-food-home.png`;

export function Scene1() {
  return (
    <motion.section
      className="film-scene scene-grain"
      initial={{ scale: 1.025, opacity: 0.94 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 1.08, opacity: 0, clipPath: 'circle(130% at 50% 52%)' }}
      transition={{ duration: 0.56, ease: EASE }}
      style={{ background: '#1387cc' }}
    >
      <motion.img
        src={splash}
        alt=""
        draggable={false}
        initial={{ scale: 1.01, x: 0 }}
        animate={{ scale: 1.03, x: 0 }}
        transition={{ duration: 5.3, ease: 'linear' }}
        style={{ position: 'absolute', inset: '-2%', width: '104%', height: '104%', objectFit: 'cover' }}
      />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(8,53,87,.36), transparent 65%), linear-gradient(0deg, rgba(8,42,62,.2), transparent 40%)' }} />

      <motion.div
        initial={{ scale: 1, rotate: 0, opacity: 1 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ duration: 0.01, delay: 0.08 }}
        style={{
          position: 'absolute', left: '5.2%', top: '8%', width: '17vmin', height: '17vmin',
          border: '.65vmin solid #ffd64e', borderRadius: '50%',
          boxShadow: 'inset 0 0 0 1.2vmin rgba(255,246,212,.18), 0 .8vmin 0 rgba(14,52,75,.28)',
        }}
      >
        <motion.span
          initial={{ scale: 1, opacity: 1 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.01, delay: 0.33 }}
          style={{ position: 'absolute', inset: '19%', borderRadius: '50%', background: '#f36a43', border: '.55vmin solid #fff1c9' }}
        />
      </motion.div>

      <div style={{ position: 'absolute', left: '6%', top: '42%', width: '40%', color: '#fff5d9' }}>
        <motion.div
          className="film-eyebrow"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.23, ease: EASE }}
          style={{ marginBottom: '1.3vmin', color: '#ffe171' }}
        >
          A KITCHEN FULL OF
        </motion.div>
        <motion.h1
          className="film-display safe-shadow"
          initial={{ opacity: 0, y: 28, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 275, damping: 18, delay: 0.56 }}
          style={{ margin: 0, fontSize: '12.3vmin', lineHeight: 0.86, letterSpacing: '-.025em', color: '#fff3d2', maxWidth: '7ch' }}
        >
          PLAY.
        </motion.h1>
        <motion.div className="paper-rule" initial={{ width: 0 }} animate={{ width: '18vmin' }} transition={{ delay: 1.05, duration: 0.45, ease: EASE }} style={{ marginTop: '2.8vmin' }} />
      </div>

      <motion.div
        className="film-copy"
        initial={{ opacity: 0, x: 28 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.48, delay: 2.7, ease: EASE }}
        style={{
          position: 'absolute', right: '6.5%', bottom: '8%', color: '#fff7dd',
          fontSize: '2.7vmin', textAlign: 'right', textShadow: '0 .3vmin .8vmin rgba(0,30,52,.55)',
        }}
      >
        YOUR NEXT ORDER<br />STARTS HERE
      </motion.div>

      <motion.div
        initial={{ scale: 0.55, opacity: 0 }}
        animate={{ scale: [0.55, 1.08, 1], opacity: [0, 1, 1] }}
        transition={{ duration: 0.62, delay: 1.55, times: [0, 0.65, 1], ease: EASE }}
        style={{ position: 'absolute', right: '9%', top: '15%', width: '5vmin', height: '5vmin', transform: 'rotate(8deg)' }}
      >
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <path d="M50 4 60 37 91 20 73 49 100 61 67 65 77 98 52 73 30 100 37 66 4 74 29 51 3 31 37 38Z" fill="#ffe17a" stroke="#fff4d4" strokeWidth="5" strokeLinejoin="round" />
        </svg>
      </motion.div>
    </motion.section>
  );
}

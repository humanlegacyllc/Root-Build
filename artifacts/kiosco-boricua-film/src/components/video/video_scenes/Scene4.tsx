import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const EASE = [0.22, 1, 0.36, 1] as const;
const STOCK = [
  { label: 'RICE', used: 42, full: 88, color: '#f2bf3d' },
  { label: 'PLANTAINS', used: 24, full: 76, color: '#77a64c' },
  { label: 'FRESH FRUIT', used: 56, full: 93, color: '#ee7047' },
];

export function Scene4() {
  const [consumed, setConsumed] = useState(false);
  const [refilled, setRefilled] = useState(false);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 1060, callback: () => setConsumed(true) },
    { time: 2520, callback: () => setRefilled(true) },
    { time: 4680, callback: () => setHandoff(true) },
  ]);

  return (
    <motion.section
      className="film-scene"
      initial={{ scale: 1.04, opacity: 0.9 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 1.06, opacity: 0, clipPath: 'inset(0 0 0 0 round 0)' }}
      transition={{ duration: 0.45, ease: EASE }}
    >
      <motion.img
        src={`${import.meta.env.BASE_URL}images/soul-food-supply-room.png`}
        alt=""
        draggable={false}
        initial={{ scale: 1.08, x: '-1%' }}
        animate={{ scale: 1.01, x: 0 }}
        transition={{ duration: 5.4, ease: 'linear' }}
        style={{ position: 'absolute', inset: '-2%', width: '104%', height: '104%', objectFit: 'cover' }}
      />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg,rgba(8,37,50,.04) 34%,rgba(8,34,51,.34) 58%,rgba(8,34,51,.66))' }} />

      <motion.div
        initial={{ x: 35, opacity: 0 }}
        animate={{ x: handoff ? 30 : 0, scale: handoff ? 0.88 : 1, opacity: handoff ? 0 : 1, rotate: handoff ? 2 : 0 }}
        transition={{ duration: 0.46, delay: 0.17, ease: EASE }}
        style={{
          position: 'absolute', right: '6.5%', top: '10%', width: '39%', height: '78%',
          padding: '3.2vmin 3.4vmin 2.7vmin', borderRadius: '2.1vmin',
          background: 'rgba(15,55,79,.91)', border: '.45vmin solid rgba(255,226,155,.72)',
          boxShadow: '0 1.1vmin 0 rgba(7,30,44,.28), 0 2vmin 4vmin rgba(5,28,42,.27)',
          color: '#fff2d1',
        }}
      >
        <div className="film-eyebrow" style={{ color: '#ffd34a', marginBottom: '.8vmin' }}>KEEP THE KITCHEN READY</div>
        <div className="film-display" style={{ fontSize: '7.8vmin', lineHeight: 0.9 }}>THE BACK<br />END.</div>
        <motion.div initial={{ width: 0 }} animate={{ width: '12vmin' }} transition={{ delay: 0.72, duration: 0.4, ease: EASE }} className="paper-rule" style={{ margin: '1.8vmin 0 1.8vmin' }} />

        <div style={{ display: 'grid', gap: '1.25vmin' }}>
          {STOCK.map((item, index) => (
            <motion.div
              key={item.label}
              initial={{ x: 25, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.82 + index * 0.23, ease: EASE }}
              style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: '.6vmin 1.5vmin' }}
            >
              <span className="film-copy" style={{ fontSize: '1.8vmin', letterSpacing: '.14em' }}>{item.label}</span>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.9vmin', color: '#f6d47c' }}>
                {refilled ? 'RESTOCKED' : consumed ? 'RUNNING LOW' : 'IN STOCK'}
              </span>
              <div className="inventory-track" style={{ gridColumn: '1 / -1', height: '1.3vmin' }}>
                <motion.div
                  className="inventory-fill"
                  initial={{ width: '68%' }}
                  animate={{ width: refilled ? `${item.full}%` : consumed ? `${item.used}%` : '68%' }}
                  transition={{ duration: refilled ? 0.58 : 0.45, delay: refilled ? index * 0.16 : consumed ? index * 0.12 : 0, ease: EASE }}
                  style={{ background: item.color, boxShadow: 'inset 0 0 0 .2vmin rgba(255,255,255,.2)' }}
                />
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: consumed ? 1 : 0, y: consumed ? 0 : 10 }}
          transition={{ duration: 0.3 }}
          className="film-copy"
          style={{ marginTop: '1.4vmin', fontSize: '1.75vmin', color: '#f7d778', letterSpacing: '.07em' }}
        >
          SERVE DISHES <span style={{ color: '#f07a52' }}>→</span> USE STOCK
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: refilled ? 1 : 0, y: refilled ? 0 : 10 }}
          transition={{ duration: 0.3, delay: 0.08 }}
          className="film-copy"
          style={{ marginTop: '.7vmin', fontSize: '1.75vmin', color: '#fff1cf', letterSpacing: '.04em' }}
        >
          BUY SUPPLIES <span style={{ color: '#f07a52' }}>→</span> KEEP PLAYING
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ x: -40, y: 25, rotate: -8, opacity: 0 }}
        animate={{ x: 0, y: 0, rotate: -3, opacity: 1 }}
        transition={{ duration: 0.52, delay: 0.72, ease: EASE }}
        style={{ position: 'absolute', left: '39%', bottom: '9%', width: '15%', height: '18%', display: 'flex', alignItems: 'end', gap: '.8vmin' }}
      >
        {['#d7ae68', '#e0bc75', '#88a94f'].map((color, index) => (
          <motion.div
            key={color}
            initial={{ y: 24, scaleY: 0.5, opacity: 0 }}
            animate={{ y: handoff ? -18 : 0, scale: handoff ? 0.35 : 1, scaleY: handoff ? 0.3 : 1, opacity: handoff ? 0 : 1, rotate: handoff ? (index - 1) * 16 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 1.5 + index * 0.18 }}
            style={{ width: '31%', height: `${76 + index * 7}%`, background: color, border: '.35vmin solid #f4d899', transformOrigin: 'bottom', boxShadow: '0 .7vmin 0 rgba(56,37,21,.28)' }}
          >
            <span style={{ display: 'block', width: '55%', height: '.7vmin', margin: '1.1vmin auto', background: 'rgba(72,48,27,.5)' }} />
          </motion.div>
        ))}
      </motion.div>

      <motion.div
        initial={{ scale: 0.42, opacity: 0 }}
        animate={{ scale: handoff ? 1 : 0.42, opacity: handoff ? 1 : 0 }}
        transition={{ duration: 0.52, ease: EASE }}
        style={{
          position: 'absolute', left: '50%', top: '50%', width: '31vmin', height: '31vmin',
          transform: 'translate(-50%,-50%)', borderRadius: '50%', background: '#ffd24d',
          border: '1.1vmin solid #fff4d5', boxShadow: '0 1vmin 0 rgba(104,74,33,.18)',
        }}
      />

      <motion.div
        initial={{ scale: 0.78, opacity: 0, y: 10 }}
        animate={{ scale: refilled ? 1 : 0.78, opacity: refilled ? 1 : 0, y: refilled ? 0 : 10 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        style={{ position: 'absolute', left: '38.5%', top: '61%', color: '#fff2d5', background: '#ef6946', border: '.4vmin solid #fff1ce', padding: '1vmin 1.6vmin', fontFamily: 'var(--font-display)', fontSize: '2.35vmin', boxShadow: '0 .5vmin 0 rgba(58,37,24,.28)' }}
      >
        SHOPPING • TIMER PAUSED
      </motion.div>
    </motion.section>
  );
}

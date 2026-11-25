import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const EASE = [0.22, 1, 0.36, 1] as const;
const base = `${import.meta.env.BASE_URL}images/`;
const dishes = [
  { name: 'ARROZ', src: `${base}arroz-con-gandules.png`, color: '#e8b438' },
  { name: 'POLLO', src: `${base}pollo-frito.png`, color: '#ef6946' },
  { name: 'PIÑA', src: `${base}pina-colada.png`, color: '#1686bc' },
  { name: 'FLAN', src: `${base}flan-de-leche.png`, color: '#d84c90' },
];

export function Scene2() {
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([{ time: 5050, callback: () => setHandoff(true) }]);

  return (
    <motion.section
      className="film-scene"
      initial={{ scale: 1.06, opacity: 0.92 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 1.055, opacity: 0, clipPath: 'inset(0 0 0 0 round 0)' }}
      transition={{ duration: 0.48, ease: EASE }}
    >
      <motion.img
        src={`${base}soul-food-welcome-counter.png`}
        alt=""
        draggable={false}
        initial={{ scale: 1.08 }}
        animate={{ scale: 1.015 }}
        transition={{ duration: 6.1, ease: 'linear' }}
        style={{ position: 'absolute', inset: '-2%', width: '104%', height: '104%', objectFit: 'cover' }}
      />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg,rgba(10,42,57,.62),rgba(10,42,57,.12) 74%),rgba(17,51,67,.15)' }} />

      <motion.div
        initial={{ x: -40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.12, ease: EASE }}
        style={{ position: 'absolute', left: '7%', top: '8%', color: '#fff0c9' }}
      >
        <div className="film-eyebrow" style={{ color: '#ffd451', marginBottom: '.9vmin' }}>THE COUNTER IS OPEN</div>
        <div className="film-display" style={{ fontSize: '7.5vmin', lineHeight: 0.94 }}>MATCH THE<br />ORDER.</div>
      </motion.div>

      <motion.div
        className="ticket-shadow"
        initial={{ x: -90, rotate: -3, opacity: 0 }}
        animate={{ x: handoff ? -34 : 0, rotate: handoff ? -8 : -1.6, opacity: handoff ? 0 : 1, scale: handoff ? 0.92 : 1 }}
        transition={{ duration: 0.6, delay: 0.38, ease: EASE }}
        style={{
          position: 'absolute', left: '7%', bottom: '8%', width: '43%', height: '44%',
          background: '#fff1ca', borderRadius: '1.2vmin', padding: '2.6vmin 2.8vmin',
          border: '.42vmin solid #f3d990', transformOrigin: 'left center',
        }}
      >
        <div className="film-copy" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '1.85vmin', color: '#6a5540', borderBottom: '.25vmin dashed #d5b66c', paddingBottom: '1.25vmin' }}>
          <span>ORDEN DE LA CASA</span><span style={{ color: '#ef6847' }}>#004</span>
        </div>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.72, duration: 0.35 }}
          className="film-copy"
          style={{ margin: '1.4vmin 0 1.6vmin', fontSize: '2.5vmin', color: '#193f5b', letterSpacing: '.01em' }}
        >
          Tap each dish. Fill each spot.
        </motion.p>
        <div style={{ display: 'flex', gap: '1.4vmin' }}>
          {dishes.map((dish, index) => (
            <motion.div
              key={dish.name}
              initial={{ y: 34, scale: 0.72, opacity: 0, rotate: index % 2 ? 8 : -8 }}
              animate={{ y: 0, scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 1.08 + index * 0.2 }}
              style={{ position: 'relative', width: '20.5%', height: '15vmin', flex: '1 1 0' }}
            >
              <div className="dish-card" style={{ width: '100%', height: '100%', borderColor: dish.color }}>
                <img src={dish.src} alt="" draggable={false} />
              </div>
              <span style={{ position: 'absolute', top: '-.7vmin', right: '-.45vmin', width: '2.6vmin', height: '2.6vmin', borderRadius: '50%', background: dish.color, border: '.35vmin solid #fff4d5' }} />
            </motion.div>
          ))}
        </div>
        <motion.div
          initial={{ scale: 0.78, opacity: 0, rotate: -5 }}
          animate={{ scale: 1, opacity: 1, rotate: -2 }}
          transition={{ type: 'spring', stiffness: 255, damping: 16, delay: 3.72 }}
          className="film-display"
          style={{ position: 'absolute', right: '-4%', bottom: '-11%', background: '#ef6946', color: '#fff4d8', padding: '1.1vmin 2vmin', fontSize: '3.2vmin', border: '.45vmin solid #fff2cf', boxShadow: '0 .65vmin 0 #9e4433' }}
        >
          READY TO SERVE
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ scale: 0.82, rotate: 24, opacity: 0 }}
        animate={{ scale: handoff ? 1.18 : 1, rotate: handoff ? 0 : -5, opacity: 1, x: handoff ? '-33%' : 0 }}
        transition={{ duration: 0.68, delay: 0.32, ease: EASE }}
        style={{
          position: 'absolute', left: '63%', top: '50%', width: '35vmin', height: '35vmin',
          transform: 'translate(-50%,-50%)',
          borderRadius: '50%', background: '#fff7e5', border: '1.1vmin solid #e9dbc0',
          boxShadow: '0 1.2vmin 0 rgba(67,46,31,.28), 0 2.7vmin 4vmin rgba(16,36,42,.36)',
        }}
      >
        <div style={{ position: 'absolute', inset: '8%', border: '.35vmin solid #e4d6bd', borderRadius: '50%' }} />
        {dishes.map((dish, index) => {
          const positions = [
            { left: '20%', top: '21%' }, { right: '17%', top: '23%' },
            { left: '23%', bottom: '17%' }, { right: '19%', bottom: '17%' },
          ];
          return (
            <motion.div
              key={dish.name}
              initial={{ scale: 0.25, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 290, damping: 18, delay: 3.0 + index * 0.19 }}
              style={{ ...positions[index], position: 'absolute', width: '31%', height: '31%', borderRadius: '50%', border: '.48vmin solid #fff', overflow: 'hidden', boxShadow: '0 .4vmin .8vmin rgba(67,48,28,.22)' }}
            >
              <img src={dish.src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </motion.div>
          );
        })}
        <motion.svg viewBox="0 0 100 100" style={{ position: 'absolute', inset: '-12%', width: '124%', height: '124%', overflow: 'visible', pointerEvents: 'none' }}>
          <motion.circle cx="50" cy="50" r="49" fill="none" stroke="#ffd347" strokeWidth="2.4" strokeDasharray="12 10" initial={{ pathLength: 0, rotate: -90 }} animate={{ pathLength: 1, rotate: 0 }} transition={{ duration: 1.25, delay: 1.75, ease: EASE }} />
        </motion.svg>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 1.48, duration: 0.4, ease: EASE }}
        className="film-eyebrow"
        style={{ position: 'absolute', right: '11%', bottom: '15%', color: '#fff0c9', textShadow: '0 .3vmin .7vmin rgba(8,35,51,.7)' }}
      >
        FOUR DISHES • ONE ORDER
      </motion.div>
    </motion.section>
  );
}

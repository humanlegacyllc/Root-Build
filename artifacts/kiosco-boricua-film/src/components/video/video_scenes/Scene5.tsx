import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const EASE = [0.22, 1, 0.36, 1] as const;
const base = `${import.meta.env.BASE_URL}images/`;
const cards = [
  { src: `${base}arroz-con-gandules.png`, left: '8%', top: '18%', rotate: -8 },
  { src: `${base}pollo-frito.png`, right: '9%', top: '17%', rotate: 7 },
  { src: `${base}pina-colada.png`, left: '12%', bottom: '13%', rotate: 8 },
  { src: `${base}flan-de-leche.png`, right: '12%', bottom: '12%', rotate: -7 },
];

export function Scene5() {
  const [cardBeat, setCardBeat] = useState(-1);
  const [handoffPrep, setHandoffPrep] = useState(false);
  const [loopReady, setLoopReady] = useState(false);
  useSceneTimer([
    { time: 3200, callback: () => setCardBeat(0) },
    { time: 3650, callback: () => setCardBeat(1) },
    { time: 4100, callback: () => setCardBeat(2) },
    { time: 4550, callback: () => setCardBeat(3) },
    { time: 5100, callback: () => setHandoffPrep(true) },
    { time: 6320, callback: () => setLoopReady(true) },
  ]);

  return (
    <motion.section
      className="film-scene scene-grain"
      initial={{ backgroundColor: '#fff0c9', opacity: 0.94 }}
      animate={{ backgroundColor: '#fff0c9', opacity: 1 }}
      exit={{ scale: 1.045, opacity: 0, clipPath: 'circle(125% at 50% 50%)' }}
      transition={{ duration: 0.42, ease: EASE }}
      style={{ color: '#173d59' }}
    >
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 49%, #fff9e6 0, #fff0c9 62%, #f5dda6 100%)' }} />
      <motion.img
        src={`${base}kiosco-splash.webp`}
        alt=""
        draggable={false}
        initial={{ opacity: 0, scale: 1.08 }}
        animate={{ opacity: loopReady ? 1 : 0, scale: loopReady ? 1.01 : 1.08 }}
        transition={{ duration: 0.52, ease: EASE }}
        style={{ position: 'absolute', inset: '-2%', width: '104%', height: '104%', objectFit: 'cover' }}
      />
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: loopReady ? 0 : 1 }}
        transition={{ duration: 0.4 }}
        style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 50%, transparent 26%, rgba(237,200,121,.18) 100%)' }}
      />

      <motion.div
        initial={{ scale: 0.78, opacity: 0, rotate: -6 }}
        animate={{ scale: loopReady ? 1.65 : handoffPrep ? 1.3 : 1, opacity: loopReady ? 0 : 1, rotate: handoffPrep ? 8 : 0 }}
        transition={{ duration: loopReady ? 0.5 : 0.55, delay: loopReady ? 0 : 0.12, ease: EASE }}
        style={{
          position: 'absolute', left: '50%', top: '50%', width: '31vmin', height: '31vmin',
          borderRadius: '50%', background: '#ffd24d', border: '1.1vmin solid #fff4d5',
          boxShadow: '0 1vmin 0 rgba(104,74,33,.18)', transform: 'translate(-50%,-50%)',
        }}
      />

      {cards.map((card, index) => (
        <motion.div
          key={card.src}
          className="dish-card"
          initial={{ scale: 0.5, opacity: 0, rotate: card.rotate * 2 }}
          animate={{
            scale: loopReady ? 1.6 : handoffPrep ? 0.88 : cardBeat === index ? 1.07 : 1,
            opacity: loopReady ? 0 : 1,
            rotate: loopReady ? 0 : card.rotate + (cardBeat === index ? 4 : 0),
            x: handoffPrep ? (index % 2 === 0 ? 7 : -7) : 0,
            y: handoffPrep ? (index < 2 ? 6 : -6) : 0,
          }}
          transition={{ type: 'spring', stiffness: 250, damping: 19, delay: loopReady ? 0 : 0.18 + index * 0.16 }}
          style={{
            position: 'absolute', left: card.left, right: card.right, top: card.top, bottom: card.bottom,
            width: '21vmin', height: '21vmin',
            borderWidth: '.55vmin', boxShadow: '0 .75vmin 0 rgba(58,41,24,.18)',
          }}
        >
          <img src={card.src} alt="" draggable={false} />
        </motion.div>
      ))}

      <div style={{ position: 'absolute', left: '50%', top: '50%', width: '59%', transform: 'translate(-50%,-50%)', textAlign: 'center' }}>
        <div
          className="film-eyebrow"
          style={{ display: 'flex', justifyContent: 'center', gap: '1.05vmin', color: '#e36243', marginBottom: '1.1vmin' }}
        >
          {['SERVE.', 'RESTOCK.', 'REPEAT.'].map((word, index) => (
            <motion.span
              key={word}
              initial={{ opacity: 0, y: 18, scale: 0.82 }}
              animate={{ opacity: loopReady ? 0 : 1, y: loopReady ? -24 : 0, scale: handoffPrep ? 0.95 : 1 }}
              transition={{ type: 'spring', stiffness: 275, damping: 18, delay: loopReady ? 0 : 0.16 + index * 0.22 }}
            >
              {word}
            </motion.span>
          ))}
        </div>
        <motion.h1
          initial={{ scale: 0.84, opacity: 0, y: 16 }}
          animate={{ scale: loopReady ? 0.85 : handoffPrep ? 0.96 : 1, opacity: loopReady ? 0 : 1, y: loopReady ? -20 : 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 19, delay: 0.42 }}
          className="film-display"
          style={{ margin: 0, fontSize: '10.6vmin', lineHeight: 0.84, letterSpacing: '-.035em', color: '#174264', textShadow: '0 .55vmin 0 #f3cf63' }}
        >
          KIOSCO<br /><span style={{ color: '#ed6545' }}>BORICUA</span>
        </motion.h1>
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 16 }}
          animate={{ opacity: loopReady ? 0 : 1, scale: handoffPrep ? 0.96 : 1, y: loopReady ? -18 : 0 }}
          transition={{ duration: 0.4, delay: 1.23, ease: EASE }}
          className="film-copy"
          style={{ display: 'inline-block', marginTop: '2.2vmin', padding: '1.2vmin 3.5vmin', borderRadius: '999px', background: '#12669a', color: '#fff3d2', fontSize: '2.3vmin', letterSpacing: '.12em', boxShadow: '0 .65vmin 0 #0b456a' }}
        >
          ONE MORE ORDER.
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: loopReady ? 1 : 0, scale: loopReady ? 1 : 0.6 }}
        transition={{ duration: 0.52, delay: loopReady ? 0.12 : 0, ease: EASE }}
        style={{
          position: 'absolute', left: '5.2%', top: '8%', width: '17vmin', height: '17vmin',
          border: '.65vmin solid #ffd64e', borderRadius: '50%',
          boxShadow: 'inset 0 0 0 1.2vmin rgba(255,246,212,.18), 0 .8vmin 0 rgba(14,52,75,.28)',
        }}
      >
        <span style={{ position: 'absolute', inset: '19%', borderRadius: '50%', background: '#f36a43', border: '.55vmin solid #fff1c9' }} />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, scale: 0.55 }}
        animate={{ opacity: loopReady ? 1 : 0, scale: loopReady ? 1 : 0.55 }}
        transition={{ duration: 0.35, delay: loopReady ? 0.2 : 0 }}
        style={{ position: 'absolute', right: '9%', top: '15%', width: '5vmin', height: '5vmin', transform: 'rotate(8deg)' }}
      >
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <path d="M50 4 60 37 91 20 73 49 100 61 67 65 77 98 52 73 30 100 37 66 4 74 29 51 3 31 37 38Z" fill="#ffe17a" stroke="#fff4d4" strokeWidth="5" strokeLinejoin="round" />
        </svg>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: loopReady ? 1 : 0, y: loopReady ? 0 : 10 }}
        transition={{ duration: 0.35, delay: 0.28 }}
        className="film-eyebrow"
        style={{ position: 'absolute', right: '6.5%', bottom: '8%', color: '#fff1d1', fontSize: '2.7vmin', letterSpacing: '.09em', lineHeight: 1.55, textAlign: 'right', textShadow: '0 .3vmin .8vmin rgba(0,30,52,.55)' }}
      >
        YOUR NEXT ORDER<br />STARTS HERE
      </motion.div>
    </motion.section>
  );
}

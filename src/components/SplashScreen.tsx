import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface SplashScreenProps {
  onFinished?: () => void;
  /** If true, splash stays visible (e.g. still loading auth). If false, begins exit animation. */
  isLoading?: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinished, isLoading = true }) => {
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState(0);

  // Simulate progress bar while loading
  useEffect(() => {
    if (!isLoading) {
      // When loading finishes, quickly fill to 100% then exit
      setProgress(100);
      const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(() => onFinished?.(), 200); // Wait for exit animation
      }, 150);
      return () => clearTimeout(timer);
    }

    // Smooth progress simulation
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) return prev; // Cap at 90% until actually loaded
        return prev + Math.random() * 15;
      });
    }, 80);
    return () => clearInterval(interval);
  }, [isLoading, onFinished]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
          className="splash-screen"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(145deg, #0a1628 0%, #0c2340 30%, #0f3060 60%, #0a1628 100%)',
            overflow: 'hidden',
          }}
        >
          {/* Animated background particles */}
          <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
            {/* Glow orbs */}
            <motion.div
              animate={{ 
                x: [0, 30, -20, 0],
                y: [0, -40, 20, 0],
                scale: [1, 1.2, 0.9, 1],
              }}
              transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                position: 'absolute',
                top: '10%',
                left: '15%',
                width: 300,
                height: 300,
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(14,165,233,0.15) 0%, transparent 70%)',
                filter: 'blur(40px)',
              }}
            />
            <motion.div
              animate={{ 
                x: [0, -25, 35, 0],
                y: [0, 30, -25, 0],
                scale: [1, 0.8, 1.1, 1],
              }}
              transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                position: 'absolute',
                bottom: '15%',
                right: '10%',
                width: 350,
                height: 350,
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(6,182,212,0.12) 0%, transparent 70%)',
                filter: 'blur(50px)',
              }}
            />
            <motion.div
              animate={{ 
                x: [0, 20, -15, 0],
                y: [0, -20, 30, 0],
              }}
              transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                position: 'absolute',
                top: '50%',
                right: '30%',
                width: 200,
                height: 200,
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(251,191,36,0.08) 0%, transparent 70%)',
                filter: 'blur(30px)',
              }}
            />

            {/* Floating geometric shapes */}
            {[...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 100 }}
                animate={{ 
                  opacity: [0, 0.3, 0],
                  y: [-20, -200],
                  x: Math.sin(i) * 50,
                }}
                transition={{ 
                  duration: 4 + i * 0.8,
                  repeat: Infinity,
                  delay: i * 0.7,
                  ease: 'easeOut',
                }}
                style={{
                  position: 'absolute',
                  bottom: '5%',
                  left: `${15 + i * 13}%`,
                  width: 4 + i * 2,
                  height: 4 + i * 2,
                  borderRadius: i % 2 === 0 ? '50%' : '2px',
                  background: i % 3 === 0 
                    ? 'rgba(14,165,233,0.6)' 
                    : i % 3 === 1 
                      ? 'rgba(251,191,36,0.6)' 
                      : 'rgba(255,255,255,0.4)',
                  transform: `rotate(${i * 45}deg)`,
                }}
              />
            ))}
          </div>

          {/* Logo container with animation */}
          <motion.div
            initial={{ opacity: 0, scale: 0.5, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 0,
            }}
          >
            {/* Logo wrapper to center rings precisely relative to the logo image */}
            <div style={{ position: 'relative', width: 160, height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {/* Glow ring behind logo */}
              <motion.div
                animate={{ 
                  boxShadow: [
                    '0 0 60px 20px rgba(14,165,233,0.1)',
                    '0 0 80px 30px rgba(14,165,233,0.2)',
                    '0 0 60px 20px rgba(14,165,233,0.1)',
                  ],
                }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 180,
                  height: 180,
                  borderRadius: '50%',
                  border: '1px solid rgba(14,165,233,0.15)',
                }}
              />

              {/* Outer spinning ring */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 220,
                  height: 220,
                  borderRadius: '50%',
                  border: '1px dashed rgba(14,165,233,0.12)',
                }}
              />

              {/* Logo image with gentle pulse */}
              <motion.div
                animate={{
                  scale: [1, 1.03, 1],
                  filter: [
                    'drop-shadow(0 0 20px rgba(14,165,233,0.3))',
                    'drop-shadow(0 0 40px rgba(14,165,233,0.5))',
                    'drop-shadow(0 0 20px rgba(14,165,233,0.3))',
                  ],
                }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <img 
                  src="/logo.svg" 
                  alt="المنهج التفاعلي الذكي" 
                  style={{ 
                    width: 160, 
                    height: 160, 
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.3))',
                  }} 
                />
              </motion.div>
            </div>

            {/* Brand text */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.6 }}
              style={{
                textAlign: 'center',
                marginTop: 24,
                position: 'relative',
                zIndex: 2,
              }}
            >
              <h1 
                style={{
                  fontSize: 28,
                  fontWeight: 900,
                  color: 'white',
                  letterSpacing: '-0.02em',
                  fontFamily: "'Tajawal', 'Inter', system-ui, sans-serif",
                  lineHeight: 1.2,
                  textShadow: '0 2px 20px rgba(14,165,233,0.3)',
                }}
              >
                المنهج التفاعلي الذكي
              </h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.9, duration: 0.5 }}
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'rgba(14,165,233,0.8)',
                  letterSpacing: '3px',
                  textTransform: 'uppercase',
                  marginTop: 8,
                  fontFamily: "'Inter', system-ui, sans-serif",
                }}
              >
                Smart Interactive Curriculum
              </motion.p>
            </motion.div>
          </motion.div>

          {/* Progress bar */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.5 }}
            style={{
              position: 'absolute',
              bottom: 80,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 200,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
            }}
          >
            {/* Progress track */}
            <div
              style={{
                width: '100%',
                height: 3,
                borderRadius: 4,
                background: 'rgba(255,255,255,0.08)',
                overflow: 'hidden',
              }}
            >
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                style={{
                  height: '100%',
                  borderRadius: 4,
                  background: 'linear-gradient(90deg, #0EA5E9, #06B6D4, #0EA5E9)',
                  backgroundSize: '200% 100%',
                  animation: 'shimmer 2s linear infinite',
                }}
              />
            </div>

            {/* Loading text */}
            <motion.span
              animate={{ opacity: [0.4, 0.8, 0.4] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: 'rgba(148,163,184,0.8)',
                letterSpacing: '2px',
                textTransform: 'uppercase',
                fontFamily: "'Inter', system-ui, sans-serif",
              }}
            >
              {isLoading ? 'جاري التحميل...' : 'مرحباً'}
            </motion.span>
          </motion.div>

          {/* Shimmer animation keyframes */}
          <style>{`
            @keyframes shimmer {
              0% { background-position: -200% 0; }
              100% { background-position: 200% 0; }
            }
          `}</style>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

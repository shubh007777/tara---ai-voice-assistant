import { motion, AnimatePresence } from "motion/react";
import React, { useMemo } from "react";

export type TaraMood = "angry" | "love" | "happy" | "calm" | "sad" | "excited" | "roasting" | "idle";

type VisualizerState = "idle" | "listening" | "processing" | "speaking";

interface VisualizerProps {
  state: VisualizerState;
  mood: TaraMood;
  isMuted?: boolean;
  onToggleMute?: () => void;
}

const MOOD_CONFIG: Record<TaraMood, { 
  color: string; 
  glow: string; 
  border: string; 
  secondary: string;
  particleCount: number;
  speedMultiplier: number;
}> = {
  angry: { 
    color: "rgba(239, 68, 68, 1)", 
    glow: "shadow-red-500/80", 
    border: "border-red-500", 
    secondary: "rgba(153, 27, 27, 0.5)",
    particleCount: 40,
    speedMultiplier: 2.5
  },
  love: { 
    color: "rgba(236, 72, 153, 1)", 
    glow: "shadow-pink-500/80", 
    border: "border-pink-400", 
    secondary: "rgba(131, 24, 67, 0.5)",
    particleCount: 20,
    speedMultiplier: 0.8
  },
  happy: { 
    color: "rgba(245, 158, 11, 1)", 
    glow: "shadow-amber-500/80", 
    border: "border-amber-400", 
    secondary: "rgba(146, 64, 14, 0.5)",
    particleCount: 30,
    speedMultiplier: 1.5
  },
  calm: { 
    color: "rgba(56, 189, 248, 1)", 
    glow: "shadow-sky-400/80", 
    border: "border-sky-400", 
    secondary: "rgba(12, 74, 110, 0.5)",
    particleCount: 15,
    speedMultiplier: 0.5
  },
  sad: { 
    color: "rgba(100, 116, 139, 1)", 
    glow: "shadow-slate-500/40", 
    border: "border-slate-400", 
    secondary: "rgba(30, 41, 59, 0.5)",
    particleCount: 10,
    speedMultiplier: 0.3
  },
  excited: { 
    color: "rgba(168, 85, 247, 1)", 
    glow: "shadow-purple-500/90", 
    border: "border-purple-400", 
    secondary: "rgba(88, 28, 235, 0.5)",
    particleCount: 50,
    speedMultiplier: 3
  },
  roasting: { 
    color: "rgba(255, 69, 0, 1)", // Red-Orange (Flame)
    glow: "shadow-orange-600/95", 
    border: "border-orange-600", 
    secondary: "rgba(124, 45, 18, 0.8)",
    particleCount: 60, // More particles for "sparks"
    speedMultiplier: 2.5
  },
  idle: { 
    color: "rgba(6, 182, 212, 0.8)", 
    glow: "shadow-cyan-500/40", 
    border: "border-cyan-500/50", 
    secondary: "rgba(8, 51, 68, 0.5)",
    particleCount: 10,
    speedMultiplier: 1
  }
};

export default function Visualizer({ state, mood, isMuted, onToggleMute }: VisualizerProps) {
  const config = MOOD_CONFIG[mood];

  const shiftColors = [
    "rgba(147, 51, 234, 1)", // Neon Purple
    "rgba(244, 114, 182, 1)", // Neon Pink
    "rgba(251, 191, 36, 1)",  // Neon Amber
    "rgba(56, 189, 248, 1)",  // Neon Sky
    "rgba(34, 211, 238, 1)",  // Neon Cyan
    "rgba(147, 51, 234, 1)"
  ];

  const activeColor = mood === "idle" ? shiftColors : config.color;
  const colorTransition = mood === "idle" ? { duration: 5, repeat: Infinity, ease: "linear" } : { duration: 1 };

  const particles = useMemo(() => {
    return Array.from({ length: config.particleCount }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 3 + 1,
      duration: (Math.random() * 10 + 5) / config.speedMultiplier,
      delay: Math.random() * 5
    }));
  }, [mood, config.particleCount, config.speedMultiplier]);

  const getRingAnimation = (index: number, reverse: boolean = false) => {
    const baseSpeed = state === "listening" ? 3 : state === "processing" ? 1.5 : state === "speaking" ? 2 : 15;
    const finalSpeed = baseSpeed / config.speedMultiplier;
    
    return {
      rotate: reverse ? [-360, 0] : [0, 360],
      transition: { duration: finalSpeed + index * 2, repeat: Infinity, ease: "linear" }
    };
  };

  const getPulseAnimation = () => {
    const durationMultiplier = 1 / config.speedMultiplier;
    if (state === "speaking") {
      const isRoasting = mood === "roasting";
      return {
        scale: isRoasting ? [1, 1.15, 0.9, 1.1, 1] : [1, 1.08, 0.96, 1.04, 1],
        opacity: [0.8, 1, 0.8, 1, 0.8],
        x: isRoasting ? [-2, 2, -1, 3, 0] : 0,
        y: isRoasting ? [2, -2, 1, -3, 0] : 0,
        transition: { 
          duration: (isRoasting ? 0.2 : 0.4) * durationMultiplier, 
          repeat: Infinity, 
          ease: "easeInOut" 
        }
      };
    }
    if (state === "listening") {
      return {
        scale: [1, 1.05, 1],
        opacity: [0.7, 1, 0.7],
        transition: { duration: 0.8 * durationMultiplier, repeat: Infinity, ease: "easeInOut" }
      };
    }
    if (state === "processing") {
      return {
        scale: [0.98, 1.02, 0.98],
        opacity: [0.6, 0.9, 0.6],
        transition: { duration: 0.6 * durationMultiplier, repeat: Infinity, ease: "linear" }
      };
    }
    return {
      scale: [1, 1.02, 1],
      opacity: [0.4, 0.6, 0.4],
      transition: { duration: 3 * durationMultiplier, repeat: Infinity, ease: "easeInOut" }
    };
  };

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none">
      {/* Background Particles */}
      <div className="absolute inset-0 z-0">
        <AnimatePresence>
          {particles.map((p) => (
            <motion.div
              key={`${mood}-${p.id}`}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ 
                opacity: [0, 0.6, 0],
                y: ["-10%", "110%"],
                x: [`${p.x}%`, `${p.x + (Math.random() * 20 - 10)}%`],
                scale: [0, 1, 0]
              }}
              transition={{ 
                duration: p.duration, 
                repeat: Infinity, 
                delay: p.delay,
                ease: "linear"
              }}
              className="absolute rounded-full"
              style={{ 
                width: p.size, 
                height: p.size, 
                backgroundColor: config.color,
                left: `${p.x}%`,
                top: "-10%"
              }}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Ambient Glow */}
      <motion.div
        animate={{
          ...getPulseAnimation(),
          backgroundColor: activeColor
        }}
        transition={{
          ...getPulseAnimation().transition,
          backgroundColor: colorTransition
        }}
        className={`absolute w-[70%] h-[70%] rounded-full blur-[100px] ${config.glow}`}
        style={{ opacity: 0.3 }}
      />

      {/* Concentric Rings */}
      <div className="relative w-full h-full flex items-center justify-center">
        {[4, 3, 2, 1, 0].map((i) => (
          <motion.div
            key={i}
            animate={{
              ...getRingAnimation(i, i % 2 === 0),
              borderColor: activeColor
            }}
            transition={{
              ...getRingAnimation(i, i % 2 === 0).transition,
              borderColor: colorTransition
            }}
            className={`absolute rounded-full border-[1.5px] ${config.border} ${i % 2 === 0 ? 'border-dashed' : 'border-dotted'}`}
            style={{ 
              width: `${40 + i * 15}%`, 
              height: `${40 + i * 15}%`,
              opacity: 0.15 + (4 - i) * 0.15
            }}
          />
        ))}

        {/* Glitch Effect for Roasting Mood */}
        {mood === "roasting" && (
          <motion.div
            animate={{ 
              x: [-2, 2, -1, 1, 0],
              opacity: [0.1, 0.3, 0.1, 0.4, 0.2],
            }}
            transition={{ duration: 0.2, repeat: Infinity }}
            className="absolute inset-0 bg-orange-500/5 mix-blend-overlay"
          />
        )}

        {/* Core Circle */}
        <motion.div
          animate={{
            ...getPulseAnimation(),
            borderColor: activeColor,
            boxShadow: mood === "idle" 
              ? [
                  `0 0 80px rgba(147, 51, 234, 0.8), inset 0 0 60px rgba(147, 51, 234, 0.6)`,
                  `0 0 80px rgba(244, 114, 182, 0.8), inset 0 0 60px rgba(244, 114, 182, 0.6)`,
                  `0 0 80px rgba(251, 191, 36, 0.8), inset 0 0 60px rgba(251, 191, 36, 0.6)`,
                  `0 0 80px rgba(56, 189, 248, 0.8), inset 0 0 60px rgba(56, 189, 248, 0.6)`,
                  `0 0 80px rgba(34, 211, 238, 0.8), inset 0 0 60px rgba(34, 211, 238, 0.6)`,
                  `0 0 80px rgba(147, 51, 234, 0.8), inset 0 0 60px rgba(147, 51, 234, 0.6)`
                ]
              : `0 0 50px ${config.color}, inset 0 0 40px ${config.secondary}`
          }}
          transition={{
            ...getPulseAnimation().transition,
            borderColor: colorTransition,
            boxShadow: mood === "idle" ? { duration: 5, repeat: Infinity, ease: "linear" } : { duration: 1 }
          }}
          className={`absolute w-[30%] h-[30%] min-w-[200px] min-h-[200px] rounded-full border-[2px] bg-black/70 backdrop-blur-2xl flex items-center justify-center z-10 shadow-2xl transition-all cursor-pointer pointer-events-auto border-white/20 hover:border-white/40 active:scale-95`}
          onClick={onToggleMute}
        >
          {/* Inner Glowing Orb */}
          <motion.div 
            animate={{ 
              scale: [0.9, 1.1, 0.9], 
              opacity: [0.3, 0.6, 0.3],
              backgroundColor: activeColor
            }}
            transition={{ 
              scale: { duration: 2, repeat: Infinity, ease: "easeInOut" },
              opacity: { duration: 2, repeat: Infinity, ease: "easeInOut" },
              backgroundColor: colorTransition
            }}
            className="absolute inset-4 rounded-full blur-2xl"
          />

          {/* Center Text */}
          <motion.div 
            animate={{
              textShadow: mood === "idle"
                ? [
                    `0 0 40px rgba(147, 51, 234, 1), 0 0 60px rgba(147, 51, 234, 0.8)`,
                    `0 0 40px rgba(244, 114, 182, 1), 0 0 60px rgba(244, 114, 182, 0.8)`,
                    `0 0 40px rgba(251, 191, 36, 1), 0 0 60px rgba(251, 191, 36, 0.8)`,
                    `0 0 40px rgba(56, 189, 248, 1), 0 0 60px rgba(56, 189, 248, 0.8)`,
                    `0 0 40px rgba(34, 211, 238, 1), 0 0 60px rgba(34, 211, 238, 0.8)`,
                    `0 0 40px rgba(147, 51, 234, 1), 0 0 60px rgba(147, 51, 234, 0.8)`
                  ]
                : `0 0 20px ${config.color}, 0 0 40px ${config.color}`,
              opacity: isMuted ? 0.4 : 1
            }}
            transition={{
              textShadow: mood === "idle" ? { duration: 5, repeat: Infinity, ease: "linear" } : { duration: 1 }
            }}
            className="relative font-bold tracking-[0.4em] text-2xl md:text-4xl lg:text-5xl text-white select-none transition-opacity flex flex-col items-center gap-2"
          >
            <span>TARA</span>
            {isMuted && (
              <motion.span 
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-[10px] tracking-widest text-red-400 font-sans font-black uppercase bg-red-500/10 px-2 py-0.5 rounded border border-red-500/30"
              >
                Muted
              </motion.span>
            )}
          </motion.div>

          {/* Activity Ring */}
          {state !== "idle" && (
            <motion.div
              animate={{ rotate: 360, borderColor: activeColor }}
              transition={{ 
                rotate: { duration: 2, repeat: Infinity, ease: "linear" },
                borderColor: colorTransition
              }}
              className="absolute inset-2 rounded-full border-t-2 border-r-2 border-transparent"
              style={{ borderTopColor: "#fff", borderRightColor: "#fff", opacity: 0.5 }}
            />
          )}
        </motion.div>
      </div>
    </div>
  );
}

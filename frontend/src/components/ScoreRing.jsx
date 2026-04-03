import { motion } from "framer-motion";

export default function ScoreRing({ score = 0 }) {
  const normalized = Math.max(0, Math.min(100, score));

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="relative grid h-40 w-40 place-items-center rounded-full"
      style={{
        background: `conic-gradient(#2cd39f ${normalized * 3.6}deg, rgba(255,255,255,0.15) 0deg)`,
      }}
    >
      <div className="grid h-32 w-32 place-items-center rounded-full bg-slate-900/85 text-white shadow-inner">
        <span className="text-3xl font-bold">{Math.round(normalized)}%</span>
      </div>
    </motion.div>
  );
}

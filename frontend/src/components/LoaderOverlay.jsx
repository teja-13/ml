import { motion } from "framer-motion";

export default function LoaderOverlay() {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/70 backdrop-blur-md">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
        className="h-16 w-16 rounded-full border-4 border-brand-500 border-t-transparent"
      />
      <motion.p
        initial={{ opacity: 0.4 }}
        animate={{ opacity: 1 }}
        transition={{ repeat: Infinity, duration: 1, repeatType: "reverse" }}
        className="absolute mt-28 text-sm uppercase tracking-[0.25em] text-slate-100"
      >
        Analyzing Resume
      </motion.p>
    </div>
  );
}

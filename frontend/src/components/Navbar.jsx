import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "./ThemeToggle";

export default function Navbar() {
  const location = useLocation();
  const { user, logout, isAuthenticated } = useAuth();

  return (
    <motion.header
      initial={{ y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="sticky top-4 z-20 mx-auto mb-8 flex w-[min(100%,1100px)] items-center justify-between rounded-2xl border border-white/20 bg-black/20 px-4 py-3 backdrop-blur-xl dark:bg-black/30"
    >
      <Link to={isAuthenticated ? "/analyzer" : "/login"} className="text-lg font-bold tracking-wide text-white">
        ResumeSynth
      </Link>

      <div className="flex items-center gap-3 text-sm text-white">
        {isAuthenticated && (
          <>
            <Link
              to="/analyzer"
              className={`rounded-full px-3 py-1 transition ${
                location.pathname === "/analyzer" ? "bg-white/20" : "hover:bg-white/10"
              }`}
            >
              Analyzer
            </Link>
            <Link
              to="/dashboard"
              className={`rounded-full px-3 py-1 transition ${
                location.pathname === "/dashboard" ? "bg-white/20" : "hover:bg-white/10"
              }`}
            >
              Dashboard
            </Link>
            <span className="hidden rounded-full bg-white/10 px-3 py-1 md:inline">{user?.name}</span>
            <button className="rounded-full bg-red-400/20 px-3 py-1 hover:bg-red-400/40" onClick={logout} type="button">
              Logout
            </button>
          </>
        )}
        <ThemeToggle />
      </div>
    </motion.header>
  );
}

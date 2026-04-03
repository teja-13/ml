import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../services/api";

export default function DashboardPage() {
  const [analyses, setAnalyses] = useState([]);
  const [analytics, setAnalytics] = useState({ total: 0, averageScore: 0, trend: [] });

  useEffect(() => {
    const load = async () => {
      const [analysesResponse, analyticsResponse] = await Promise.all([
        api.get("/analyses"),
        api.get("/analyses/analytics"),
      ]);
      setAnalyses(analysesResponse.data || []);
      setAnalytics(analyticsResponse.data || { total: 0, averageScore: 0, trend: [] });
    };

    load().catch(() => null);
  }, []);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="grid gap-5 md:grid-cols-3">
        <div className="glass rounded-2xl p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-300">Total Analyses</p>
          <p className="mt-2 text-3xl font-bold text-white">{analytics.total}</p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-300">Average Score</p>
          <p className="mt-2 text-3xl font-bold text-white">{analytics.averageScore}%</p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-300">Best Score</p>
          <p className="mt-2 text-3xl font-bold text-white">
            {analyses.length ? Math.max(...analyses.map((item) => item.score)) : 0}%
          </p>
        </div>
      </motion.div>

      <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass mt-6 rounded-3xl p-6">
        <h2 className="text-xl font-bold text-white">Score Trend</h2>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={analytics.trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.18)" />
              <XAxis dataKey="date" stroke="rgba(226,232,240,0.8)" />
              <YAxis domain={[0, 100]} stroke="rgba(226,232,240,0.8)" />
              <Tooltip />
              <Line type="monotone" dataKey="score" stroke="#2cd39f" strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.section>

      <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 grid gap-4">
        {analyses.map((item, idx) => (
          <div key={item._id} className="glass rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-200">Run #{analyses.length - idx}</p>
              <p className="rounded-full bg-brand-500/20 px-3 py-1 text-sm font-semibold text-brand-50">{item.score}%</p>
            </div>
            <p className="mt-3 text-xs text-slate-300">Missing: {item.missingSkills?.join(", ") || "None"}</p>
            <p className="mt-1 text-xs text-slate-300">Found: {item.foundKeywords?.join(", ") || "None"}</p>
          </div>
        ))}
        {analyses.length === 0 && <p className="text-sm text-slate-300">No analyses yet. Run your first one now.</p>}
      </motion.section>
    </div>
  );
}

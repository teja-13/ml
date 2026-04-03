import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import api from "../services/api";
import FileDropzone from "../components/FileDropzone";
import LoaderOverlay from "../components/LoaderOverlay";
import ScoreRing from "../components/ScoreRing";

export default function AnalyzerPage() {
  const [file, setFile] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const missingSet = useMemo(() => new Set(result?.missing_skills || []), [result]);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setResult(null);

    if (!file) {
      setError("Please select a PDF resume.");
      return;
    }

    if (jobDescription.trim().length < 20) {
      setError("Please enter a more detailed job description.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", file);
    formData.append("jobDescription", jobDescription);

    try {
      setLoading(true);
      const { data } = await api.post("/analyze", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || "Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = async () => {
    if (!result?.id) return;
    const response = await api.get(`/analyses/${result.id}/report`, { responseType: "blob" });
    const blobUrl = URL.createObjectURL(response.data);
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = `analysis-${result.id}.pdf`;
    anchor.click();
    URL.revokeObjectURL(blobUrl);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16">
      {loading && <LoaderOverlay />}

      <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={submit} className="glass rounded-3xl p-6">
          <h2 className="text-2xl font-bold text-white">Run AI Resume Match</h2>
          <p className="mt-2 text-sm text-slate-200">Upload your PDF resume and paste the target job description.</p>

          <div className="mt-5">
            <FileDropzone onFileSelected={setFile} file={file} />
          </div>

          <textarea
            className="mt-5 min-h-44 w-full rounded-2xl border border-white/20 bg-white/10 p-4 text-sm text-white outline-none placeholder:text-slate-300"
            placeholder="Paste job description here..."
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
          />

          {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

          <button
            type="submit"
            className="mt-5 w-full rounded-xl bg-gradient-to-r from-brand-500 to-cyan-400 px-4 py-3 font-bold text-slate-900 transition hover:scale-[1.01]"
          >
            Analyze Resume
          </button>
        </form>

        <div className="glass rounded-3xl p-6">
          <h3 className="text-xl font-bold text-white">Result Dashboard</h3>
          {!result ? (
            <p className="mt-6 text-sm text-slate-300">Your analysis result will appear here after upload.</p>
          ) : (
            <div className="mt-6 space-y-6">
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-between">
                <ScoreRing score={result.score} />
                <button
                  type="button"
                  className="rounded-xl border border-brand-500/50 bg-brand-500/20 px-4 py-2 text-sm text-brand-50 hover:bg-brand-500/35"
                  onClick={downloadReport}
                >
                  Download PDF Report
                </button>
              </div>

              <div>
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Missing Skills</h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(result.missing_skills || []).map((skill) => (
                    <span key={skill} className="rounded-full bg-rose-400/20 px-3 py-1 text-xs font-semibold text-rose-100">
                      {skill}
                    </span>
                  ))}
                  {(result.missing_skills || []).length === 0 && (
                    <span className="text-xs text-slate-300">No missing skills detected.</span>
                  )}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Found Keywords</h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(result.found_keywords || []).map((word) => (
                    <span
                      key={word}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        missingSet.has(word) ? "bg-rose-400/20 text-rose-100" : "bg-emerald-400/20 text-emerald-100"
                      }`}
                    >
                      {word}
                    </span>
                  ))}
                  {(result.found_keywords || []).length === 0 && (
                    <span className="text-xs text-slate-300">No matched keywords yet.</span>
                  )}
                </div>
              </div>

              <div className="grid gap-3">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Suggestions</h4>
                {(result.suggestions || []).map((item, idx) => (
                  <motion.div
                    key={item}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.08 }}
                    className="rounded-2xl border border-white/10 bg-white/10 p-3 text-sm text-slate-100"
                  >
                    {item}
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.section>
    </div>
  );
}

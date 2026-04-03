import { useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const navigate = useNavigate();
  const { login, signup } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isLogin) {
        await login(form.email, form.password);
      } else {
        await signup(form.name, form.email, form.password);
      }
      navigate("/analyzer");
    } catch (err) {
      setError(err.response?.data?.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid min-h-[75vh] w-full max-w-5xl place-items-center px-4">
      <motion.form
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={onSubmit}
        className="glass w-full max-w-md rounded-3xl p-8"
      >
        <h1 className="text-3xl font-extrabold text-white">{isLogin ? "Welcome Back" : "Create Account"}</h1>
        <p className="mt-2 text-sm text-slate-200">
          {isLogin ? "Log in to start matching resumes." : "Join and unlock AI-powered resume insights."}
        </p>

        {!isLogin && (
          <input
            className="mt-6 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-white outline-none placeholder:text-slate-300"
            name="name"
            placeholder="Full Name"
            value={form.name}
            onChange={onChange}
            required
          />
        )}

        <input
          className="mt-4 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-white outline-none placeholder:text-slate-300"
          type="email"
          name="email"
          placeholder="Email"
          value={form.email}
          onChange={onChange}
          required
        />
        <input
          className="mt-4 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-white outline-none placeholder:text-slate-300"
          type="password"
          name="password"
          placeholder="Password"
          value={form.password}
          onChange={onChange}
          required
        />

        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

        <button
          className="mt-6 w-full rounded-xl bg-gradient-to-r from-brand-500 to-cyan-400 px-4 py-3 font-bold text-slate-900 transition hover:scale-[1.01] disabled:opacity-60"
          type="submit"
          disabled={loading}
        >
          {loading ? "Please wait..." : isLogin ? "Login" : "Sign Up"}
        </button>

        <p className="mt-5 text-sm text-slate-200">
          {isLogin ? "New here?" : "Already have an account?"}{" "}
          <Link className="font-semibold text-brand-50 underline" to={isLogin ? "/signup" : "/login"}>
            {isLogin ? "Create account" : "Login"}
          </Link>
        </p>
      </motion.form>
    </div>
  );
}

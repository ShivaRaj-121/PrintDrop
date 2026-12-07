import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { shop, auth } from "../api.js";
import Brand from "../components/Brand.jsx";

function Shell({ title, sub, children }) {
  return (
    <div className="wrap">
      <Brand />
      <h1>{title}</h1><p className="muted">{sub}</p>
      {children}
    </div>
  );
}

export function Login() {
  const nav = useNavigate();
  const [f, setF] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault(); setErr("");
    try { auth.set(await shop.login(f.email, f.password)); nav("/shop"); }
    catch { setErr("Email or password is incorrect."); }
  };
  return (
    <Shell title="Sign in to your shop" sub="See what customers have sent and print it.">
      {err && <div className="err" role="alert">{err}</div>}
      <form onSubmit={submit}>
        <div className="field"><label htmlFor="e">Email</label><input id="e" type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="field"><label htmlFor="p">Password</label><div className="password-control"><input id="p" type={showPassword ? "text" : "password"} required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /><button className="password-toggle" type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></div></div>
        <button className="btn" style={{ width: "100%" }}>Sign in</button>
      </form>
      <p className="small muted" style={{ marginTop: 18 }}>New shop? <Link to="/shop/register">Create your shop</Link></p>
    </Shell>
  );
}

export function Register() {
  const nav = useNavigate();
  const [f, setF] = useState({ shop_name: "", email: "", password: "", accepted_terms: false });
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault(); setErr("");
    try { auth.set(await shop.register(f)); nav("/shop"); } catch (x) { setErr(x.message); }
  };
  return (
    <Shell title="Create your shop" sub="You get a QR code that customers scan to send you files.">
      {err && <div className="err" role="alert">{err}</div>}
      <form onSubmit={submit}>
        <div className="field"><label htmlFor="n">Shop name</label><input id="n" type="text" required value={f.shop_name} onChange={(e) => setF({ ...f, shop_name: e.target.value })} /></div>
        <div className="field"><label htmlFor="e">Email</label><input id="e" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="field"><label htmlFor="p">Password (8+ characters)</label><div className="password-control"><input id="p" type={showPassword ? "text" : "password"} minLength={8} required autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /><button className="password-toggle" type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></div></div>
        <label className="check"><input type="checkbox" checked={f.accepted_terms} onChange={(e) => setF({ ...f, accepted_terms: e.target.checked })} />
          <span>I agree to the <Link to="/terms" target="_blank">Terms and Conditions</Link>, including deleting customer files after each job.</span></label>
        <button className="btn" style={{ width: "100%" }} disabled={!f.accepted_terms}>Create shop</button>
      </form>
      <p className="small muted" style={{ marginTop: 18 }}>Already registered? <Link to="/shop/login">Sign in</Link></p>
    </Shell>
  );
}

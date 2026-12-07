import { useEffect, useRef, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { customer } from "../api.js";
import Brand from "../components/Brand.jsx";

const mb = (n) => (n / 1048576 >= 1 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const left = (iso) => { const h = Math.max(0, Math.round((new Date(iso) - Date.now()) / 36e5)); return h <= 1 ? "Deletes within 1 hour" : `Deletes in ${h} hours`; };
const defaultOptions = { copies: 1, color: false, duplex: false, page_selection: "", note: "" };
const readOptions = (slug) => {
  try { return { ...defaultOptions, ...JSON.parse(localStorage.getItem(`pd_print_opts_${slug}`) || "{}") }; }
  catch { return defaultOptions; }
};

export function Code({ value }) {
  return <div className="code" aria-label={`Your code is ${value.split("").join(" ")}`}><span>{value.slice(0, 4)}</span><span className="tail">{value.slice(4)}</span></div>;
}

export default function Customer() {
  const { slug } = useParams();
  const [shop, setShop] = useState(null);
  const [code, setCode] = useState(customer.saved(slug).code);
  const [agree, setAgree] = useState(false);
  const [files, setFiles] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [opts, setOpts] = useState(() => readOptions(slug));
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const pick = useRef();

  const load = useCallback(async () => {
    try { setFiles(await customer.list(slug)); }
    catch (e) { if (e.status === 401 || e.status === 403) { customer.forget(slug); setCode(null); } }
  }, [slug]);

  useEffect(() => { customer.shop(slug).then(setShop).catch((e) => setErr(e.message)); }, [slug]);
  useEffect(() => { setOpts(readOptions(slug)); }, [slug]);
  useEffect(() => { localStorage.setItem(`pd_print_opts_${slug}`, JSON.stringify(opts)); }, [slug, opts]);
  useEffect(() => { if (code) { load(); const t = setInterval(load, 4000); return () => clearInterval(t); } }, [code, load]);

  const start = async () => { setErr(""); try { setCode((await customer.start(slug)).code); } catch (e) { setErr(e.message); } };
  const send = async () => {
    if (!selectedFiles.length || busy) return;
    if (opts.page_selection.trim() && selectedFiles.some((f) => !f.name.toLowerCase().endsWith(".pdf"))) {
      setErr("Page selection only applies to PDF files. Send only PDFs or clear the page selection.");
      return;
    }
    if (opts.page_selection.trim() && !/^[1-9]\d*(?:\s*-\s*[1-9]\d*)?(?:\s*,\s*[1-9]\d*(?:\s*-\s*[1-9]\d*)?)*$/.test(opts.page_selection.trim())) {
      setErr("Enter pages like 1-3, 5, or leave blank to print every page.");
      return;
    }
    setErr(""); setBusy(true);
    try {
      for (const f of selectedFiles) {
        const fd = new FormData();
        fd.append("file", f); fd.append("copies", opts.copies); fd.append("color", opts.color); fd.append("duplex", opts.duplex); fd.append("page_selection", opts.page_selection); fd.append("note", opts.note);
        await customer.send(slug, fd);
        setSelectedFiles((current) => current.filter((file) => file !== f));
      }
      await load();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  if (!shop) return <div className="wrap">{err ? <div className="err">{err}</div> : <p className="muted">Loading…</p>}</div>;

  return (
    <div className="wrap">
      <Brand />
      <h1>Send files to {shop.name}</h1>
      {!code ? (
        <>
          <p className="muted">No number to save and no app to install. You get a short code, and the shop finds your files by it.</p>
          {err && <div className="err" role="alert">{err}</div>}
          <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>I agree to the <Link to="/terms" target="_blank">Terms and Conditions</Link>. My files are encrypted and deleted after {shop.ttl_hours} hours.</span></label>
          <button className="btn" style={{ width: "100%" }} disabled={!agree} onClick={start}>Get my code</button>
        </>
      ) : (
        <>
          <div className="codebox">
            <div className="muted small" style={{ marginBottom: 8 }}>Tell the shop this code, or just the last 4 digits</div>
            <Code value={code} />
          </div>
          {err && <div className="err" role="alert">{err}</div>}
          <label className="drop">
            <input ref={pick} type="file" multiple accept="application/pdf,image/png,image/jpeg" onChange={(e) => {
              const incoming = [...e.target.files];
              setSelectedFiles((current) => [...current, ...incoming.filter((f) => !current.some((x) => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified))]);
              e.target.value = "";
            }} disabled={busy} />
            <b>Choose files to send</b>
            <div className="muted small">PDF, JPG or PNG, up to 20 MB each</div>
          </label>
          {selectedFiles.length > 0 && <div className="staged-files" aria-live="polite">
            <b>{selectedFiles.length} file{selectedFiles.length === 1 ? "" : "s"} ready to send</b>
            {selectedFiles.map((f) => <div className="staged-file" key={`${f.name}-${f.size}-${f.lastModified}`}><span>{f.name}</span><button className="btn ghost sm" type="button" aria-label={`Remove ${f.name}`} onClick={() => setSelectedFiles((current) => current.filter((x) => x !== f))} disabled={busy}>Remove</button></div>)}
          </div>}
          <div className="settings">
            <div className="frow"><label htmlFor="c">Copies</label><input id="c" className="num" type="number" min="1" max="100" value={opts.copies} onChange={(e) => setOpts({ ...opts, copies: e.target.value })} disabled={busy} /></div>
            <div className="frow"><span>Colour</span>
              <div className="seg"><button disabled={busy} aria-pressed={!opts.color} onClick={() => setOpts({ ...opts, color: false })}>Black & white</button><button disabled={busy} aria-pressed={opts.color} onClick={() => setOpts({ ...opts, color: true })}>Colour</button></div></div>
            <div className="frow"><span>Sides</span>
              <div className="seg"><button disabled={busy} aria-pressed={!opts.duplex} onClick={() => setOpts({ ...opts, duplex: false })}>One side</button><button disabled={busy} aria-pressed={opts.duplex} onClick={() => setOpts({ ...opts, duplex: true })}>Both sides</button></div></div>
            <div className="frow stack"><label htmlFor="pages">PDF pages</label><input id="pages" type="text" maxLength={100} placeholder="All pages, or e.g. 1-3, 5" value={opts.page_selection} onChange={(e) => setOpts({ ...opts, page_selection: e.target.value })} disabled={busy} /><span className="muted small">Page selection applies to PDFs. Leave blank to print all pages.</span></div>
            <div className="frow stack"><label htmlFor="n">Note for the shop</label><input id="n" type="text" maxLength={300} placeholder="Optional instructions for the shop" value={opts.note} onChange={(e) => setOpts({ ...opts, note: e.target.value })} disabled={busy} /></div>
            <button className="btn send-files" type="button" onClick={send} disabled={busy || selectedFiles.length === 0}>{busy ? "Sending…" : `Send ${selectedFiles.length ? `${selectedFiles.length} ` : ""}file${selectedFiles.length === 1 ? "" : "s"}`}</button>
          </div>
          {files.length > 0 && <h3 style={{ marginTop: 28 }}>Sent to the shop</h3>}
          {files.map((f) => (
            <div className="file" key={f.id}>
              <div style={{ minWidth: 0 }}><b>{f.original_name}</b><span className="muted small">{mb(f.size)} · {f.copies} {f.copies > 1 ? "copies" : "copy"}{f.page_selection ? ` · pages ${f.page_selection}` : " · all pages"}</span></div>
              <div style={{ textAlign: "right" }}>
                <span className={`tag ${f.status === "printed" ? "done" : ""}`}>{f.status === "printed" ? "Printed" : "Waiting"}</span>
                <div><button className="btn ghost sm" style={{ marginTop: 6 }} onClick={async () => { await customer.remove(slug, f.id); load(); }}>Delete</button></div>
              </div>
            </div>
          ))}
          {files.length > 0 && <p className="muted small" style={{ marginTop: 12 }}>{left(files[0].expires_at)}.</p>}
        </>
      )}
    </div>
  );
}

import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { shop, auth } from "../api.js";

const dateTime = (iso) => new Date(iso).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function Dashboard() {
  const nav = useNavigate();
  const [me, setMe] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [cur, setCur] = useState(null);
  const [ups, setUps] = useState([]);
  const [showQr, setShowQr] = useState(false);
  const [err, setErr] = useState("");
  const [chatSearch, setChatSearch] = useState("");

  const logout = useCallback(() => { auth.clear(); nav("/shop/login"); }, [nav]);
  const guard = useCallback((e) => { if (e.status === 401) logout(); else setErr(e.message); }, [logout]);

  useEffect(() => { if (!auth.token) nav("/shop/login"); else shop.me().then(setMe).catch(guard); }, [nav, guard]);
  const refresh = useCallback(async () => {
    try { setSessions(await shop.sessions()); if (cur) setUps(await shop.uploads(cur)); } catch (e) { if (e.status === 401) logout(); }
  }, [cur, logout]);
  useEffect(() => { if (!me) return; refresh(); const t = setInterval(refresh, 3000); return () => clearInterval(t); }, [me, refresh]);

  const print = async (u) => {
    try {
      const url = URL.createObjectURL(await shop.file(u.id));
      const f = document.createElement("iframe");
      f.style.cssText = "position:fixed;width:0;height:0;border:0;"; f.src = url; document.body.appendChild(f);
      f.onload = () => { setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 400); };
      await shop.printed(u.id);
      setTimeout(() => { f.remove(); URL.revokeObjectURL(url); }, 120000);
      refresh();
    } catch (e) { setErr(e.message); }
  };
  const link = me ? `${window.location.origin}/s/${me.slug}` : "";
  const active = sessions.find((s) => s.id === cur);
  const normalizedSearch = chatSearch.trim().replace(/\s+/g, "");
  const visibleSessions = sessions.filter((s) => s.last4.includes(normalizedSearch));

  const downloadQr = () => {
    const svg = document.getElementById("shop-qr-svg");
    if (!svg) return;
    const source = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${source}`], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${me.slug}-qr.svg`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const shareQr = async () => {
    const shareData = { title: `${me.name} on PrintDrop`, text: `Scan or open this link to send files to ${me.name}.`, url: link };
    if (navigator.share) {
      try { await navigator.share(shareData); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(link);
      window.alert("Shop link copied. Share it with your customers.");
    } catch {
      window.prompt("Copy this shop link to share:", link);
    }
  };

  if (!me) return <div className="wrap"><p className="muted">Loading…</p></div>;
  return (
    <div className={`app ${cur ? "open" : ""}`}>
      <aside className="side">
        <header><div className="dashboard-brand"><img src="/printdrop-mark.svg" alt="" /><b>{me.name}</b></div><div style={{ display: "flex", gap: 6 }}><button className="btn ghost sm" onClick={() => setShowQr(true)}>My QR</button><button className="btn ghost sm" onClick={logout}>Sign out</button></div></header>
        <div className="chat-search"><label className="visually-hidden" htmlFor="chat-search">Search chats by code</label><input id="chat-search" type="search" placeholder="Search chats by code" value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} /></div>
        <div className="list">
          {sessions.length === 0 && <div className="empty"><b>No chats yet</b><p className="small">Customers who scan your QR will appear here.</p></div>}
          {sessions.length > 0 && visibleSessions.length === 0 && <div className="empty"><b>No matching chats</b><p className="small">Try another customer code.</p></div>}
          {visibleSessions.map((s) => (
            <button key={s.id} className="row" aria-current={s.id === cur} onClick={() => setCur(s.id)}>
              <span className="meta"><b>{s.last4}</b><div className="muted small">{s.total} {s.total === 1 ? "file" : "files"}{s.blocked ? " · blocked" : ""}</div></span>
              <span className="chat-time"><time className="muted small" dateTime={s.last_at}>{dateTime(s.last_at)}</time>{s.pending > 0 && <span className="badge">{s.pending}</span>}</span>
            </button>
          ))}
        </div>
      </aside>
      <section className="main">
        {active ? (
          <>
            <header><div style={{ display: "flex", gap: 10, alignItems: "center" }}><button className="btn ghost sm back" onClick={() => setCur(null)}>Back</button><b className="code" style={{ fontSize: "1.2rem" }}>{active.last4}</b></div>
              <button className="btn danger sm" onClick={async () => { if (confirm("Block this customer and delete their files?")) { await shop.block(active.id); setCur(null); refresh(); } }}>Block</button></header>
            {err && <div className="err" role="alert" style={{ margin: 16 }}>{err}</div>}
            <div className="thread">
              {ups.length === 0 && <div className="empty"><b>No files in this chat</b><p className="small">The customer chat stays in your history after its files are deleted.</p></div>}
              {ups.map((u) => (
                <div className="bubble" key={u.id}>
                  <div className="top"><b style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.original_name}</b><time className="muted small" dateTime={u.created_at}>{dateTime(u.created_at)}</time></div>
                  <div className="spec"><span className="muted small">Requested:</span><span className="tag">{u.copies} {u.copies > 1 ? "copies" : "copy"}</span><span className="tag">{u.color ? "Colour" : "Black & white"}</span><span className="tag">{u.duplex ? "Both sides" : "One side"}</span><span className="tag">{u.page_selection ? `Pages ${u.page_selection}` : "All pages"}</span>{u.status === "printed" && <span className="tag done">Printed</span>}</div>
                  <p className="muted small print-instructions">{u.color ? "Colour content, copies, and page selection are included; confirm colour and sides in the printer dialog." : "Black-and-white output, copies, and page selection are included; set sides in the printer dialog."}</p>
                  {u.note && <p className="small" style={{ margin: "0 0 10px" }}>“{u.note}”</p>}
                  <div className="acts"><button className="btn sm" onClick={() => print(u)}>{u.status === "printed" ? "Print again" : "Print"}</button>
                    <button className="btn ghost sm" onClick={async () => { await shop.remove(u.id); refresh(); }}>Delete</button></div>
                </div>
              ))}
            </div>
          </>
        ) : <div className="empty"><b>Pick a customer</b><p className="small">Choose a code on the left to see their files.</p></div>}
      </section>
      {showQr && (
        <div className="qr-dialog" role="dialog" aria-modal="true" aria-label="Shop QR code" onClick={() => setShowQr(false)}>
          <div className="qr-dialog-card" onClick={(e) => e.stopPropagation()}>
            <h2>{me.name}</h2>
            <div className="qr"><QRCodeSVG id="shop-qr-svg" value={link} size={260} bgColor="#ffffff" fgColor="#000000" /></div>
            <div className="qr-actions">
              <button className="btn sm" onClick={() => window.print()}>Print QR</button>
              <button className="btn ghost sm" onClick={downloadQr}>Download QR</button>
              <button className="btn ghost sm" onClick={shareQr}>Share QR</button>
            </div>
            <button className="btn qr-done" onClick={() => setShowQr(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

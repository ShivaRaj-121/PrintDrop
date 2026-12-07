const j = async (res) => {
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.detail || "Something went wrong. Try again."), { status: res.status });
  return data;
};
const json = (method, body, headers = {}) => ({ method, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

// Shop owner endpoints use JWT authentication.
export const auth = {
  get token() { return localStorage.getItem("pd_access"); },
  set(t) { localStorage.setItem("pd_access", t.access); },
  clear() { localStorage.removeItem("pd_access"); },
};
const shopFetch = (path, opts = {}) => fetch(`/api/shop/${path}`, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${auth.token}` } });
export const shop = {
  login: (email, password) => fetch("/api/auth/login/", json("POST", { username: email.trim().toLowerCase(), password })).then(j),
  register: (body) => fetch("/api/auth/register/", json("POST", body)).then(j),
  me: () => shopFetch("me/").then(j),
  sessions: () => shopFetch("sessions/").then(j),
  uploads: (id) => shopFetch(`sessions/${id}/uploads/`).then(j),
  block: (id) => shopFetch(`sessions/${id}/block/`, { method: "POST" }).then(j),
  printed: (id) => shopFetch(`uploads/${id}/printed/`, { method: "POST" }).then(j),
  remove: (id) => shopFetch(`uploads/${id}/`, { method: "DELETE" }).then(j),
  file: async (id) => { const r = await shopFetch(`uploads/${id}/file/`); if (!r.ok) throw new Error("Could not open file."); return r.blob(); },
};

// Customer endpoints use an opaque session token.
const tk = (slug) => localStorage.getItem(`pd_sess_${slug}`);
const cust = (slug, path, opts = {}) => fetch(`/api/public/${path}`, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Session ${tk(slug)}` } });
export const customer = {
  shop: (slug) => fetch(`/api/public/shops/${slug}/`).then(j),
  saved: (slug) => ({ token: tk(slug), code: localStorage.getItem(`pd_code_${slug}`) }),
  start: async (slug) => {
    const d = await fetch(`/api/public/shops/${slug}/sessions/`, json("POST", { accepted_terms: true })).then(j);
    localStorage.setItem(`pd_sess_${slug}`, d.token); localStorage.setItem(`pd_code_${slug}`, d.code);
    return d;
  },
  forget: (slug) => { localStorage.removeItem(`pd_sess_${slug}`); localStorage.removeItem(`pd_code_${slug}`); },
  list: (slug) => cust(slug, "uploads/").then(j),
  send: (slug, fd) => cust(slug, "uploads/", { method: "POST", body: fd }).then(j),
  remove: (slug, id) => cust(slug, `uploads/${id}/`, { method: "DELETE" }).then(j),
};

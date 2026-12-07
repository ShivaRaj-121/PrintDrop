export default {
  async fetch(request, env) {
    const incomingUrl = new URL(request.url);

    if (incomingUrl.pathname.startsWith("/api/")) {
      if (!env.API_ORIGIN) {
        return Response.json(
          { detail: "The Django API is not configured. Set the API_ORIGIN Worker secret." },
          { status: 503 },
        );
      }

      let apiUrl;
      try {
        apiUrl = new URL(env.API_ORIGIN);
      } catch {
        return Response.json({ detail: "API_ORIGIN must be a valid HTTPS URL." }, { status: 500 });
      }

      if (apiUrl.protocol !== "https:") {
        return Response.json({ detail: "API_ORIGIN must use HTTPS." }, { status: 500 });
      }

      const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, apiUrl.origin);
      return fetch(new Request(targetUrl, request));
    }

    return env.ASSETS.fetch(request);
  },
};

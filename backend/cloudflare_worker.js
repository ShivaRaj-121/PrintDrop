import { DurableObject } from "cloudflare:workers";

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

export class DjangoBackend extends DurableObject {
  starting;

  constructor(ctx, env) {
    super(ctx, env);
    if (ctx.container.running) {
      void ctx.blockConcurrencyWhile(() =>
        ctx.container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS),
      );
    }
  }

  async fetch(request) {
    this.starting ??= this.startAndWaitForPort().finally(() => {
      this.starting = undefined;
    });
    await this.starting;

    const url = new URL(request.url);
    url.protocol = "http:";
    url.host = "container";
    const forwarded = new Request(url, request);
    forwarded.headers.delete("host");
    return this.ctx.container.getTcpPort(8080).fetch(forwarded);
  }

  async startAndWaitForPort() {
    const container = this.ctx.container;

    if (!container.running) {
      const { DJANGO_SECRET_KEY, PRINTDROP_MASTER_KEY } = this.env;
      if (!DJANGO_SECRET_KEY || !PRINTDROP_MASTER_KEY) {
        throw new Error(
          "Set DJANGO_SECRET_KEY and PRINTDROP_MASTER_KEY Worker secrets before starting the Django container.",
        );
      }

      container.start({
        image: container.images.base,
        instance: "lite",
        enableInternet: false,
        env: {
          DJANGO_DEBUG: "0",
          DJANGO_SECRET_KEY,
          PRINTDROP_MASTER_KEY,
          PRINTDROP_HTTPS: "0",
          ALLOWED_HOSTS: "container,localhost,127.0.0.1",
          FILE_TTL_HOURS: this.env.FILE_TTL_HOURS || "24",
        },
      });
    }

    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);
    const port = container.getTcpPort(8080);
    let lastError;

    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        const response = await port.fetch("http://container/api/health/", {
          signal: AbortSignal.timeout(1000),
        });
        await response.body?.cancel();
        if (!response.ok) throw new Error(`Django health check returned ${response.status}`);
        return;
      } catch (error) {
        lastError = error;
        await scheduler.wait(200);
      }
    }

    throw new Error("Django container did not become ready on port 8080", {
      cause: lastError,
    });
  }
}

export default {
  fetch(request, env) {
    return env.DJANGO_BACKEND.getByName("printdrop-api").fetch(request);
  },
};

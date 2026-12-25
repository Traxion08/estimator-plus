import http from "node:http";
import { Readable } from "node:stream";

const APK_URL =
  process.env.APK_URL ||
  "https://expo.dev/artifacts/eas/sFJzcB-oLorGiRbzdgxdIVXh6GK2Js3mEe0-scqeRQo.apk";
const APK_PROXY_PORT = Number(process.env.APK_PROXY_PORT) || 8081;

const server = http.createServer(async (req, res) => {
  try {
    const headers = {};
    if (req.headers.range) {
      headers.Range = req.headers.range;
    }
    const upstream = await fetch(APK_URL, {
      method: req.method === "HEAD" ? "HEAD" : "GET",
      headers,
      redirect: "follow"
    });

    if (!upstream.ok && upstream.status !== 206) {
      res.writeHead(502, { "Content-Type": "text/plain" });
      res.end(`Upstream error: ${upstream.status}`);
      return;
    }

    const resHeaders = {
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Disposition": 'attachment; filename="Autoestimator.apk"',
      "Cache-Control": "public, max-age=300"
    };

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) resHeaders["Content-Length"] = contentLength;
    const acceptRanges = upstream.headers.get("accept-ranges");
    if (acceptRanges) resHeaders["Accept-Ranges"] = acceptRanges;
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) resHeaders["Content-Range"] = contentRange;

    res.writeHead(upstream.status, resHeaders);

    if (req.method === "HEAD" || !upstream.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(upstream.body);
    nodeStream.on("error", () => res.end());
    nodeStream.pipe(res);
  } catch (err) {
    res.writeHead(502, { "Content-Type": "text/plain" });
    res.end("Proxy error");
  }
});

server.listen(APK_PROXY_PORT, "127.0.0.1", () => {
  console.log(`APK proxy listening on 127.0.0.1:${APK_PROXY_PORT}`);
});

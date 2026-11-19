import { ScrollViewStyleReset } from "expo-router/html";
import { type PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <title>Autoestimator - Mahindra Dealership Suite</title>
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon.png?v=2" />
        <link rel="icon" type="image/x-icon" href="/favicon.ico?v=2" />
        <link rel="shortcut icon" href="/favicon.ico?v=2" />
        <link rel="apple-touch-icon" href="/assets/icon.png" />
        <meta name="theme-color" content="#0A0F1D" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
          html, body {
            background-color: #0A0F1D !important;
            margin: 0;
            padding: 0;
            height: 100%;
            overflow-x: hidden;
            color: #F8FAFC;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          }
          #root {
            display: flex;
            height: 100%;
            flex: 1;
            background-color: #0A0F1D;
          }
        `
          }}
        />
      </head>
      <body style={{ backgroundColor: "#0A0F1D", margin: 0 }}>{children}</body>
    </html>
  );
}

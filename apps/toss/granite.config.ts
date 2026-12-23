import { defineConfig } from "@apps-in-toss/web-framework/config";

export default defineConfig({
  appName: "donggrolgamebook",
  brand: {
    displayName: "동그롤 게임북",
    primaryColor: "#C24732",
    icon: "https://static.toss.im/appsintoss/0000/granite.png"
  },
  web: {
    host: "localhost",
    port: 5177,
    commands: {
      dev: "vite --config vite.config.ts",
      build: "node build.mjs"
    }
  },
  permissions: [],
  outdir: "../../dist/toss",
  webViewProps: {
    type: "game",
    bounces: false,
    pullToRefreshEnabled: false,
    overScrollMode: "never",
    allowsInlineMediaPlayback: true
  }
});

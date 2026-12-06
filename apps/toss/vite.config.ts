import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import {
  resolveTossBuildContract,
  transformTossDevIndexHtml
} from "./toss-build-contract.mjs";

const appRoot = fileURLToPath(new URL(".", import.meta.url));
const workspaceRoot = resolve(appRoot, "../..");
const contract = resolveTossBuildContract();

export default defineConfig({
  root: appRoot,
  publicDir: resolve(workspaceRoot, "public"),
  plugins: [
    {
      name: "donggrol-toss-dev-config-build-blocker",
      apply: "build",
      configResolved() {
        throw new Error(
          "toss_vite_config_is_dev_only_use_guarded_build_mjs_with_fresh_f_staging"
        );
      }
    },
    {
      name: "donggrol-toss-dev-part-entry",
      transformIndexHtml: {
        order: "pre",
        handler(html, context) {
          return transformTossDevIndexHtml(html, context.originalUrl ?? "");
        }
      }
    },
    react()
  ],
  define: {
    "import.meta.env.VITE_TOSS_AD_MODE": JSON.stringify(contract.adMode),
    "import.meta.env.VITE_TOSS_BANNER_AD_GROUP_ID": JSON.stringify(contract.adGroupId),
    "import.meta.env.VITE_TOSS_ACCESS_MANIFEST_SCHEMA": JSON.stringify(contract.schema),
    "import.meta.env.VITE_TOSS_RELEASE_PARTS": JSON.stringify(contract.releasedParts.join(","))
  },
  server: {
    port: 5177,
    fs: {
      allow: [workspaceRoot]
    }
  }
});

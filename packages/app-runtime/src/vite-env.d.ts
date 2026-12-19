/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PART_ID?: string;
  readonly VITE_APP_ID?: string;
  readonly VITE_SAVE_SLOT?: string;
  readonly VITE_PUBLIC_ASSET_BASE_URL?: string;
  readonly VITE_PUBLIC_DOMAIN_ROOT?: string;
  readonly VITE_PART1_ASSET_DELIVERY?: "same-origin-pages" | "";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

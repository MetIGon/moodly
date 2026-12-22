/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_CRISIS_PHONE?: string;
  readonly VITE_ENABLE_SW?: string;
  readonly VITE_DEV_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

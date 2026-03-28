/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_EYE_WS_URL?: string;
  readonly VITE_RELATIVE_PHONE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

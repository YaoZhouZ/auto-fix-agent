/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_MOCK_AGENT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

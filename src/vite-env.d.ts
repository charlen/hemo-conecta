/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional full backend URL for development; empty → same-origin `/api/` (nginx proxy). */
  readonly VITE_API_BASE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

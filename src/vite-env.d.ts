/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional full backend URL for development; empty → same-origin `/api/` (nginx proxy). */
  readonly VITE_API_BASE?: string
  /** Conversion counter (Titan #817): on unless "false"/"0"/"off". */
  readonly VITE_METRICS_ENABLED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

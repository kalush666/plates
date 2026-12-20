import { defineConfig } from 'vitest/config'

// Pure logic only, run in Node (WebCrypto is global in Node 22). The Durable Object glue is not unit-tested.
export default defineConfig({ test: { include: ['src/**/*.test.ts'], environment: 'node' } })

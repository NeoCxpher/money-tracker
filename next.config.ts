import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  // The README opens the app at this address. Without this, live reload is refused there.
  allowedDevOrigins: ['127.0.0.1'],
}

export default config

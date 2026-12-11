/** @type {import('next').NextConfig} */
const nextConfig = {
  // Emit a self-contained server (.next/standalone) for the small Docker image (FLEET-APP B1).
  output: 'standalone',
  poweredByHeader: false,
  serverExternalPackages: ['sanitize-html'],
};
export default nextConfig;

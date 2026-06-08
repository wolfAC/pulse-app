/** @type {import('next').NextConfig} */
const nextConfig: import("next").NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: false,
  },
  turbopack: {},
};
module.exports = {
  allowedDevOrigins: ["192.168.0.238", "192.168.1.42"],
};

export default nextConfig;

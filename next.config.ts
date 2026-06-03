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
  allowedDevOrigins: ["192.168.0.238"],
};

export default nextConfig;


import type { NextConfig } from "next";
import { BASE_PATH } from "./src/lib/basePath";

const nextConfig: NextConfig = {
  output: "export",
  basePath: BASE_PATH,
  trailingSlash: true,

  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      // Inventaire Auto HM
      {
        protocol: "https",
        hostname: "dealercdn.adws.ca",
      },
      {
        protocol: "https",
        hostname: "**.adws.ca",
      },
      {
        protocol: "https",
        hostname: "dealercdn.s3.ca-central-1.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "**.amazonaws.com",
      },
      // Inventaire Alix Toyota
      {
        protocol: "https",
        hostname: "imagescdn.d2cmedia.ca",
      },
      // Inventaire Courtier Auto Laval
      {
        protocol: "https",
        hostname: "prod.pictures.autoscout24.net",
      },
    ],
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

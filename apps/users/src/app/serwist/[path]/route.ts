import { createSerwistRoute } from "@serwist/turbopack";

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: "src/app/sw.ts",
    additionalPrecacheEntries: [
      { url: "/~offline", revision: "dp-offline-1" },
      { url: "/", revision: "dp-home-1" },
      { url: "/auth", revision: "dp-auth-1" },
    ],
    useNativeEsbuild: true,
  });

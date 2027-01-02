// PostCSS runs Tailwind only for the webpack build (the Cloudflare Worker, ERA_TARGET=cloudflare). The default
// Turbopack build already processes CSS with @tailwindcss/turbopack (next.config.ts), so it gets no plugins here.
const config = {
  plugins: process.env.ERA_TARGET === "cloudflare" ? { "@tailwindcss/postcss": {} } : {},
};

export default config;

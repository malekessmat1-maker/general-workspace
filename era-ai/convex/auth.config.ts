/** Convex Auth issues the JWTs this deployment accepts (CONVEX_SITE_URL is set by Convex itself). */
const authConfig = {
  providers: [
    {
      domain: process.env.CONVEX_SITE_URL,
      applicationID: "convex",
    },
  ],
};

export default authConfig;

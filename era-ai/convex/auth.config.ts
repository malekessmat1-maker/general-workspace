/** Convex Auth issues the JWTs this deployment accepts (CONVEX_SITE_URL is set by Convex itself). */
export default {
  providers: [
    {
      domain: process.env.CONVEX_SITE_URL,
      applicationID: "convex",
    },
  ],
};

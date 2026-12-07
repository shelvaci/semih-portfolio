import { getStore } from "@netlify/blobs";
import { getUser, login, logout } from "@netlify/identity";
import { createBlogHandlers } from "./handlers.mjs";

export const blogHandlers = createBlogHandlers({
  identity: { getUser, login, logout },
  openStore: () => getStore("portfolio-blog", { consistency: "strong" }),
  getAdminUserId: () => process.env.BLOG_ADMIN_USER_ID,
  canWrite: (context) => context?.deploy?.context === "production" && context.deploy.published === true,
});

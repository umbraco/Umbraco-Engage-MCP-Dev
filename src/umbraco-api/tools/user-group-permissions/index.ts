import { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import tool1 from "./post/post-permissions-user-group.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "user-group-permissions",
    displayName: "User Group Permissions",
    description: "Umbraco Engage User Group Permissions tools",
  },
  tools: () => [tool1],
};

export default collection;

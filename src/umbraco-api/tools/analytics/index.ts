import { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import tool0 from "./get/get-analytics-distinct.js";
import tool1 from "./post/post-analytics-query.js";
import tool2 from "./post/post-analytics-rendered-segments.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "analytics",
    displayName: "Analytics",
    description: "Umbraco Engage Analytics tools",
  },
  tools: () => [tool0, tool1, tool2],
};

export default collection;

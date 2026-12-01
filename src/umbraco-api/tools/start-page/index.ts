import { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import tool0 from "./get/get-start-page-setup-status.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "start-page",
    displayName: "Start Page",
    description: "Umbraco Engage Start Page tools",
  },
  tools: () => [tool0],
};

export default collection;

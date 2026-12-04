import { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
// get-ab-test-preview-url (GET /ab-test/preview-url) is no longer offered:
// Engage 17.5 removed the endpoint in favour of POST /preview/start and
// /preview/end with a variant's previewSegment; Engage 17.6.0 then removed
// those too (heatmap preview moved to /heatmaps/start and /heatmaps/end).
import tool0 from "./delete/delete-ab-test.js";
import tool1 from "./get/get-ab-test.js";
import tool2 from "./post/post-ab-test.js";
import tool3 from "./get/get-ab-test-all.js";
import tool4 from "./get/get-ab-test-empty.js";
import tool5 from "./get/get-ab-test-page.js";
import tool7 from "./post/post-ab-test-runtime-indication.js";
import tool8 from "./post/post-ab-test-segment.js";
import tool9 from "./post/post-ab-test-variant-details.js";
import tool10 from "./get/get-ab-test-view-model.js";
import tool11 from "./post/post-ab-test-start.js";
import tool12 from "./post/post-ab-test-stop.js";
import tool13 from "./post/post-ab-test-archive.js";
import tool14 from "./post/post-ab-test-end.js";
import tool15 from "./post/post-ab-test-unschedule.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "ab-test",
    displayName: "Ab Test",
    description: "Umbraco Engage Ab Test tools",
  },
  tools: () => [tool0, tool1, tool2, tool3, tool4, tool5, tool7, tool8, tool9, tool10, tool11, tool12, tool13, tool14, tool15],
};

export default collection;

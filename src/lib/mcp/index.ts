import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listBakeriesTool from "./tools/list-bakeries";
import listBreadProductsTool from "./tools/list-bread-products";
import listMyOrdersTool from "./tools/list-my-orders";
import getOrderStatusTool from "./tools/get-order-status";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "khobzak-mcp",
  title: "Khobzak",
  version: "0.1.0",
  instructions:
    "Tools for the Khobzak bakery delivery app. Browse approved bakeries and their bread products, and read the signed-in customer's orders and their current status. All data access runs as the signed-in user under Supabase RLS.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listBakeriesTool, listBreadProductsTool, listMyOrdersTool, getOrderStatusTool],
});
import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),
  route("logout", "routes/logout.tsx"),
  layout("routes/admin/layout.tsx", [
    index("routes/admin/dashboard.tsx"),
    route("users", "routes/admin/users.tsx"),
    route("channels", "routes/admin/channels.tsx"),
    route("channels/:channelId", "routes/admin/channel-detail.tsx"),
    route("sources", "routes/admin/sources.tsx"),
    route("sources/:sourceId", "routes/admin/source-detail.tsx"),
  ]),
] satisfies RouteConfig;

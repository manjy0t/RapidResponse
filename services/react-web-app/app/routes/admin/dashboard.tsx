import { Link } from "react-router";
import type { Route } from "./+types/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { apiFetch } from "~/lib/api";
import { requireUserId } from "~/lib/session";

export async function loader({ request }: Route.LoaderArgs) {
  const userId = requireUserId(request);
  if (!userId) return { userCount: 0, channelCount: 0, sourceCount: 0 };
  const [users, channels, sources] = await Promise.all([
    apiFetch<unknown[]>("/api/users"),
    apiFetch<unknown[]>("/api/channels", { userId }),
    apiFetch<unknown[]>("/api/sources", { userId }),
  ]);
  return { userCount: users.length, channelCount: channels.length, sourceCount: sources.length };
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { userCount, channelCount, sourceCount } = loaderData;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link to="/users">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Users
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold">{userCount}</p>
            </CardContent>
          </Card>
        </Link>
        <Link to="/channels">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Channels
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold">{channelCount}</p>
            </CardContent>
          </Card>
        </Link>
        <Link to="/sources">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Sources
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold">{sourceCount}</p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}

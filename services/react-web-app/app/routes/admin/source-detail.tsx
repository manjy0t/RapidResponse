import { Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/source-detail";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { apiFetch } from "~/lib/api";
import { requireUserId } from "~/lib/session";
import { toast } from "sonner";

interface Source {
  id: string;
  title: string;
  content: string;
  locked_by: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface User {
  id: string;
  name: string;
}

interface Channel {
  id: string;
  name: string;
}

interface SourceChannel {
  id: string;
  source_id: string;
  channel_id: string;
}

export async function loader({ params, request }: Route.LoaderArgs) {
  const userId = requireUserId(request);
  if (!userId) {
    return { source: { id: "", title: "", content: "", locked_by: null, created_by: "", created_at: "", updated_at: "" } as Source, sourceChannels: [] as SourceChannel[], channels: [] as Channel[], users: [] as User[], userId };
  }
  const sourceId = params.sourceId;
  const [source, sourceChannels, channels, users] = await Promise.all([
    apiFetch<Source>(`/api/sources/${sourceId}`, { userId }),
    apiFetch<SourceChannel[]>(`/api/sources/${sourceId}/channels`, { userId }),
    apiFetch<Channel[]>("/api/channels", { userId }),
    apiFetch<User[]>("/api/users"),
  ]);

  return { source, sourceChannels, channels, users, userId };
}

export async function action({ request, params }: Route.ActionArgs) {
  const userId = requireUserId(request);
  if (!userId) return { ok: false };
  const formData = await request.formData();
  const intent = formData.get("intent");
  const sourceId = params.sourceId;

  if (intent === "update") {
    await apiFetch(`/api/sources/${sourceId}`, {
      userId,
      method: "PUT",
      body: JSON.stringify({
        title: formData.get("title"),
        content: formData.get("content"),
      }),
    });
    return { ok: true };
  }

  if (intent === "lock") {
    await apiFetch(`/api/sources/${sourceId}/lock`, {
      userId,
      method: "POST",
    });
    return { ok: true };
  }

  if (intent === "unlock") {
    await apiFetch(`/api/sources/${sourceId}/unlock`, {
      userId,
      method: "POST",
    });
    return { ok: true };
  }

  if (intent === "share") {
    await apiFetch(`/api/sources/${sourceId}/share`, {
      userId,
      method: "POST",
      body: JSON.stringify({ channel_id: formData.get("channel_id") }),
    });
    return { ok: true };
  }

  if (intent === "unshare") {
    await apiFetch(
      `/api/sources/${sourceId}/share/${formData.get("channel_id")}`,
      { userId, method: "DELETE" }
    );
    return { ok: true };
  }

  return { ok: false };
}

export default function SourceDetail({ loaderData }: Route.ComponentProps) {
  const { source, sourceChannels, channels, users } = loaderData;
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const usersMap = Object.fromEntries(users.map((u) => [u.id, u.name]));
  const channelsMap = Object.fromEntries(channels.map((c) => [c.id, c.name]));
  const sharedChannelIds = new Set(sourceChannels.map((sc) => sc.channel_id));
  const unsharedChannels = channels.filter((c) => !sharedChannelIds.has(c.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/sources">
          <Button variant="ghost" size="sm">
            &larr; Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">{source.title}</h1>
        {source.locked_by ? (
          <Badge variant="destructive">
            Locked by {usersMap[source.locked_by] || source.locked_by}
          </Badge>
        ) : (
          <Badge variant="secondary">Unlocked</Badge>
        )}
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-6 text-sm">
            <div>
              <span className="text-muted-foreground">Created by:</span>{" "}
              {usersMap[source.created_by] || source.created_by}
            </div>
            <div>
              <span className="text-muted-foreground">Created:</span>{" "}
              {new Date(source.created_at).toLocaleDateString()}
            </div>
            <div>
              <span className="text-muted-foreground">Updated:</span>{" "}
              {new Date(source.updated_at).toLocaleString()}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lock / Unlock */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lock Management</CardTitle>
        </CardHeader>
        <CardContent>
          {source.locked_by ? (
            <Form
              method="post"
              className="flex gap-3 items-end"
              onSubmit={() => toast.success("Source unlocked")}
            >
              <input type="hidden" name="intent" value="unlock" />
              <Button type="submit" variant="outline" disabled={isSubmitting}>
                Unlock
              </Button>
            </Form>
          ) : (
            <Form
              method="post"
              className="flex gap-3 items-end"
              onSubmit={() => toast.success("Source locked")}
            >
              <input type="hidden" name="intent" value="lock" />
              <Button type="submit" disabled={isSubmitting}>
                Lock
              </Button>
            </Form>
          )}
        </CardContent>
      </Card>

      {/* Edit Content */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Edit Source</CardTitle>
        </CardHeader>
        <CardContent>
          <Form
            method="post"
            className="space-y-4"
            onSubmit={() => toast.success("Source updated")}
          >
            <input type="hidden" name="intent" value="update" />
            <Input name="title" defaultValue={source.title} placeholder="Title" required />
            <Textarea
              name="content"
              defaultValue={source.content}
              placeholder="Content"
              rows={10}
            />
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </Form>
        </CardContent>
      </Card>

      {/* Share in Channel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Shared Channels</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {unsharedChannels.length > 0 && (
            <Form
              method="post"
              className="flex gap-3 items-end"
              onSubmit={() => toast.success("Source shared in channel")}
            >
              <input type="hidden" name="intent" value="share" />
              <Select name="channel_id" required>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select channel..." />
                </SelectTrigger>
                <SelectContent>
                  {unsharedChannels.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" disabled={isSubmitting}>
                Share
              </Button>
            </Form>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Channel</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sourceChannels.map((sc) => (
                <TableRow key={sc.id}>
                  <TableCell className="font-medium">
                    {channelsMap[sc.channel_id] || sc.channel_id}
                  </TableCell>
                  <TableCell>
                    <Form method="post">
                      <input type="hidden" name="intent" value="unshare" />
                      <input
                        type="hidden"
                        name="channel_id"
                        value={sc.channel_id}
                      />
                      <Button
                        type="submit"
                        variant="destructive"
                        size="sm"
                        onClick={() => toast.success("Source unshared")}
                      >
                        Unshare
                      </Button>
                    </Form>
                  </TableCell>
                </TableRow>
              ))}
              {sourceChannels.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={2}
                    className="text-center text-muted-foreground"
                  >
                    Not shared in any channels
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

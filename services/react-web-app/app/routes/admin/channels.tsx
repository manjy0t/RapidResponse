import { useState } from "react";
import { Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/channels";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Badge } from "~/components/ui/badge";
import { Checkbox } from "~/components/ui/checkbox";
import { Label } from "~/components/ui/label";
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

interface User {
  id: string;
  name: string;
}

interface Channel {
  id: string;
  name: string;
  description: string;
  created_by: string;
  created_at: string;
  workspace_id: string;
  is_dm: boolean;
  is_private: boolean;
  topic: string;
}

export async function loader({ request }: Route.LoaderArgs) {
  const userId = requireUserId(request);
  if (!userId) return { channels: [] as Channel[], users: [] as User[] };
  const [channels, users] = await Promise.all([
    apiFetch<Channel[]>("/api/channels", { userId }),
    apiFetch<User[]>("/api/users"),
  ]);
  return { channels, users };
}

export async function action({ request }: Route.ActionArgs) {
  const userId = requireUserId(request);
  if (!userId) return { ok: false };
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "create") {
    await apiFetch("/api/channels", {
      userId,
      method: "POST",
      body: JSON.stringify({
        name: formData.get("name"),
        description: formData.get("description"),
        is_dm: formData.get("is_dm") === "on",
        is_private: formData.get("is_private") === "on",
        topic: formData.get("topic") || "",
      }),
    });
    return { ok: true };
  }

  if (intent === "delete") {
    await apiFetch(`/api/channels/${formData.get("channelId")}`, {
      userId,
      method: "DELETE",
    });
    return { ok: true };
  }

  return { ok: false };
}

export default function Channels({ loaderData }: Route.ComponentProps) {
  const { channels, users } = loaderData;
  const navigation = useNavigation();
  const [open, setOpen] = useState(false);

  const isSubmitting = navigation.state === "submitting";
  const usersMap = Object.fromEntries(users.map((u) => [u.id, u.name]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Channels</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>Create Channel</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Channel</DialogTitle>
            </DialogHeader>
            <Form
              method="post"
              className="space-y-4"
              onSubmit={() => {
                setTimeout(() => setOpen(false), 100);
                toast.success("Channel created");
              }}
            >
              <input type="hidden" name="intent" value="create" />
              <Input name="name" placeholder="Channel name" required />
              <Textarea name="description" placeholder="Description" />
              <Input name="topic" placeholder="Topic" />
              <div className="flex gap-6">
                <div className="flex items-center gap-2">
                  <Checkbox id="is_dm" name="is_dm" />
                  <Label htmlFor="is_dm">Direct Message</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox id="is_private" name="is_private" />
                  <Label htmlFor="is_private">Private</Label>
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create"}
              </Button>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Channels</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Created By</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="w-36">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channels.map((ch) => (
                <TableRow key={ch.id}>
                  <TableCell className="font-medium">{ch.name}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {ch.is_dm && <Badge variant="outline">DM</Badge>}
                      {ch.is_private && (
                        <Badge variant="secondary">Private</Badge>
                      )}
                      {!ch.is_dm && !ch.is_private && (
                        <span className="text-muted-foreground text-sm">
                          Public
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{ch.description}</TableCell>
                  <TableCell>{usersMap[ch.created_by] || ch.created_by}</TableCell>
                  <TableCell>
                    {new Date(ch.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Link to={`/channels/${ch.id}`}>
                        <Button variant="outline" size="sm">
                          View
                        </Button>
                      </Link>
                      <Form method="post">
                        <input type="hidden" name="intent" value="delete" />
                        <input type="hidden" name="channelId" value={ch.id} />
                        <Button
                          type="submit"
                          variant="destructive"
                          size="sm"
                          onClick={() => toast.success("Channel deleted")}
                        >
                          Delete
                        </Button>
                      </Form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {channels.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center text-muted-foreground"
                  >
                    No channels yet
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

import { useState } from "react";
import { Form, Link, useFetcher, useNavigation } from "react-router";
import type { Route } from "./+types/sources";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { Badge } from "~/components/ui/badge";
import { apiFetch } from "~/lib/api";
import { requireUserId } from "~/lib/session";
import { toast } from "sonner";

interface User {
  id: string;
  name: string;
}

interface Source {
  id: string;
  title: string;
  content: string;
  locked_by: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export async function loader({ request }: Route.LoaderArgs) {
  const userId = requireUserId(request);
  if (!userId) return { sources: [] as Source[], users: [] as User[], userId };
  const [sources, users] = await Promise.all([
    apiFetch<Source[]>("/api/sources", { userId }),
    apiFetch<User[]>("/api/users"),
  ]);
  return { sources, users, userId };
}

export async function action({ request }: Route.ActionArgs) {
  const userId = requireUserId(request);
  if (!userId) return { ok: false };
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "create") {
    await apiFetch("/api/sources", {
      userId,
      method: "POST",
      body: JSON.stringify({
        title: formData.get("title"),
        content: formData.get("content"),
      }),
    });
    return { ok: true };
  }

  if (intent === "delete") {
    await apiFetch(`/api/sources/${formData.get("sourceId")}`, {
      userId,
      method: "DELETE",
    });
    return { ok: true };
  }

  if (intent === "search") {
    const q = formData.get("q") as string;
    const results = await apiFetch<{ id: string; title: string; snippet: string }[]>(
      `/api/sources/search?q=${encodeURIComponent(q)}`,
      { userId }
    );
    return { searchResults: results };
  }

  return { ok: false };
}

export default function Sources({ loaderData }: Route.ComponentProps) {
  const { sources, users } = loaderData;
  const navigation = useNavigation();
  const [open, setOpen] = useState(false);

  const isSubmitting = navigation.state === "submitting";
  const usersMap = Object.fromEntries(users.map((u) => [u.id, u.name]));
  const searchFetcher = useFetcher();
  const searchResults = searchFetcher.data?.searchResults ?? [];
  const isSearching = searchFetcher.state === "submitting";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sources</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>Create Source</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Source</DialogTitle>
            </DialogHeader>
            <Form
              method="post"
              className="space-y-4"
              onSubmit={() => {
                setTimeout(() => setOpen(false), 100);
                toast.success("Source created");
              }}
            >
              <input type="hidden" name="intent" value="create" />
              <Input name="title" placeholder="Source title" required />
              <Textarea name="content" placeholder="Content" rows={6} />
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create"}
              </Button>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Search Sources</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <searchFetcher.Form method="post" className="flex gap-2">
            <input type="hidden" name="intent" value="search" />
            <Input
              name="q"
              placeholder="Search by keyword..."
              required
            />
            <Button type="submit" disabled={isSearching}>
              {isSearching ? "Searching..." : "Search"}
            </Button>
          </searchFetcher.Form>
          {searchResults.length > 0 && (
            <div className="space-y-2">
              {searchResults.map((r: { id: string; title: string; snippet: string }) => (
                <div key={r.id} className="border rounded p-3">
                  <Link to={`/sources/${r.id}`} className="font-medium text-sm text-primary hover:underline">
                    {r.title}
                  </Link>
                  <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">{r.snippet}</p>
                </div>
              ))}
            </div>
          )}
          {searchFetcher.data && searchResults.length === 0 && !isSearching && (
            <p className="text-sm text-muted-foreground">No results found</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Sources</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Created By</TableHead>
                <TableHead>Lock Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="w-36">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sources.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.title}</TableCell>
                  <TableCell>{usersMap[s.created_by] || s.created_by}</TableCell>
                  <TableCell>
                    {s.locked_by ? (
                      <Badge variant="destructive">
                        Locked by {usersMap[s.locked_by] || s.locked_by}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Unlocked</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {new Date(s.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    {new Date(s.updated_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Link to={`/sources/${s.id}`}>
                        <Button variant="outline" size="sm">
                          View
                        </Button>
                      </Link>
                      <Form method="post">
                        <input type="hidden" name="intent" value="delete" />
                        <input type="hidden" name="sourceId" value={s.id} />
                        <Button
                          type="submit"
                          variant="destructive"
                          size="sm"
                          onClick={() => toast.success("Source deleted")}
                        >
                          Delete
                        </Button>
                      </Form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {sources.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center text-muted-foreground"
                  >
                    No sources yet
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

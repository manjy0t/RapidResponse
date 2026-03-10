import { useState } from "react";
import { Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/channel-detail";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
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
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Separator } from "~/components/ui/separator";
import { apiFetch } from "~/lib/api";
import { requireUserId } from "~/lib/session";
import { toast } from "sonner";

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

interface Member {
  id: string;
  channel_id: string;
  user_id: string;
  role: string;
  joined_at: string;
}

interface Attachment {
  type: string;
  url: string;
  name: string;
  size: number;
  mime_type: string;
}

interface Message {
  id: string;
  content: string;
  channel_id: string;
  sender_id: string;
  created_at: string;
  workspace_id: string;
  parent_id: string | null;
  reactions: Record<string, string[]>;
  deleted_at: string | null;
  edited_at: string | null;
  status: string;
  client_id: string | null;
  attachments: Attachment[];
}

interface User {
  id: string;
  name: string;
}

export async function loader({ params, request }: Route.LoaderArgs) {
  const userId = requireUserId(request);
  if (!userId) {
    return { channel: { id: "", name: "", description: "", created_by: "", created_at: "", workspace_id: "", is_dm: false, is_private: false, topic: "" } as Channel, messages: [] as Message[], members: [] as Member[], users: [] as User[], userId, isAdmin: false };
  }
  const channelId = params.channelId;
  const [channels, messages, members, users] = await Promise.all([
    apiFetch<Channel[]>("/api/channels", { userId }),
    apiFetch<Message[]>(`/api/channels/${channelId}/messages`, { userId }),
    apiFetch<Member[]>(`/api/channels/${channelId}/members`, { userId }),
    apiFetch<User[]>("/api/users"),
  ]);

  const channel = channels.find((c) => c.id === channelId);
  if (!channel) {
    throw new Response("Channel not found", { status: 404 });
  }

  const currentMembership = members.find((m) => m.user_id === userId);
  const isAdmin = currentMembership?.role === "admin";

  return { channel, messages, members, users, userId, isAdmin };
}

export async function action({ request, params }: Route.ActionArgs) {
  const userId = requireUserId(request);
  if (!userId) return { ok: false };
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "add-member") {
    await apiFetch("/api/memberships", {
      userId,
      method: "POST",
      body: JSON.stringify({
        channel_id: params.channelId,
        user_id: formData.get("user_id"),
        role: formData.get("role"),
      }),
    });
    return { ok: true };
  }

  if (intent === "remove-member") {
    await apiFetch(`/api/memberships/${formData.get("membershipId")}`, {
      userId,
      method: "DELETE",
    });
    return { ok: true };
  }

  if (intent === "send-message") {
    await apiFetch("/api/messages", {
      userId,
      method: "POST",
      body: JSON.stringify({
        channel_id: params.channelId,
        content: formData.get("content"),
        workspace_id: formData.get("workspace_id") || "",
      }),
    });
    return { ok: true };
  }

  if (intent === "edit-message") {
    await apiFetch(`/api/messages/${formData.get("messageId")}`, {
      userId,
      method: "PUT",
      body: JSON.stringify({
        content: formData.get("content"),
      }),
    });
    return { ok: true };
  }

  if (intent === "delete-message") {
    await apiFetch(`/api/messages/${formData.get("messageId")}`, {
      userId,
      method: "DELETE",
    });
    return { ok: true };
  }

  if (intent === "add-reaction") {
    await apiFetch(
      `/api/messages/${formData.get("messageId")}/reactions`,
      {
        userId,
        method: "POST",
        body: JSON.stringify({
          reaction: formData.get("reaction"),
        }),
      }
    );
    return { ok: true };
  }

  return { ok: false };
}

export default function ChannelDetail({ loaderData }: Route.ComponentProps) {
  const { channel, messages, members, users, isAdmin } = loaderData;
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [reactionMessageId, setReactionMessageId] = useState<string | null>(null);

  const usersMap = Object.fromEntries(users.map((u) => [u.id, u.name]));
  const memberUserIds = new Set(members.map((m) => m.user_id));
  const nonMembers = users.filter((u) => !memberUserIds.has(u.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/channels">
          <Button variant="ghost" size="sm">
            &larr; Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">{channel.name}</h1>
        {channel.is_dm && <Badge variant="outline">DM</Badge>}
        {channel.is_private && <Badge variant="secondary">Private</Badge>}
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-6 text-sm flex-wrap">
            <div>
              <span className="text-muted-foreground">Description:</span>{" "}
              {channel.description || "—"}
            </div>
            {channel.topic && (
              <div>
                <span className="text-muted-foreground">Topic:</span>{" "}
                {channel.topic}
              </div>
            )}
            <div>
              <span className="text-muted-foreground">Created by:</span>{" "}
              {usersMap[channel.created_by] || channel.created_by}
            </div>
            <div>
              <span className="text-muted-foreground">Created:</span>{" "}
              {new Date(channel.created_at).toLocaleDateString()}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="members">
        <TabsList>
          <TabsTrigger value="members">
            Members ({members.length})
          </TabsTrigger>
          <TabsTrigger value="messages">
            Messages ({messages.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Member</CardTitle>
            </CardHeader>
            <CardContent>
              {nonMembers.length > 0 ? (
                <Form
                  method="post"
                  className="flex gap-3 items-end"
                  onSubmit={() => toast.success("Member added")}
                >
                  <input type="hidden" name="intent" value="add-member" />
                  <Select name="user_id" required>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Select user" />
                    </SelectTrigger>
                    <SelectContent>
                      {nonMembers.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select name="role" defaultValue="member">
                    <SelectTrigger className="w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button type="submit" disabled={isSubmitting}>
                    Add
                  </Button>
                </Form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  All users are already members
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="w-24">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">
                        {usersMap[m.user_id] || m.user_id}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{m.role}</Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(m.joined_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Form method="post">
                          <input
                            type="hidden"
                            name="intent"
                            value="remove-member"
                          />
                          <input
                            type="hidden"
                            name="membershipId"
                            value={m.id}
                          />
                          <Button
                            type="submit"
                            variant="destructive"
                            size="sm"
                            onClick={() => toast.success("Member removed")}
                          >
                            Remove
                          </Button>
                        </Form>
                      </TableCell>
                    </TableRow>
                  ))}
                  {members.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="text-center text-muted-foreground"
                      >
                        No members yet
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="messages" className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <ScrollArea className="h-96 pr-4">
                {messages.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">
                    No messages yet
                  </p>
                )}
                {messages.map((msg, i) => (
                  <div key={msg.id}>
                    <div className="py-3">
                      {msg.deleted_at ? (
                        <p className="text-sm text-muted-foreground italic">
                          [deleted]
                        </p>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm">
                              {usersMap[msg.sender_id] || msg.sender_id}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(msg.created_at).toLocaleString()}
                            </span>
                            {msg.edited_at && (
                              <span className="text-xs text-muted-foreground italic">
                                (edited)
                              </span>
                            )}
                            {msg.parent_id && (
                              <Badge variant="outline" className="text-xs">
                                thread reply
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm">{msg.content}</p>

                          {/* Reactions */}
                          {msg.reactions &&
                            Object.keys(msg.reactions).length > 0 && (
                              <div className="flex gap-1 mt-1">
                                {Object.entries(msg.reactions).map(
                                  ([reaction, userIds]) => (
                                    <Badge
                                      key={reaction}
                                      variant="outline"
                                      className="text-xs"
                                    >
                                      {reaction} {userIds.length}
                                    </Badge>
                                  )
                                )}
                              </div>
                            )}

                          {/* Attachments */}
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex gap-2 mt-1">
                              {msg.attachments.map((att, j) => (
                                <Badge
                                  key={j}
                                  variant="secondary"
                                  className="text-xs"
                                >
                                  {att.name || att.type}
                                </Badge>
                              ))}
                            </div>
                          )}

                          {/* Message actions */}
                          <div className="flex gap-1 mt-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs"
                              onClick={() =>
                                setEditingMessageId(
                                  editingMessageId === msg.id ? null : msg.id
                                )
                              }
                            >
                              Edit
                            </Button>
                            {isAdmin && (
                              <Form method="post" className="inline">
                                <input type="hidden" name="intent" value="delete-message" />
                                <input type="hidden" name="messageId" value={msg.id} />
                                <Button
                                  type="submit"
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 text-xs text-destructive"
                                  onClick={() => toast.success("Message deleted")}
                                >
                                  Delete
                                </Button>
                              </Form>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs"
                              onClick={() =>
                                setReactionMessageId(
                                  reactionMessageId === msg.id ? null : msg.id
                                )
                              }
                            >
                              React
                            </Button>
                          </div>

                          {/* Inline edit form */}
                          {editingMessageId === msg.id && (
                            <Form
                              method="post"
                              className="flex gap-2 mt-2"
                              onSubmit={() => {
                                setEditingMessageId(null);
                                toast.success("Message edited");
                              }}
                            >
                              <input type="hidden" name="intent" value="edit-message" />
                              <input type="hidden" name="messageId" value={msg.id} />
                              <input type="hidden" name="sender_id" value={msg.sender_id} />
                              <Input
                                name="content"
                                defaultValue={msg.content}
                                className="flex-1"
                              />
                              <Button type="submit" size="sm">
                                Save
                              </Button>
                            </Form>
                          )}

                          {/* Inline reaction picker */}
                          {reactionMessageId === msg.id && (
                            <div className="flex gap-1 mt-2 flex-wrap">
                              {["👍", "👎", "❤️", "😂", "🎉", "😮", "😢", "🔥"].map((emoji) => (
                                <Form
                                  key={emoji}
                                  method="post"
                                  className="inline"
                                  onSubmit={() => {
                                    setReactionMessageId(null);
                                    toast.success("Reaction added");
                                  }}
                                >
                                  <input type="hidden" name="intent" value="add-reaction" />
                                  <input type="hidden" name="messageId" value={msg.id} />
                                  <input type="hidden" name="reaction" value={emoji} />
                                  <Button
                                    type="submit"
                                    variant="outline"
                                    size="sm"
                                    className="h-8 w-8 p-0 text-lg"
                                  >
                                    {emoji}
                                  </Button>
                                </Form>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                    {i < messages.length - 1 && <Separator />}
                  </div>
                ))}
              </ScrollArea>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Send Message</CardTitle>
            </CardHeader>
            <CardContent>
              <Form
                method="post"
                className="space-y-3"
                onSubmit={() => toast.success("Message sent")}
              >
                <input type="hidden" name="intent" value="send-message" />
                <input
                  type="hidden"
                  name="workspace_id"
                  value={channel.workspace_id || ""}
                />
                <Textarea
                  name="content"
                  placeholder="Type a message..."
                  required
                />
                <Button type="submit" disabled={isSubmitting}>
                  Send
                </Button>
              </Form>
            </CardContent>
          </Card>

        </TabsContent>
      </Tabs>
    </div>
  );
}

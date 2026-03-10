import { useState } from "react";
import { Form, redirect, useActionData } from "react-router";
import type { Route } from "./+types/login";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { apiFetch } from "~/lib/api";
import { getUserId, setUserIdCookie } from "~/lib/session";

export async function loader({ request }: Route.LoaderArgs) {
  const userId = getUserId(request);
  if (userId) return redirect("/");
  return {};
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (intent === "login") {
    try {
      const user = await apiFetch<{ id: string }>("/api/users/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      return redirect("/", {
        headers: { "Set-Cookie": setUserIdCookie(user.id) },
      });
    } catch {
      return { error: "Invalid email or password" };
    }
  }

  if (intent === "signup") {
    const name = formData.get("name") as string;
    try {
      const user = await apiFetch<{ id: string }>("/api/users/signup", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      return redirect("/", {
        headers: { "Set-Cookie": setUserIdCookie(user.id) },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Signup failed";
      return { error: msg.includes("409") ? "Email already taken" : msg };
    }
  }

  return { error: "Unknown action" };
}

export default function Login() {
  const actionData = useActionData<typeof action>();
  const [mode, setMode] = useState<"login" | "signup">("login");

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Crisis Management</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            {mode === "login" ? "Log in to continue" : "Create an account"}
          </p>
        </CardHeader>
        <CardContent>
          <Form method="post" className="space-y-4">
            <input type="hidden" name="intent" value={mode} />
            {mode === "signup" && (
              <Input name="name" placeholder="Name" required />
            )}
            <Input name="email" type="email" placeholder="Email" required />
            <Input name="password" type="password" placeholder="Password" required />
            {actionData?.error && (
              <p className="text-sm text-destructive">{actionData.error}</p>
            )}
            <Button type="submit" className="w-full">
              {mode === "login" ? "Log In" : "Sign Up"}
            </Button>
          </Form>
          <Button
            variant="link"
            className="w-full mt-2"
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
          >
            {mode === "login"
              ? "Don't have an account? Sign up"
              : "Already have an account? Log in"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

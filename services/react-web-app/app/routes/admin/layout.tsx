import { NavLink, Outlet, redirect, useNavigate } from "react-router";
import type { Route } from "./+types/layout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Toaster } from "~/components/ui/sonner";
import { apiFetch } from "~/lib/api";
import { getUserId, setUserIdCookie } from "~/lib/session";

interface User {
  id: string;
  name: string;
  email: string;
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const switchUser = url.searchParams.get("switchUser");

  // Handle user switch via query param
  if (switchUser) {
    const dest = url.pathname === "/" ? "/" : url.pathname;
    return redirect(dest, {
      headers: { "Set-Cookie": setUserIdCookie(switchUser) },
    });
  }

  const users = await apiFetch<User[]>("/api/users");
  const userId = getUserId(request);
  const currentUser = userId ? users.find((u) => u.id === userId) ?? null : null;

  // Auto-select first user if none selected
  if (!currentUser && users.length > 0) {
    return redirect("/", {
      headers: { "Set-Cookie": setUserIdCookie(users[0].id) },
    });
  }

  return { currentUser, users };
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const { currentUser, users } = loaderData;
  const navigate = useNavigate();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-md text-sm font-medium transition-colors ${
      isActive
        ? "bg-primary text-primary-foreground"
        : "text-muted-foreground hover:text-foreground hover:bg-muted"
    }`;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <nav className="border-b bg-white dark:bg-gray-950 px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center gap-1">
          <span className="font-bold text-lg mr-6">Admin Panel</span>
          <NavLink to="/" end className={linkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/users" className={linkClass}>
            Users
          </NavLink>
          <NavLink to="/channels" className={linkClass}>
            Channels
          </NavLink>
          <NavLink to="/sources" className={linkClass}>
            Sources
          </NavLink>
          {currentUser && (
            <div className="ml-auto">
              <Select
                defaultValue={currentUser.id}
                onValueChange={(value) => {
                  navigate(`/?switchUser=${value}`);
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </nav>
      <main className="max-w-6xl mx-auto p-6">
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}

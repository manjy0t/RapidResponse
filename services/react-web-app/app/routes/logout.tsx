import { redirect } from "react-router";
import type { Route } from "./+types/logout";
import { clearUserIdCookie } from "~/lib/session";

export async function loader() {
  return redirect("/login", {
    headers: {
      "Set-Cookie": clearUserIdCookie(),
    },
  });
}

import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "登入 · 絵日和" };

export default function LoginPage() {
  return (
    <main className="workspace">
      <LoginForm />
    </main>
  );
}

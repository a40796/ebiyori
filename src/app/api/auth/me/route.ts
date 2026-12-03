import { currentUser, publicUser, unauthorized } from "@/lib/auth";

export async function GET(req: Request) {
  const u = await currentUser(req);
  return u ? Response.json(publicUser(u)) : unauthorized("登入已過期，請重新登入");
}

// 把還沒有擁有者的舊作品指派給某個帳號
// 用法：npm run claim -- you@example.com
import pg from "pg";

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email) {
  console.error("用法：npm run claim -- <email>");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const { rows } = await client.query("select id, name from users where email = $1", [email]);
  if (!rows[0]) {
    console.error(`找不到 ${email}，請先在網站上註冊`);
    process.exitCode = 1;
  } else {
    const r = await client.query("update documents set owner_id = $1 where owner_id is null", [rows[0].id]);
    console.log(`已把 ${r.rowCount} 個舊作品指派給 ${rows[0].name}（${email}）`);
  }
} finally {
  await client.end();
}

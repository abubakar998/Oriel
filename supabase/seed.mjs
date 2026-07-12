/**
 * Seed script — creates a few demo users, posts (public + private), comments,
 * replies and likes so the feed has content to show.
 *
 * Run:  npm run seed
 * (uses SUPABASE_SERVICE_ROLE_KEY; never expose that key to the browser)
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. " +
      "Run with: node --env-file=.env.local supabase/seed.mjs",
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PASSWORD = "Password123!";

const USERS = [
  { first: "Karim", last: "Saif", email: "karim@example.com" },
  { first: "Radovan", last: "Novak", email: "radovan@example.com" },
  { first: "Ayesha", last: "Khan", email: "ayesha@example.com" },
];

async function getOrCreateUser(u) {
  // createUser fails if the email already exists; fall back to lookup.
  const { data, error } = await admin.auth.admin.createUser({
    email: u.email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { first_name: u.first, last_name: u.last },
  });
  if (!error && data.user) return data.user;

  const { data: list } = await admin.auth.admin.listUsers();
  const existing = list.users.find((x) => x.email === u.email);
  if (!existing) throw error;
  return existing;
}

async function main() {
  console.log("Seeding users…");
  const users = [];
  for (const u of USERS) users.push(await getOrCreateUser(u));
  const [karim, radovan, ayesha] = users;

  console.log("Creating posts…");
  const { data: posts, error: postErr } = await admin
    .from("posts")
    .insert([
      {
        author_id: karim.id,
        content: "Just shipped my new Healthy Tracking App! 🎉",
        visibility: "public",
      },
      {
        author_id: radovan.id,
        content:
          "It is a long established fact that a reader will be distracted by readable content.",
        visibility: "public",
      },
      {
        author_id: ayesha.id,
        content: "A private note to myself — remember to review the RLS policies.",
        visibility: "private",
      },
    ])
    .select("id, author_id");
  if (postErr) throw postErr;

  const publicPost = posts[0];

  console.log("Adding comments, replies and likes…");
  const { data: comment } = await admin
    .from("comments")
    .insert({
      post_id: publicPost.id,
      author_id: radovan.id,
      content: "This looks great, congrats!",
    })
    .select("id")
    .single();

  await admin.from("comments").insert({
    post_id: publicPost.id,
    parent_comment_id: comment.id,
    author_id: ayesha.id,
    content: "Agreed — love the design.",
  });

  await admin.from("likes").insert([
    { user_id: ayesha.id, likeable_type: "post", likeable_id: publicPost.id },
    { user_id: radovan.id, likeable_type: "post", likeable_id: publicPost.id },
    { user_id: karim.id, likeable_type: "comment", likeable_id: comment.id },
  ]);

  console.log("\nDone! Demo login credentials:");
  for (const u of USERS) console.log(`  ${u.email}  /  ${PASSWORD}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

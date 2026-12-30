const { randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");
const supabase = require("../supabaseClient");

const memoryUsers = new Map();
let useMemory = !supabase;

function isMissingUsersTable(error) {
  return error && ["PGRST205", "42P01"].includes(error.code);
}

function isDemoSeedingEnabled() {
  return process.env.NODE_ENV !== "production" && process.env.ENABLE_DEMO_ACCOUNTS !== "false";
}

async function seedDemoAccounts() {
  if (!isDemoSeedingEnabled()) return;

  const demoUsers = [
    { name: "Admin User", email: "admin@student.local", password: "Admin@123", role: "admin" },
    { name: "Student User", email: "student@student.local", password: "Student@123", role: "student" },
  ];
  const rows = await Promise.all(demoUsers.map(async ({ password, ...user }) => ({
    ...user,
    email: user.email.toLowerCase(),
    password_hash: await bcrypt.hash(password, 12),
  })));

  if (useMemory) {
    for (const user of rows) {
      memoryUsers.set(user.email, { ...user, id: `memory-${user.email}` });
    }
    return;
  }

  const { error } = await supabase.from("users").upsert(rows, { onConflict: "email" });
  if (isMissingUsersTable(error)) {
    useMemory = true;
    console.warn("Supabase users table is missing; using in-memory authentication.");
    return seedDemoAccounts();
  }
  if (error) throw error;
}

async function initializeAuthStore() {
  if (!useMemory) {
    const { error } = await supabase.from("users").select("id").limit(1);
    if (isMissingUsersTable(error)) {
      useMemory = true;
      console.warn("Supabase users table is missing; using in-memory authentication.");
    } else if (error) {
      throw error;
    }
  }
  await seedDemoAccounts();
}

async function findByEmail(email) {
  if (useMemory) return memoryUsers.get(email) ?? null;

  const { data, error } = await supabase
    .from("users")
    .select("id, name, email, password_hash, role")
    .eq("email", email)
    .maybeSingle();

  if (isMissingUsersTable(error)) {
    useMemory = true;
    console.warn("Supabase users table disappeared; using in-memory authentication.");
    await seedDemoAccounts();
    return memoryUsers.get(email) ?? null;
  }
  if (error) throw error;
  return data;
}

async function insertUser(user) {
  if (useMemory) {
    if (memoryUsers.has(user.email)) {
      throw Object.assign(new Error("An account with that email already exists."), { code: "USER_EXISTS" });
    }
    const savedUser = { ...user, id: randomUUID() };
    memoryUsers.set(savedUser.email, savedUser);
    return savedUser;
  }

  const { data, error } = await supabase
    .from("users")
    .insert(user)
    .select("id, name, email, password_hash, role")
    .single();

  if (isMissingUsersTable(error)) {
    useMemory = true;
    console.warn("Supabase users table disappeared; using in-memory authentication.");
    await seedDemoAccounts();
    return insertUser(user);
  }
  if (error?.code === "23505") {
    throw Object.assign(new Error("An account with that email already exists."), { code: "USER_EXISTS" });
  }
  if (error) throw error;
  return data;
}

module.exports = { initializeAuthStore, findByEmail, insertUser };

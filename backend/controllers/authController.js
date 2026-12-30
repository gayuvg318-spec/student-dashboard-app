const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const authStore = require("../services/authStore");

function publicUser(user) {
  const name = typeof user.name === "string" && user.name.trim()
    ? user.name.trim()
    : user.email.split("@")[0];
  return { id: String(user.id), name, email: user.email, role: user.role };
}

function createToken(user) {
  return jwt.sign(
    { name: publicUser(user).name, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    {
      subject: String(user.id),
      expiresIn: "1h",
      issuer: "studenthub-api",
      audience: "studenthub",
    },
  );
}

exports.register = async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        message: "A name, valid email, and password between 8 and 72 bytes are required.",
      });
    }
    if (await authStore.findByEmail(email)) {
      return res.status(409).json({ message: "An account with that email already exists." });
    }

    const user = await authStore.insertUser({
      name,
      email,
      password_hash: await bcrypt.hash(password, 12),
      role: "student",
    });

    return res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    if (error?.code === "USER_EXISTS" || error?.code === "23505") {
      return res.status(409).json({ message: "An account with that email already exists." });
    }
    return next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const user = await authStore.findByEmail(email);

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    return res.status(200).json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
};

exports.me = (req, res) => {
  res.json({ user: req.user });
};

const jwt = require("jsonwebtoken");

function requireAuth(req, res, next) {
  const match = /^Bearer\s+(.+)$/i.exec(req.get("authorization") || "");
  if (!match) return res.status(401).json({ message: "Authentication required." });

  try {
    const claims = jwt.verify(match[1], process.env.JWT_SECRET, {
      issuer: "studenthub-api",
      audience: "studenthub",
    });

    if (
      typeof claims === "string" ||
      !claims.sub ||
      !["admin", "student"].includes(claims.role) ||
      typeof claims.email !== "string"
    ) {
      return res.status(401).json({ message: "Invalid access token." });
    }

    req.user = {
      id: claims.sub,
      name: typeof claims.name === "string" ? claims.name : claims.email.split("@")[0],
      email: claims.email,
      role: claims.role,
    };
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired access token." });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ message: "You do not have permission to do that." });
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };

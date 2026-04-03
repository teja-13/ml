import jwt from "jsonwebtoken";

export default function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.warn("[auth] Missing or invalid Authorization header", {
      path: req.originalUrl,
      method: req.method,
      hasAuthHeader: Boolean(authHeader),
    });
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id, email: payload.email };
    return next();
  } catch (error) {
    const reason =
      error?.name === "TokenExpiredError"
        ? "expired"
        : error?.name === "JsonWebTokenError"
        ? "malformed"
        : "invalid";

    console.warn("[auth] JWT verification failed", {
      path: req.originalUrl,
      method: req.method,
      reason,
      error: error?.message,
      tokenPreview: `${token?.slice(0, 12) || ""}...`,
      tokenLength: token?.length || 0,
    });

    return res.status(401).json({ message: "Invalid token" });
  }
}

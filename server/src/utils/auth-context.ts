import models from "../models";
import jwt from "jsonwebtoken";
import { ExpressContextFunctionArgument } from "@as-integrations/express5";

const authContext = async ({ req }: ExpressContextFunctionArgument) => {
  const authHeader = (req.headers as any).authorization || "";

  const token = authHeader.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : null;

  if (!token) {
    return { user: null, token: null, models };
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as any;
    const userId = Number(decoded.id || decoded.userId);

    if (!userId || isNaN(userId)) {
      return { user: null, token, models };
    }

    const user = await models.user.findByPk(userId, {
      attributes: ["id", "email", "role_id"],
      include: [
        {
          model: models.role,
          as: "role",
          attributes: ["permissions"],
        },
      ],
    });

    if (!user) {
      return { user: null, token, models };
    }

    let permissions = String(user?.role?.permissions || "")
      .split(",")
      .map((item: string) => item.trim())
      .filter(Boolean);
    return {
      token,
      models,
      user: {
        ...decoded,
        id: user.id,
        email: user.email,
        role_id: user.role_id,
        permissions,
      },
    };
  } catch (error) {
    if (error instanceof Error) {
      console.log("❌ JWT Verification Failed:", error.message);
    } else {
      console.log("❌ JWT Verification Failed:", error);
    }
    return { token, models, user: null };
  }
};

export default authContext;

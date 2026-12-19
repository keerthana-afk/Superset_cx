import express from "express";
import passport from "./passport";
import dotenv from "dotenv";

dotenv.config();
const router = express.Router();

const authCallbackHandler = (req: any, res: any, redirect: boolean) => {
  if (!req?.user?.ok) {
    const message =
      req?.authInfo?.message ||
      req?.user?.message ||
      "Authentication failed";
    return res.status(401).json({ message });
  }

  const { token, user } = req.user;
  const userData = JSON.stringify({ token, user });

  return redirect
    ? res.redirect(`${process.env.BASE_URL}/auth-success?data=${userData}`)
    : res.json({ token, user });
};

router.post(
  "/ldap",
  passport.authenticate("ldapauth", { session: false }),
  async (req, res) => await authCallbackHandler(req, res, false),
);

export default router;

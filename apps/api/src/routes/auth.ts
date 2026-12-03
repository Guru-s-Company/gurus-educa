import { Router, type Request, type Response, type NextFunction } from "express";
import { authService, AuthErrors } from "../services/auth.service";
import { requireAuth } from "../middlewares/auth";
import { validateBody } from "../middlewares/validate";
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
  type RegisterInput,
  type LoginInput,
} from "../lib/validators/auth";
import {
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
  readRefreshToken,
} from "../lib/auth-cookie";
import { generateDownloadPresignedUrl } from "../lib/storage";

const router = Router();

/**
 * Monta a resposta pública do usuário a partir do registro do Prisma.
 */
async function toPublicUser(user: {
  id: number;
  name: string;
  email: string;
  education: string | null;
  avatar: string | null;
  banner: string | null;
  isMasterAdmin: boolean;
  userRoles: { role: { code: string } }[];
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    education: user.education,
    avatar: user.avatar ? await generateDownloadPresignedUrl(user.avatar) : null,
    banner: user.banner ? await generateDownloadPresignedUrl(user.banner) : null,
    roles: user.userRoles.map((ur) => ur.role.code),
    isMasterAdmin: user.isMasterAdmin,
  };
}

/**
 * POST /auth/register
 * Registra novo usuário e abre sessão.
 * O refresh token vai para um cookie HttpOnly; o corpo devolve só o access token.
 * Body: RegisterInput
 * Response: 201 { user, accessToken }
 */
router.post(
  "/register",
  validateBody(registerSchema),
  async (req: Request<{}, {}, RegisterInput>, res: Response, next: NextFunction) => {
    try {
      const result = await authService.register(req.body);
      setRefreshTokenCookie(res, result.refreshToken);
      res.status(201).json({
        user: result.user,
        accessToken: result.accessToken,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /auth/login
 * Autentica usuário e abre sessão.
 * O refresh token vai para um cookie HttpOnly; o corpo devolve só o access token.
 * Body: LoginInput
 * Response: 200 { user, accessToken }
 */
router.post(
  "/login",
  validateBody(loginSchema),
  async (req: Request<{}, {}, LoginInput>, res: Response, next: NextFunction) => {
    try {
      const result = await authService.login(req.body.email, req.body.password);
      setRefreshTokenCookie(res, result.refreshToken);
      res.json({
        user: result.user,
        accessToken: result.accessToken,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /auth/refresh
 * Renova o access token usando o refresh token do cookie HttpOnly (rotação).
 * Response: 200 { accessToken }
 */
router.post(
  "/refresh",
  validateBody(refreshSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const refreshToken = readRefreshToken(res.req.cookies);

      if (!refreshToken) {
        next(AuthErrors.TOKEN_NOT_FOUND());
        return;
      }

      const result = await authService.refresh(refreshToken);
      setRefreshTokenCookie(res, result.refreshToken);
      res.json({ accessToken: result.accessToken });
    } catch (err) {
      clearRefreshTokenCookie(res);
      next(err);
    }
  },
);

/**
 * POST /auth/logout
 * Revoga a sessão e limpa o cookie de refresh token.
 * Headers: Authorization: Bearer <accessToken>
 * Response: 204
 */
router.post(
  "/logout",
  requireAuth,
  validateBody(logoutSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const refreshToken = readRefreshToken(res.req.cookies);

      if (refreshToken) {
        await authService.logout(refreshToken);
      }

      clearRefreshTokenCookie(res);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /auth/me
 * Retorna dados do usuário autenticado.
 * Headers: Authorization: Bearer <accessToken>
 * Response: 200 { user }
 */
router.get("/me", requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
      return;
    }

    const user = await authService.getUserById(Number(req.user.sub));
    if (!user) {
      res.status(404).json({ error: "NOT_FOUND", message: "Usuário não encontrado" });
      return;
    }

    res.json({ user: await toPublicUser(user) });
  } catch (err) {
    next(err);
  }
});

export default router;

import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthService, AuthUser } from "./auth.service";

export type AuthenticatedRequest = {
  headers: { authorization?: string };
  query: { access_token?: string | string[] };
  user?: AuthUser;
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const queryToken = typeof request.query.access_token === "string" ? request.query.access_token : "";
    const token = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : queryToken;

    if (!token) {
      throw new UnauthorizedException("请先登录");
    }

    request.user = await this.authService.verifyToken(token);
    return true;
  }
}

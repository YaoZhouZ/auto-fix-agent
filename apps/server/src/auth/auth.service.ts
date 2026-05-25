import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { User, UserRole } from '@prisma/client';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

export type AuthUser = Pick<User, 'id' | 'username' | 'displayName' | 'role' | 'enabled'>;

const TOKEN_VERSION = 'v1';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async onModuleInit() {
    const userCount = await this.prisma.user.count();
    if (userCount > 0) {
      return;
    }

    const username = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
    const password = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123456';

    await this.prisma.user.create({
      data: {
        username,
        displayName: '系统管理员',
        passwordHash: this.passwordService.hash(password),
        role: UserRole.ADMIN,
        enabled: true,
      },
    });
  }

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user || user.deletedAt || !user.enabled || !this.passwordService.verify(password, user.passwordHash)) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    return {
      token: this.signToken(user),
      user: this.toAuthUser(user),
    };
  }

  async verifyToken(token: string) {
    const parts = token.split('.');
    if (parts.length !== 3 || parts[0] !== TOKEN_VERSION) {
      throw new UnauthorizedException('登录状态无效');
    }

    const [version, payloadBase64, signature] = parts;
    const expectedSignature = this.sign(`${version}.${payloadBase64}`);
    const actual = Buffer.from(signature);
    const expected = Buffer.from(expectedSignature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new UnauthorizedException('登录状态无效');
    }

    let payload: { sub?: string; exp?: number };
    try {
      payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8')) as { sub?: string; exp?: number };
    } catch {
      throw new UnauthorizedException('登录状态无效');
    }

    if (!payload.sub || !payload.exp) {
      throw new UnauthorizedException('登录状态无效');
    }

    if (payload.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException('登录状态已过期');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.deletedAt || !user.enabled) {
      throw new UnauthorizedException('用户已禁用或不存在');
    }

    return this.toAuthUser(user);
  }

  toAuthUser(user: User): AuthUser {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      enabled: user.enabled,
    };
  }

  private signToken(user: User) {
    const expiresInSeconds = Number(process.env.AUTH_TOKEN_TTL_SECONDS || 7 * 24 * 60 * 60);
    const payload = Buffer.from(JSON.stringify({
      sub: user.id,
      username: user.username,
      role: user.role,
      nonce: randomBytes(8).toString('hex'),
      exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    })).toString('base64url');
    const unsigned = `${TOKEN_VERSION}.${payload}`;
    return `${unsigned}.${this.sign(unsigned)}`;
  }

  private sign(value: string) {
    const secret = process.env.AUTH_SESSION_SECRET || 'autofix-local-dev-secret';
    return createHmac('sha256', secret).update(value).digest('base64url');
  }
}

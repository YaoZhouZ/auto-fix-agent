import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async create(createUserDto: CreateUserDto) {
    const existed = await this.prisma.user.findUnique({ where: { username: createUserDto.username } });
    if (existed) {
      throw new BadRequestException(`用户 ${createUserDto.username} 已存在`);
    }

    const user = await this.prisma.user.create({
      data: {
        username: createUserDto.username,
        displayName: createUserDto.displayName,
        passwordHash: this.passwordService.hash(createUserDto.password),
        role: createUserDto.role,
        enabled: createUserDto.enabled ?? true,
      },
    });

    return this.toPublicUser(user);
  }

  async findAll() {
    const users = await this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
    return users.map((user) => this.toPublicUser(user));
  }

  private toPublicUser(user: {
    id: string;
    username: string;
    displayName: string;
    role: string;
    enabled: boolean;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      enabled: user.enabled,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}

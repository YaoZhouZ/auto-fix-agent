import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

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

    if (createUserDto.role === UserRole.ADMIN && createUserDto.enabled === false) {
      throw new BadRequestException('系统管理员不允许停用');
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
    const users = await this.prisma.user.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } });
    return users.map((user) => this.toPublicUser(user));
  }

  async findAssignable() {
    const users = await this.prisma.user.findMany({
      where: { deletedAt: null, enabled: true },
      orderBy: { displayName: 'asc' },
    });
    return users.map((user) => this.toPublicUser(user));
  }

  async findOne(id: string) {
    const user = await this.findUserOrThrow(id);
    return this.toPublicUser(user);
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const user = await this.findUserOrThrow(id);

    const nextRole = updateUserDto.role || user.role;
    if (nextRole === UserRole.ADMIN && updateUserDto.enabled === false) {
      throw new BadRequestException('系统管理员不允许停用');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: updateUserDto,
    });

    return this.toPublicUser(updatedUser);
  }

  async updateEnabled(id: string, enabled: boolean) {
    const user = await this.findUserOrThrow(id);

    if (!enabled && user.role === UserRole.ADMIN) {
      throw new BadRequestException('系统管理员不允许停用');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: { enabled },
    });

    return this.toPublicUser(updatedUser);
  }

  async resetPassword(id: string, password: string) {
    await this.findUserOrThrow(id);

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: { passwordHash: this.passwordService.hash(password) },
    });

    return this.toPublicUser(updatedUser);
  }

  async softDelete(id: string) {
    const user = await this.findUserOrThrow(id);
    if (user.role === UserRole.ADMIN) {
      throw new BadRequestException('系统管理员不允许删除');
    }

    await this.prisma.user.update({
      where: { id },
      data: {
        enabled: false,
        deletedAt: new Date(),
      },
    });

    return { success: true };
  }

  private async findUserOrThrow(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || user.deletedAt) {
      throw new NotFoundException(`用户 ${id} 不存在`);
    }

    return user;
  }

  private toPublicUser(user: {
    id: string;
    username: string;
    displayName: string;
    role: string;
    enabled: boolean;
    createdAt: Date;
    updatedAt: Date;
    deletedAt?: Date | null;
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

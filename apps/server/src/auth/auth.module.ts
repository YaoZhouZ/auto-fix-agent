import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { RolesGuard } from './roles.guard';

@Module({
  controllers: [AuthController],
  providers: [AuthService, PasswordService, AuthGuard, RolesGuard],
  exports: [AuthService, PasswordService, AuthGuard, RolesGuard],
})
export class AuthModule {}

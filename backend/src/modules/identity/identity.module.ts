import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CartModule } from '../cart/cart.module';
import { CLOCK_PORT } from '../../shared/time/clock.port';
import { SystemClock } from '../../shared/time/system-clock';
import { CUSTOMER_REPOSITORY_PORT } from './application/ports/customer-repository.port';
import { GUEST_SESSION_REPOSITORY_PORT } from './application/ports/guest-session-repository.port';
import { PASSWORD_HASHER_PORT } from './application/ports/password-hasher.port';
import { PERMISSION_REPOSITORY_PORT } from './application/ports/permission-repository.port';
import { TOKEN_SERVICE_PORT } from './application/ports/token-service.port';
import { USER_REPOSITORY_PORT } from './application/ports/user-repository.port';
import { LoginUserUseCase } from './application/use-cases/login-user.use-case';
import { LogoutUserUseCase } from './application/use-cases/logout-user.use-case';
import { RegisterUserUseCase } from './application/use-cases/register-user.use-case';
import { CreateOrRecoverGuestSessionUseCase } from './application/use-cases/create-or-recover-guest-session.use-case';
import { GetUserProfileUseCase } from './application/use-cases/get-user-profile.use-case';
import { UpdateUserProfileUseCase } from './application/use-cases/update-user-profile.use-case';
import { AuthController } from './presentation/controllers/auth.controller';
import { ProfileController } from './presentation/controllers/profile.controller';
import { GuestTokenRenewalInterceptor } from './presentation/interceptors/guest-token-renewal.interceptor';
import { JwtPermissionsGuard } from './presentation/guards/jwt-permissions.guard';
import { Argon2PasswordHasher } from './infrastructure/adapters/argon2-password-hasher';
import { JwtTokenService } from './infrastructure/adapters/jwt-token-service';
import { TypeOrmCustomerRepository } from './infrastructure/adapters/typeorm-customer.repository';
import { TypeOrmGuestSessionRepository } from './infrastructure/adapters/typeorm-guest-session.repository';
import { TypeOrmPermissionRepository } from './infrastructure/adapters/typeorm-permission.repository';
import { TypeOrmUserRepository } from './infrastructure/adapters/typeorm-user.repository';
import { CustomerEntity } from './infrastructure/persistence/customer.entity';
import { GuestSessionEntity } from './infrastructure/persistence/guest-session.entity';
import { IdentityPermissionEntity } from './infrastructure/persistence/identity-permission.entity';
import { PasswordResetTokenEntity } from './infrastructure/persistence/password-reset-token.entity';
import { UserEntity } from './infrastructure/persistence/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserEntity,
      GuestSessionEntity,
      CustomerEntity,
      IdentityPermissionEntity,
      PasswordResetTokenEntity,
    ]),
    forwardRef(() => CartModule),
  ],
  controllers: [AuthController, ProfileController],
  providers: [
    {
      provide: CLOCK_PORT,
      useClass: SystemClock,
    },
    {
      provide: USER_REPOSITORY_PORT,
      useClass: TypeOrmUserRepository,
    },
    {
      provide: GUEST_SESSION_REPOSITORY_PORT,
      useClass: TypeOrmGuestSessionRepository,
    },
    {
      provide: CUSTOMER_REPOSITORY_PORT,
      useClass: TypeOrmCustomerRepository,
    },
    {
      provide: PERMISSION_REPOSITORY_PORT,
      useClass: TypeOrmPermissionRepository,
    },
    {
      provide: PASSWORD_HASHER_PORT,
      useClass: Argon2PasswordHasher,
    },
    {
      provide: TOKEN_SERVICE_PORT,
      useClass: JwtTokenService,
    },
    TypeOrmUserRepository,
    TypeOrmGuestSessionRepository,
    TypeOrmCustomerRepository,
    TypeOrmPermissionRepository,
    Argon2PasswordHasher,
    JwtTokenService,
    RegisterUserUseCase,
    LoginUserUseCase,
    LogoutUserUseCase,
    CreateOrRecoverGuestSessionUseCase,
    GetUserProfileUseCase,
    UpdateUserProfileUseCase,
    GuestTokenRenewalInterceptor,
    JwtPermissionsGuard,
  ],
  exports: [
    CLOCK_PORT,
    USER_REPOSITORY_PORT,
    GUEST_SESSION_REPOSITORY_PORT,
    CUSTOMER_REPOSITORY_PORT,
    PERMISSION_REPOSITORY_PORT,
    PASSWORD_HASHER_PORT,
    TOKEN_SERVICE_PORT,
    TypeOrmUserRepository,
    TypeOrmGuestSessionRepository,
    TypeOrmCustomerRepository,
    TypeOrmPermissionRepository,
    Argon2PasswordHasher,
    JwtTokenService,
    RegisterUserUseCase,
    LoginUserUseCase,
    LogoutUserUseCase,
    CreateOrRecoverGuestSessionUseCase,
    GetUserProfileUseCase,
    UpdateUserProfileUseCase,
    GuestTokenRenewalInterceptor,
    JwtPermissionsGuard,
  ],
})
export class IdentityModule {}

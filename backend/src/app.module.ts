import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { AuthModule } from './auth/auth.module';
import { VehicleModule } from './vehicle/vehicle.module';
import { AccessoryModule } from './accessory/accessory.module';
import { UserModule } from './user/user.module';
import { StockModule } from './stock/stock.module';
import { EnquiryModule } from './enquiry/enquiry.module';
import { EventsModule } from './events/events.module';
import { HealthController } from './health/health.controller';
import { DownloadController } from './download/download.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
      validate: environment => {
        if (environment.NODE_ENV === 'production') {
          const jwtSecret = environment.JWT_SECRET?.trim();
          const hasDatabaseUrl = Boolean(environment.DATABASE_URL);
          const hasDatabaseSettings = Boolean(
            environment.DB_HOST &&
              environment.DB_USERNAME &&
              environment.DB_PASSWORD &&
              environment.DB_DATABASE,
          );

          if (!jwtSecret || jwtSecret.length < 32) {
            throw new Error('JWT_SECRET must be configured with at least 32 characters in production.');
          }
          if (environment.DB_SYNC === 'true') {
            throw new Error('DB_SYNC must be disabled in production; use reviewed schema migrations.');
          }
          if (!hasDatabaseUrl && !hasDatabaseSettings) {
            throw new Error('Configure DATABASE_URL or all DB_* connection variables in production.');
          }
        }
        return environment;
      },
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProduction = config.get('NODE_ENV') === 'production';
        const databaseUrl = config.get<string>('DATABASE_URL');
        return {
          type: 'postgres' as const,
          ...(databaseUrl
            ? {
                url: databaseUrl,
                ssl: { rejectUnauthorized: true },
              }
            : {
                host: config.get<string>('DB_HOST', 'localhost'),
                port: Number.parseInt(config.get('DB_PORT', '5432'), 10),
                username: config.get<string>('DB_USERNAME', 'accessory_user'),
                password: config.get<string>('DB_PASSWORD', 'password'),
                database: config.get<string>('DB_DATABASE', 'accessory_estimator'),
                ssl: config.get('DB_SSL') === 'true' ? { rejectUnauthorized: true } : false,
              }),
          entities: [__dirname + '/**/*.entity{.ts,.js}'],
          synchronize: !isProduction && config.get('DB_SYNC') === 'true',
          logging: !isProduction,
        };
      },
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get('JWT_SECRET') || 'dev-secret-key',
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN', '24h') as any },
        global: true,
      }),
    }),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    AuthModule,
    VehicleModule,
    AccessoryModule,
    UserModule,
    StockModule,
    EnquiryModule,
    EventsModule,
  ],
  controllers: [HealthController, DownloadController],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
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

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      ...(process.env.DATABASE_URL
        ? {
            url: process.env.DATABASE_URL,
            ssl: { rejectUnauthorized: false },
          }
        : {
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT || '5432', 10),
            username: process.env.DB_USERNAME || 'accessory_user',
            password: process.env.DB_PASSWORD || 'password',
            database: process.env.DB_DATABASE || 'accessory_estimator',
            ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
          }),
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: process.env.DB_SYNC === 'true',
      logging: process.env.NODE_ENV !== 'production',
    }),
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'dev-secret-key',
      signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN || '24h') as any },
      global: true,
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
  controllers: [HealthController],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Accessory } from './accessory.entity';
import { Vehicle } from '../vehicle/vehicle.entity';
import { AccessoryService } from './accessory.service';
import { AccessoryController } from './accessory.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Accessory, Vehicle])],
  providers: [AccessoryService],
  controllers: [AccessoryController],
  exports: [AccessoryService],
})
export class AccessoryModule {}

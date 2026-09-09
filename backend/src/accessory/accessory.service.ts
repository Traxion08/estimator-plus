import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Accessory } from './accessory.entity';
import { Vehicle } from '../vehicle/vehicle.entity';
import { CreateAccessoryDto, UpdateAccessoryDto } from './accessory.dto';

@Injectable()
export class AccessoryService {
  constructor(
    @InjectRepository(Accessory)
    private readonly accessoryRepository: Repository<Accessory>,
    @InjectRepository(Vehicle)
    private readonly vehicleRepository: Repository<Vehicle>,
  ) {}

  async create(createAccessoryDto: CreateAccessoryDto): Promise<Accessory> {
    const vehicles = await this.vehicleRepository.find({
      where: { id: In(createAccessoryDto.compatibleVehicleIds || []) },
    });
    const accessory = this.accessoryRepository.create({
      ...createAccessoryDto,
      compatibleVehicles: vehicles,
    });
    return this.accessoryRepository.save(accessory);
  }

  async findAll(): Promise<Accessory[]> {
    return this.accessoryRepository.find({
      where: { active: true },
      relations: ['compatibleVehicles'],
    });
  }

  async findById(id: string): Promise<Accessory> {
    return this.accessoryRepository.findOne({
      where: { id },
      relations: ['compatibleVehicles'],
    });
  }

  async update(id: string, updateAccessoryDto: UpdateAccessoryDto): Promise<Accessory> {
    if (updateAccessoryDto.compatibleVehicleIds) {
      const vehicles = await this.vehicleRepository.find({
        where: { id: In(updateAccessoryDto.compatibleVehicleIds) },
      });
      await this.accessoryRepository.update(id, {
        ...updateAccessoryDto,
        compatibleVehicles: vehicles,
      });
    } else {
      await this.accessoryRepository.update(id, updateAccessoryDto);
    }
    return this.findById(id);
  }

  async remove(id: string): Promise<void> {
    await this.accessoryRepository.update(id, { active: false });
  }
}

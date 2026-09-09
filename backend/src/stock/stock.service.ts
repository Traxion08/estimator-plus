import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StockRecord } from './stock.entity';
import { Accessory } from '../accessory/accessory.entity';
import { CreateStockDto, UpdateStockDto } from './stock.dto';

@Injectable()
export class StockService {
  constructor(
    @InjectRepository(StockRecord)
    private readonly stockRepository: Repository<StockRecord>,
    @InjectRepository(Accessory)
    private readonly accessoryRepository: Repository<Accessory>,
  ) {}

  async create(createStockDto: CreateStockDto): Promise<StockRecord> {
    const accessory = await this.accessoryRepository.findOne({
      where: { id: createStockDto.accessoryId },
    });
    const record = this.stockRepository.create({
      ...createStockDto,
      accessory,
    });
    return this.stockRepository.save(record);
  }

  async findAll(): Promise<StockRecord[]> {
    return this.stockRepository.find({ relations: ['accessory'] });
  }

  async findById(id: string): Promise<StockRecord> {
    return this.stockRepository.findOne({ where: { id }, relations: ['accessory'] });
  }

  async update(id: string, updateStockDto: UpdateStockDto): Promise<StockRecord> {
    await this.stockRepository.update(id, updateStockDto);
    return this.findById(id);
  }

  async remove(id: string): Promise<void> {
    await this.stockRepository.delete(id);
  }

  async getByAccessory(accessoryId: string): Promise<number> {
    const records = await this.stockRepository.find({
      where: { accessory: { id: accessoryId } },
    });
    return records.reduce((total, r) => total + r.quantity, 0);
  }
}

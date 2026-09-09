import { Controller, Get, Post, Body, Param, Put, Delete, UseGuards } from '@nestjs/common';
import { StockService } from './stock.service';
import { CreateStockDto, UpdateStockDto } from './stock.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('api/stock')
export class StockController {
  constructor(private readonly stockService: StockService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() createStockDto: CreateStockDto) {
    return this.stockService.create(createStockDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll() {
    return this.stockService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.stockService.findById(id);
  }

  @Get('accessory/:accessoryId')
  @UseGuards(JwtAuthGuard)
  getByAccessory(@Param('accessoryId') accessoryId: string) {
    return this.stockService.getByAccessory(accessoryId);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  update(@Param('id') id: string, @Body() updateStockDto: UpdateStockDto) {
    return this.stockService.update(id, updateStockDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string) {
    return this.stockService.remove(id);
  }
}

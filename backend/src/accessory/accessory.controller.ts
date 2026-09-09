import { Controller, Get, Post, Body, Param, Put, Delete, UseGuards } from '@nestjs/common';
import { AccessoryService } from './accessory.service';
import { CreateAccessoryDto, UpdateAccessoryDto } from './accessory.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('api/accessories')
export class AccessoryController {
  constructor(private readonly accessoryService: AccessoryService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() createAccessoryDto: CreateAccessoryDto) {
    return this.accessoryService.create(createAccessoryDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll() {
    return this.accessoryService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.accessoryService.findById(id);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  update(@Param('id') id: string, @Body() updateAccessoryDto: UpdateAccessoryDto) {
    return this.accessoryService.update(id, updateAccessoryDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string) {
    return this.accessoryService.remove(id);
  }
}

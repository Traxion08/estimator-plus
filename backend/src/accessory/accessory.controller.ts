import { Controller, Get, Post, Body, Param, Put, Delete, UseGuards } from '@nestjs/common';
import { AccessoryService } from './accessory.service';
import { CreateAccessoryDto, UpdateAccessoryDto } from './accessory.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('accessories')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AccessoryController {
  constructor(private readonly accessoryService: AccessoryService) {}

  @Post()
  @Roles('super_admin', 'admin')
  create(@Body() createAccessoryDto: CreateAccessoryDto) {
    return this.accessoryService.create(createAccessoryDto);
  }

  @Get()
  findAll() {
    return this.accessoryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.accessoryService.findById(id);
  }

  @Put(':id')
  @Roles('super_admin', 'admin')
  update(@Param('id') id: string, @Body() updateAccessoryDto: UpdateAccessoryDto) {
    return this.accessoryService.update(id, updateAccessoryDto);
  }

  @Delete(':id')
  @Roles('super_admin', 'admin')
  remove(@Param('id') id: string) {
    return this.accessoryService.remove(id);
  }
}

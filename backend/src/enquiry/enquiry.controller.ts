import { Controller, Get, Post, Body, Param, Put, UseGuards, Request, Query } from '@nestjs/common';
import { EnquiryService } from './enquiry.service';
import { CreateEnquiryDto, UpdateEnquiryDto } from './enquiry.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('enquiries')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EnquiryController {
  constructor(private readonly enquiryService: EnquiryService) {}

  @Post()
  @Roles('super_admin', 'admin', 'hod', 'manager', 'sales_executive', 'user')
  create(@Body() createEnquiryDto: CreateEnquiryDto, @Request() req) {
    return this.enquiryService.create(createEnquiryDto, req.user.id);
  }

  @Get()
  @Roles('super_admin', 'admin', 'hod', 'manager', 'sales_executive', 'user')
  findAll(@Query('status') status?: string) {
    if (status) return this.enquiryService.findByStatus(status);
    return this.enquiryService.findAll();
  }

  @Get(':id')
  @Roles('super_admin', 'admin', 'hod', 'manager', 'sales_executive', 'user')
  findOne(@Param('id') id: string) {
    return this.enquiryService.findById(id);
  }

  @Put(':id')
  @Roles('super_admin', 'admin', 'hod', 'manager', 'sales_executive', 'user')
  update(@Param('id') id: string, @Body() updateEnquiryDto: UpdateEnquiryDto) {
    return this.enquiryService.update(id, updateEnquiryDto);
  }
}

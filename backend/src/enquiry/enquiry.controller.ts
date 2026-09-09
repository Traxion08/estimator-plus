import { Controller, Get, Post, Body, Param, Put, UseGuards, Request, Query } from '@nestjs/common';
import { EnquiryService } from './enquiry.service';
import { CreateEnquiryDto, UpdateEnquiryDto } from './enquiry.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('api/enquiries')
export class EnquiryController {
  constructor(private readonly enquiryService: EnquiryService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() createEnquiryDto: CreateEnquiryDto, @Request() req) {
    return this.enquiryService.create(createEnquiryDto, req.user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll(@Query('status') status?: string) {
    if (status) return this.enquiryService.findByStatus(status);
    return this.enquiryService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.enquiryService.findById(id);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  update(@Param('id') id: string, @Body() updateEnquiryDto: UpdateEnquiryDto) {
    return this.enquiryService.update(id, updateEnquiryDto);
  }
}

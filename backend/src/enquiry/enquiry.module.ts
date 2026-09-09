import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Enquiry } from './enquiry.entity';
import { User } from '../user/user.entity';
import { EnquiryService } from './enquiry.service';
import { EnquiryController } from './enquiry.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Enquiry, User])],
  providers: [EnquiryService],
  controllers: [EnquiryController],
})
export class EnquiryModule {}

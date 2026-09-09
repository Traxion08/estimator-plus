import { IsUUID, IsString, IsEmail, IsNumber, IsArray, IsEnum, IsOptional, IsDate } from 'class-validator';

export class CreateEnquiryDto {
  @IsString()
  customerName: string;

  @IsString()
  phone: string;

  @IsEmail()
  email: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsUUID()
  vehicleId: string;

  @IsArray()
  accessoryIds: string[];

  @IsNumber()
  subtotal: number;

  @IsNumber()
  gst: number;

  @IsNumber()
  total: number;
}

export class UpdateEnquiryDto {
  @IsEnum(['new', 'follow_up', 'contacted', 'closed'])
  @IsOptional()
  status?: 'new' | 'follow_up' | 'contacted' | 'closed';

  @IsDate()
  @IsOptional()
  followUpAt?: Date;

  @IsString()
  @IsOptional()
  followUpNotes?: string;
}

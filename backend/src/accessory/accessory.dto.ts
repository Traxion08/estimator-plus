import { IsString, IsNumber, IsArray, IsOptional } from 'class-validator';

export class CreateAccessoryDto {
  @IsString()
  name: string;

  @IsString()
  code: string;

  @IsString()
  category: string;

  @IsNumber()
  price: number;

  @IsNumber()
  @IsOptional()
  installCost?: number;

  @IsNumber()
  @IsOptional()
  gstPercent?: number;

  @IsArray()
  @IsOptional()
  compatibleVehicleIds?: string[];
}

export class UpdateAccessoryDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  code?: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsNumber()
  @IsOptional()
  price?: number;

  @IsNumber()
  @IsOptional()
  installCost?: number;

  @IsNumber()
  @IsOptional()
  gstPercent?: number;

  @IsArray()
  @IsOptional()
  compatibleVehicleIds?: string[];
}

import { IsUUID, IsNumber, IsString, IsOptional } from 'class-validator';

export class CreateStockDto {
  @IsUUID()
  accessoryId: string;

  @IsNumber()
  quantity: number;

  @IsString()
  supplier: string;

  @IsString()
  @IsOptional()
  reference?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class UpdateStockDto {
  @IsNumber()
  @IsOptional()
  quantity?: number;

  @IsString()
  @IsOptional()
  supplier?: string;

  @IsString()
  @IsOptional()
  reference?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

import { IsString, IsNumber } from 'class-validator';

export class CreateVehicleDto {
  @IsString()
  model: string;

  @IsString()
  variant: string;

  @IsNumber()
  year: number;
}

export class UpdateVehicleDto {
  @IsString()
  model?: string;

  @IsString()
  variant?: string;

  @IsNumber()
  year?: number;
}

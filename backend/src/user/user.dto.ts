import { IsEmail, IsString, MinLength, IsEnum, IsOptional, IsBoolean, IsUUID } from 'class-validator';

export class CreateUserDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsEnum(['super_admin', 'admin', 'user'])
  @IsOptional()
  role?: 'super_admin' | 'admin' | 'user';

  @IsUUID()
  @IsOptional()
  branchId?: string;

  @IsBoolean()
  @IsOptional()
  active?: boolean;
}

export class UpdateUserDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  @MinLength(6)
  password?: string;

  @IsEnum(['super_admin', 'admin', 'user'])
  @IsOptional()
  role?: 'super_admin' | 'admin' | 'user';

  @IsBoolean()
  @IsOptional()
  active?: boolean;

  @IsBoolean()
  @IsOptional()
  canViewEnquiries?: boolean;

  @IsBoolean()
  @IsOptional()
  canViewReports?: boolean;

  @IsBoolean()
  @IsOptional()
  canViewUsers?: boolean;

  @IsBoolean()
  @IsOptional()
  canManageAccessoryPrices?: boolean;

  @IsBoolean()
  @IsOptional()
  canManageStock?: boolean;
}

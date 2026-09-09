import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;
}

export class AuthResponse {
  access_token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: 'super_admin' | 'admin' | 'user';
  };
}

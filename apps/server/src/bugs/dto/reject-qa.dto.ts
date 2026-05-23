import { IsString, MinLength } from 'class-validator';

export class RejectQaDto {
  @IsString()
  @MinLength(1)
  feedback!: string;
}

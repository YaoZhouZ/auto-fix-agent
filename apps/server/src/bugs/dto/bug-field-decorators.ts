import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export function RequiredTextField() {
  return function decorate(target: object, propertyKey: string) {
    IsString()(target, propertyKey);
    MinLength(1)(target, propertyKey);
  };
}

export function OptionalTextField() {
  return function decorate(target: object, propertyKey: string) {
    IsOptional()(target, propertyKey);
    IsString()(target, propertyKey);
    MinLength(1)(target, propertyKey);
  };
}

export function OptionalRetryCountField() {
  return function decorate(target: object, propertyKey: string) {
    IsOptional()(target, propertyKey);
    Transform(({ value }) => value === undefined || value === null || value === '' ? value : Number(value))(target, propertyKey);
    IsInt()(target, propertyKey);
    Min(1)(target, propertyKey);
    Max(10)(target, propertyKey);
  };
}

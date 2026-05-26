import { IsArray, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export function RequiredProjectTextField(maxLength?: number) {
  return function decorate(target: object, propertyKey: string) {
    IsString()(target, propertyKey);
    MinLength(1)(target, propertyKey);
    if (maxLength) {
      MaxLength(maxLength)(target, propertyKey);
    }
  };
}

export function OptionalProjectTextField(maxLength?: number, minLength = false) {
  return function decorate(target: object, propertyKey: string) {
    IsOptional()(target, propertyKey);
    IsString()(target, propertyKey);
    if (minLength) {
      MinLength(1)(target, propertyKey);
    }
    if (maxLength) {
      MaxLength(maxLength)(target, propertyKey);
    }
  };
}

export function OptionalStringArrayField() {
  return function decorate(target: object, propertyKey: string) {
    IsOptional()(target, propertyKey);
    IsArray()(target, propertyKey);
    IsString({ each: true })(target, propertyKey);
  };
}

export function OptionalObjectField() {
  return function decorate(target: object, propertyKey: string) {
    IsOptional()(target, propertyKey);
    IsObject()(target, propertyKey);
  };
}

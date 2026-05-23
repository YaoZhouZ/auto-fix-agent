import { Injectable } from '@nestjs/common';
import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';

const ITERATIONS = 120_000;
const KEY_LENGTH = 32;
const DIGEST = 'sha256';

@Injectable()
export class PasswordService {
  hash(password: string) {
    const salt = randomBytes(16).toString('hex');
    const hash = pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST).toString('hex');
    return `pbkdf2:${DIGEST}:${ITERATIONS}:${salt}:${hash}`;
  }

  verify(password: string, passwordHash: string) {
    const [scheme, digest, iterationsText, salt, hash] = passwordHash.split(':');
    if (scheme !== 'pbkdf2' || !digest || !iterationsText || !salt || !hash) {
      return false;
    }

    const iterations = Number(iterationsText);
    if (!Number.isSafeInteger(iterations) || iterations <= 0) {
      return false;
    }

    const expected = Buffer.from(hash, 'hex');
    const actual = pbkdf2Sync(password, salt, iterations, expected.length, digest).toString('hex');
    const actualBuffer = Buffer.from(actual, 'hex');

    return expected.length === actualBuffer.length && timingSafeEqual(expected, actualBuffer);
  }
}

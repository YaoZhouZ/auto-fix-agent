const SECRET_ASSIGNMENT_PATTERN = /\b([A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|PASS|KEY|CREDENTIAL|AUTH)[A-Z0-9_]*)\s*=\s*([^\s;&|]+)/gi;
const BASIC_AUTH_URL_PATTERN = /(https?:\/\/)([^\s/@:]+):([^\s/@]+)@/gi;
const BEARER_PATTERN = /\b(Bearer\s+)[A-Za-z0-9._~+\-/]+=*/gi;
const COMMON_TOKEN_PATTERN = /\b(?:ghp|gho|ghu|ghs|glpat|xoxb|sk)-[A-Za-z0-9_\-]{12,}\b/g;

export function redactSensitiveText(input: string) {
  return input
    .replace(SECRET_ASSIGNMENT_PATTERN, '$1=[REDACTED]')
    .replace(BASIC_AUTH_URL_PATTERN, '$1[REDACTED]@')
    .replace(BEARER_PATTERN, '$1[REDACTED]')
    .replace(COMMON_TOKEN_PATTERN, '[REDACTED_TOKEN]');
}

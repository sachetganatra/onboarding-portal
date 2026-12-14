export type SecretHit = {
  label: string;
  path: string;
};

const PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: "private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { label: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: "secret key", re: /\bsk_(live|test)_[A-Za-z0-9]{8,}/ },
  { label: "Slack token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  { label: "GitHub token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/ },
  { label: "bearer token", re: /\bBearer\s+[A-Za-z0-9\-._~+/]{20,}/ },
  { label: "password", re: /\b(?:password|passwd|pwd)\b\s*[:=]\s*\S+/i },
  {
    label: "password",
    re: /\bpassword\s+is\s+(?!not\b|never\b|collected\b|shared\b|stored\b)\S+/i,
  },
  {
    label: "API key or secret",
    re: /\b(?:api[_-]?key|client[_-]?secret|secret|access[_-]?token|refresh[_-]?token|recovery[_-]?code|backup[_-]?code)\b\s*[:=]\s*\S+/i,
  },
  { label: "recovery codes", re: /\b(?:(?=[A-Z0-9]*\d)[A-Z0-9]{4,8}[- ]+){4,}(?=[A-Z0-9]*\d)[A-Z0-9]{4,8}\b/i },
  { label: "JSON web token", re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}/ },
];

function walk(value: unknown, path: string, hits: SecretHit[]) {
  if (typeof value === "string") {
    for (const pattern of PATTERNS) {
      if (pattern.re.test(value)) {
        hits.push({ label: pattern.label, path });
        break;
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, hits));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      walk(child, `${path}.${key}`, hits);
    }
  }
}

export function findSecrets(value: unknown): SecretHit[] {
  const hits: SecretHit[] = [];
  walk(value, "$", hits);
  return hits;
}

export function secretMessage(hits: SecretHit[]): string {
  const labels = [...new Set(hits.map((hit) => hit.label))].join(", ");
  return `Remove the ${labels} before saving. This portal does not collect passwords, API keys, or recovery codes.`;
}

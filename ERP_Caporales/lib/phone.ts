export function normalizePhone(value: string): string | null {
  let digits = value.replace(/\D/g, "");

  if (!digits) return null;

  if (digits.startsWith("0056")) {
    digits = digits.slice(4);
  } else if (digits.startsWith("56") && digits.length >= 11) {
    digits = digits.slice(2);
  }

  if (digits.length === 10 && digits.startsWith("9")) {
    digits = digits.slice(1);
  }

  if (digits.length === 8) {
    digits = `9${digits}`;
  }

  if (digits.length === 9 && digits.startsWith("9")) {
    return `+56${digits}`;
  }

  return null;
}

export function formatPhone(value: string): string {
  const normalized = normalizePhone(value);
  if (!normalized) return value;

  const national = normalized.slice(3);
  return `+56 ${national.slice(0, 1)} ${national.slice(1, 5)} ${national.slice(5)}`;
}

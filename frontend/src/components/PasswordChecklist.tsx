interface ReglaPassword {
  label: string;
  test: (pwd: string) => boolean;
}

const REGLAS_PASSWORD: ReglaPassword[] = [
  { label: 'Mínimo 10 caracteres', test: (pwd) => pwd.length >= 10 },
  // Igual que el backend: bcrypt solo usa los primeros 72 BYTES (una tilde o la ñ ocupan dos).
  {
    label: 'Máximo 72 bytes (las tildes y la ñ cuentan doble)',
    test: (pwd) => pwd.length > 0 && new TextEncoder().encode(pwd).length <= 72,
  },
  { label: 'Al menos una letra mayúscula (A-Z)', test: (pwd) => /[A-Z]/.test(pwd) },
  { label: 'Al menos una letra minúscula (a-z)', test: (pwd) => /[a-z]/.test(pwd) },
  { label: 'Al menos un número (0-9)', test: (pwd) => /[0-9]/.test(pwd) },
  {
    label: 'Al menos un carácter especial (!@#$%^&*)',
    test: (pwd) => /[^A-Za-z0-9]/.test(pwd),
  },
];

export function esPasswordValida(password: string): boolean {
  return REGLAS_PASSWORD.every((regla) => regla.test(password));
}

interface PasswordChecklistProps {
  password: string;
}

export default function PasswordChecklist({ password }: PasswordChecklistProps) {
  return (
    <ul className="mt-2 space-y-1 text-xs">
      {REGLAS_PASSWORD.map((regla) => {
        const cumplida = regla.test(password);
        const color =
          password.length === 0
            ? 'text-gray-400'
            : cumplida
              ? 'text-green-600'
              : 'text-red-500';

        return (
          <li key={regla.label} className={`flex items-center gap-1.5 ${color}`}>
            <span>{password.length === 0 ? '•' : cumplida ? '✓' : '✗'}</span>
            <span>{regla.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

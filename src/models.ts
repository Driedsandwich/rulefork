export const roles = ['interpreter', 'scout', 'critic', 'hunter', 'discovery'] as const;
export type Role = typeof roles[number];
export type RoleModels = Partial<Record<Role, string>>;

export function roleModelsFromEnv(env: NodeJS.ProcessEnv): RoleModels {
  return Object.fromEntries(roles.flatMap(role => {
    const model = env[`RULEFORK_MODEL_${role.toUpperCase()}`]?.trim();
    return model ? [[role, model]] : [];
  }));
}
export function resolveModels(mode: 'mock' | 'live', provider: string, model?: string, overrides: RoleModels = {}): Record<Role, string> {
  const fallback = model || (provider === 'gemini' ? 'gemini-3.5-flash' : 'claude-sonnet-5-5');
  return Object.fromEntries(roles.map(role => [role, mode === 'mock' ? 'rulefork-fixture-mock' : overrides[role] || fallback])) as Record<Role, string>;
}

export const ambilUser = (): any => {
  try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
};
export const adalahAdmin = (u: any = ambilUser()) => !!u.roles?.some((r: any) => r.name === 'super_admin');

/** 83.4 → "1:23"; com hora, "1:02:03" */
export function tempo(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos < 0) return '0:00';
  const s = Math.floor(segundos);
  const dois = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${dois(Math.floor((s % 3600) / 60))}:${dois(s % 60)}` : `${Math.floor(s / 60)}:${dois(s % 60)}`;
}

export const VELOCIDADES = [1, 1.25, 1.5, 2];
export const proximaVelocidade = (atual: number) => VELOCIDADES[(VELOCIDADES.indexOf(atual) + 1) % VELOCIDADES.length];

/** de onde continuar: perto do começo ou do fim, volta ao início */
export const retomada = (parou: number, duracao: number) => (parou > 3 && parou < duracao - 3 ? parou : 0);

/** até onde já chegou, contando do ponto em que está */
export function carregadoAte(faixas: Array<[number, number]>, agora: number): number {
  return faixas.find(([de, ate]) => agora >= de - 0.25 && agora <= ate + 0.25)?.[1] ?? agora;
}

export function aguardarSimulacao(minMs = 300, maxMs = 550): Promise<void> {
  const duracao = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  return new Promise((resolver) => {
    setTimeout(resolver, duracao);
  });
}

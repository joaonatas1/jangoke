// Regras da fila e do ranking. Usado pelo site principal (index.html) e pela página de visualização (ver.html).
// Sistema de mesas: false = desligado (sem número de mesa na tela, sem regra das mesas na ordem).
// Os dados das mesas continuam guardados; para voltar, troque para true.
export const MESAS_ATIVAS = false;
export const TEMPO_ESPERA_MS = 30 * 60 * 1000;
export const TOLERANCIA_MUSICAS = 1;

export function songsSung(db, clientId) {
  return db.performances.filter(p => p.clientId === clientId).length;
}

export function mesaDe(db, clientId) {
  const c = db.clients.find(x => x.id === clientId);
  return c && c.mesa ? String(c.mesa) : 'sem-mesa';
}

// Faixa de músicas já cantadas (para a cor do número)
export function faixaMusicas(n) { return n === 0 ? 'zero' : (n === 1 ? 'um' : 'mais'); }

// Cor fixa para cada mesa (a mesma em todas as telas)
const CORES_MESA = ['#3b82f6', '#a855f7', '#ec4899', '#f97316', '#14b8a6', '#6366f1', '#06b6d4', '#be185d'];
export function corDaMesa(mesa) {
  if (mesa === 'sem-mesa' || !mesa) return '#5b6b63';
  let h = 0;
  for (const ch of String(mesa)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CORES_MESA[h % CORES_MESA.length];
}

// Desde quando a pessoa está esperando: desde o último canto (ou desde que voltou
// de uma ausência / entrou na fila, o que for mais recente). Usado na ordem e no aviso do cartão.
export function esperaDesde(db, q) {
  const ultimo = db.performances.reduce((m, p) => (p.clientId === q.clientId && (p.at || 0) > m ? p.at : m), 0);
  return Math.max(ultimo, q.waitSince || 0) || q.addedAt;
}

// Ordem da fila (de cima para baixo):
// 1) quem ainda não cantou vem antes de quem já cantou;
// 2) dentro de cada grupo, quem está esperando há mais tempo vem primeiro;
// 3) regra das mesas: dentro de cada grupo, a primeira pessoa de cada mesa vem antes
//    da segunda, para que uma mesa grande não ocupe a frente toda;
// 4) ausentes ficam no fim.
// Quem canta é escolhido manualmente, no botão COMEÇAR de cada cartão.
export function ordenarFila(db) {
  const presentes = db.queue.filter(q => !q.absent).sort((a, b) => a.addedAt - b.addedAt);
  const ausentes = db.queue.filter(q => q.absent).sort((a, b) => (a.absentAt || 0) - (b.absentAt || 0));
  const jaCantou = q => songsSung(db, q.clientId) > 0 ? 1 : 0;

  // Prioridade pura: não cantou primeiro, depois quem espera há mais tempo
  const porPrioridade = [...presentes].sort((a, b) => jaCantou(a) - jaCantou(b) || esperaDesde(db, a) - esperaDesde(db, b));

  // Quantas pessoas da mesma mesa (no mesmo grupo) já vieram antes dela nessa ordem
  const vezesNaMesa = new Map();
  const posicaoNaMesa = new Map();
  porPrioridade.forEach(q => {
    const chave = jaCantou(q) + '|' + mesaDe(db, q.clientId);
    const n = vezesNaMesa.get(chave) || 0;
    vezesNaMesa.set(chave, n + 1);
    posicaoNaMesa.set(q, MESAS_ATIVAS ? n : 0);
  });

  // Ordena por grupo e, dentro do grupo, primeiro as primeiras de cada mesa
  // (a ordem de espera se mantém porque a ordenação é estável)
  const ordem = [...porPrioridade].sort((a, b) => jaCantou(a) - jaCantou(b) || posicaoNaMesa.get(a) - posicaoNaMesa.get(b));
  return [...ordem, ...ausentes];
}

// Ranking: maior nota primeiro; em empate, quem cantou antes fica na frente
export function ordenarRanking(db) {
  return [...db.performances].sort((a, b) => b.score - a.score || a.at - b.at);
}

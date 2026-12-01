// Regras da fila e do ranking. Usado pelo site principal (index.html) e pela página de visualização (ver.html).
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

// Ordem da fila:
// 1) a primeira pessoa de cada mesa que ainda não cantou vem primeiro;
// 2) o restante: quem ainda não cantou vem antes de quem já cantou;
//    dentro de cada grupo, quem está esperando há mais tempo vem primeiro;
// 3) ausentes ficam no fim.
// Quem canta é escolhido manualmente, no botão COMEÇAR de cada cartão.
export function ordenarFila(db) {
  const byEntry = (a, b) => a.addedAt - b.addedAt;
  const mesasQueCantaram = new Set(db.performances.map(p => mesaDe(db, p.clientId)));
  const presentes = db.queue.filter(q => !q.absent).sort(byEntry);
  const ausentes = db.queue.filter(q => q.absent).sort((a, b) => (a.absentAt || 0) - (b.absentAt || 0));

  const novas = [];
  const mesasVistas = new Set();
  presentes.forEach(q => {
    const m = mesaDe(db, q.clientId);
    if (!mesasQueCantaram.has(m) && !mesasVistas.has(m)) { mesasVistas.add(m); novas.push(q); }
  });
  const resto = presentes.filter(q => !novas.includes(q));
  resto.sort((a, b) => {
    const cantouA = songsSung(db, a.clientId) > 0 ? 1 : 0;
    const cantouB = songsSung(db, b.clientId) > 0 ? 1 : 0;
    return cantouA - cantouB || esperaDesde(db, a) - esperaDesde(db, b);
  });
  return [...novas, ...resto, ...ausentes];
}

// Ranking: maior nota primeiro; em empate, quem cantou antes fica na frente
export function ordenarRanking(db) {
  return [...db.performances].sort((a, b) => b.score - a.score || a.at - b.at);
}

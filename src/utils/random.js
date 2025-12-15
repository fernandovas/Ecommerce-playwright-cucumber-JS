function pickRandom(arr) {
  if (!arr || arr.length === 0) throw new Error("Lista vazia para sorteio.");
  const idx = Math.floor(Math.random() * arr.length);
  return arr[idx];
}

module.exports = { pickRandom };

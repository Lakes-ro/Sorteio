// Registro dos modos de sorteio. Para criar um novo modo: crie o arquivo e registre aqui
// (e no banco, em sz_executar_sorteio).
import amigo from './amigo.js';
import brinde from './brinde.js';
import telao from './telao.js';
import numeros from './numeros.js';
import grupos from './grupos.js';

export const MODOS = {
  [amigo.id]: amigo,
  [brinde.id]: brinde,
  [telao.id]: telao,
  [numeros.id]: numeros,
  [grupos.id]: grupos
};

export const LISTA_MODOS = Object.values(MODOS);

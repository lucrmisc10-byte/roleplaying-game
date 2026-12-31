// The ready-made worlds and characters. Each world is a file of its own in worlds/, and any character can go into any world.
// `behind` holds what a world keeps hidden. It goes to the World and Director calls and never onto the setup screens.
import lotr from './worlds/lotr.js';
import potter from './worlds/potter.js';
import skyrim from './worlds/skyrim.js';

export const FILES = [skyrim, lotr, potter];
export const WORLDS = FILES.map(({ id, title, about, text, starts }) => ({ id, title, about, text, starts }));
/** `world` is the id of the world a character comes from. */
export const CHARACTERS = FILES.flatMap((w) => w.characters.map((c) => ({ ...c, world: w.id })));
export const behindOf = (id) => FILES.find((w) => w.id === id)?.behind || null;
